# PostgreSQL WAL and failover continuity

Read for PostgreSQL event filtering, source retention, slot incidents, offset restores, schema-state questions, table resets or promotion.
Examples target PostgreSQL 17 and Debezium 3.3.2.Final with `pgoutput`.

## Identify the actual state

Inventory connector offsets, source identity, slot name/plugin/database, publication membership
and table replica identity. PostgreSQL does **not** use MySQL's persisted internal schema-history
topic. Its connector reconstructs schema information through database/protocol metadata; do not
create or delete a MySQL-style history topic to repair it. The version-pinned
[PostgresSchema implementation](https://github.com/debezium/debezium/blob/v3.3.2.Final/debezium-connector-postgres/src/main/java/io/debezium/connector/postgresql/PostgresSchema.java)
uses `RelationalDatabaseSchema`, refreshes database schema and applies relation metadata without
the historized schema implementation.

For missing updates/deletes, inspect both publication operations and replica identity. A published
table needs suitable replica identity for `UPDATE`/`DELETE`; a Kafka message-key override alone
does not change the old-row information PostgreSQL logs. Keep the existing primary-key identity
when it supplies the required contract; do not apply `REPLICA IDENTITY FULL` indiscriminately.
[PostgreSQL publication rules](https://www.postgresql.org/docs/17/logical-replication-publication.html)
describe the identity requirement.

An unchanged TOAST value outside replica identity can be unavailable in an update event. Debezium
uses `unavailable.value.placeholder`; it is not SQL NULL or a replacement business value. For
current-state sinks, verify that partial updates preserve the known column and that a baseline
exists. If complete before/after images are required, evaluate `REPLICA IDENTITY FULL` and its
WAL/load cost; a later database lookup cannot reliably reconstruct the event-time value. Validate
with a large unchanged column plus a changed small column through the actual transform/sink path.
See [Debezium TOAST handling](https://debezium.io/documentation/reference/3.3/connectors/postgresql.html#postgresql-toasted-values).

## Check publication row filters

If a committed update is missing or appears as a different operation, check the effective
publication set before inferring lost progress. For PostgreSQL 17 `pgoutput`, verify that
the table and operation are published. For the same table and operation, filters combine
with OR across selected publications. An unfiltered publication can admit all rows.
Check `publish_via_partition_root` for partitioned tables. Filters on publications that
include updates or deletes may use only columns covered by replica identity.

For a published update, compare old and new membership in the
[filtered set](https://www.postgresql.org/docs/17/logical-replication-row-filter.html).
Only true matches. False and null both exclude the row.

| Old row matches | New row matches | Published change |
| --------------- | --------------- | ---------------- |
| Yes             | Yes             | UPDATE           |
| Yes             | No              | DELETE           |
| No              | Yes             | INSERT           |
| No              | No              | None             |

Trace a stable key across the boundary and compare the published operation, connector
transformations and final sink contents. A delete can mean the row left the set while
remaining in the source table. Verify snapshot scope independently. Do not widen a filter
or reset capture to force matching event counts. Row filters do not restrict `TRUNCATE`.

## A table truncate is not a row-delete stream

When a maintenance job empties a table, read its actual statement before diagnosing missing deletes.
For `TRUNCATE`, check the publication's `pg_publication.pubtruncate` and effective connector
`skipped.operations`. The Debezium 3.3.2 default is `t`, which excludes truncates. If captured, a
truncate is an `op=t` event with a null key, not a sequence of keyed deletes/tombstones. Verify these
contracts against [PostgreSQL 17 publication flags](https://www.postgresql.org/docs/17/catalog-pg-publication.html)
and the [version-pinned Debezium truncate and filtering rules](https://github.com/debezium/debezium/blob/v3.3.2.Final/documentation/modules/ROOT/pages/connectors/postgresql.adoc#truncate-events).

Follow that non-row event through the actual topic, transforms and sink. Enabling capture alone
does not make a keyed sink handle it. With multiple topic partitions, table row events and the
null-key truncate have no common ordering guarantee; a delayed earlier row event can arrive after
the truncate. Single-partition ordering still requires the sink to preserve application order.
Do not blindly change partitioning or treat a row-delete smoke test as table-reset evidence.

If table resets are required, choose a supported ordered application strategy or a controlled
reconciliation/cutover; account for in-flight old records. If the accepted operating contract
excludes truncates, retain that restriction rather than adding support speculatively. Replacing
truncate with row deletes is a separate source-operation decision with locking, trigger and load
consequences, not an automatic repair. See [PostgreSQL TRUNCATE semantics](https://www.postgresql.org/docs/17/sql-truncate.html).

For a bounded isolated check, insert key A, truncate, then insert key B. Verify A is absent and B
is durably visible after the pipeline catches up; include delayed pre-truncate delivery when the
topology permits it. A successful check establishes only the tested path and conditions. If a
truncate was already skipped, preserve the continuity evidence and plan stale-key reconciliation;
an empty resnapshot does not itself delete the old sink rows.

## Observe retention before reclaiming it

Read-only SQL for an authorized monitoring connection to a PostgreSQL 17 **primary**; replace
the illustrative slot name. It requires access to the statistics and WAL functions:

```sql
SELECT slot_name, active, restart_lsn, confirmed_flush_lsn,
       wal_status, safe_wal_size, invalidation_reason,
       pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) AS retained_span_bytes,
       pg_wal_lsn_diff(pg_current_wal_lsn(), confirmed_flush_lsn) AS unconfirmed_span_bytes
FROM pg_replication_slots
WHERE slot_type = 'logical' AND slot_name = 'orders_cdc';
```

`restart_lsn` bounds the oldest WAL the slot might need; `confirmed_flush_lsn` records consumer
confirmation. The spans are WAL distances, not exact disk usage, event counts or sink lag.
`wal_status='lost'` means the slot is unusable. A null `safe_wal_size` is not proof of safety:
it can accompany an unlimited retention setting or a lost slot. An absent row is a missing-slot
finding, not zero lag. Check physical disk separately and investigate every slot that retains
resources. Column availability is version-specific.
[PostgreSQL 17 slot view](https://www.postgresql.org/docs/17/view-pg-replication-slots.html)
defines these fields.

When restoring older offsets or reusing an advanced slot, compare the requested restart LSN with
`confirmed_flush_lsn`. PostgreSQL 17 starts logical streaming at the greater of those positions;
retaining older WAL does not make that slot replay already confirmed transactions. Restoring an
offset backup alone therefore cannot rewind capture. A mismatch does not by itself prove loss:
check whether the interval contains required changes and whether durable broker/sink records
already cover them. If they do, plan downstream replay as needed while preserving source progress.
Otherwise establish a compatible independent history or report the unresolved gap before choosing
resynchronization. See the [PostgreSQL logical streaming start rule](https://www.postgresql.org/docs/17/protocol-replication.html#PROTOCOL-REPLICATION-START-REPLICATION-SLOT-LOGICAL).

Slots retain WAL and catalog resources even while disconnected. Crash recovery can resend
changes, so validate duplicate tolerance. Long transactions and other retention owners may keep
WAL after acknowledgment advances. Raising disk capacity buys time; it does not prove that capture
can catch up. See [logical decoding concepts](https://www.postgresql.org/docs/17/logicaldecoding-explanation.html).

`max_slot_wal_keep_size` limits retention at checkpoints and can make a lagging slot unusable;
it is not a zero-loss solution to full disks. Choose its tradeoff against incident response and
restore time using [PostgreSQL replication settings](https://www.postgresql.org/docs/17/runtime-config-replication.html).
Do not manually advance/drop a required slot merely to reclaim space; if continuity must be
abandoned to preserve database availability, record that as an explicit recovery-gap decision.

A busy cluster with a quiet captured database can accumulate WAL without useful captured events.
Check acknowledgment progress, filters and heartbeat settings. Debezium's `heartbeat.action.query`
can generate activity in the captured database when correctly configured; verify its table is
published/captured and its privileges and load are acceptable. An interval alone is not proof
that the needed source activity exists.
[Debezium WAL consumption](https://debezium.io/documentation/reference/3.3/connectors/postgresql.html#postgresql-wal-disk-space)
explains this low-traffic case.

## Promotion is a continuity test

PostgreSQL 17 supports synchronized failover slots; Debezium 3.3 can request one with
`slot.failover`. That setting alone does not configure the HA system or convert every existing
slot. Earlier PostgreSQL versions and managed services need their own documented mechanism.
Verify actual slot state and the provider's procedure, not just a connection endpoint.
[Debezium connector properties](https://debezium.io/documentation/reference/3.3/connectors/postgresql.html#postgresql-property-slot-failover)
document the version boundary.

For native PostgreSQL 17 synchronization, inspect `sync_replication_slots` on the standby,
its physical `primary_slot_name`, `hot_standby_feedback` and `primary_conninfo` database.
Inspect `synchronized_standby_slots` on the primary so logical delivery does not outrun the
designated physical standby. These are prerequisites to assess, not settings to overwrite
blindly; waiting for a standby also affects availability.
[Slot synchronization](https://www.postgresql.org/docs/17/logicaldecoding-explanation.html#LOGICALDECODING-REPLICATION-SLOTS-SYNCHRONIZATION)
and [replication settings](https://www.postgresql.org/docs/17/runtime-config-replication.html)
define the interactions.

Before a planned promotion, verify the expected slot on the standby is synchronized, persistent
and not invalidated; verify required WAL and source lineage cover durable connector progress.
After promotion, verify publication, connectivity and decoding from that progress. Recreating a
slot with the same name does not recover its former position. A PostgreSQL subscriber's
`ALTER SUBSCRIPTION` steps do not configure a Debezium client. Use the slot checks in
[PostgreSQL failover documentation](https://www.postgresql.org/docs/17/logical-replication-failover.html),
then a bounded connector restart and sink-continuity check appropriate to the deployment.

If the promoted node lost acknowledged source transactions, a matching slot cannot restore them.
Record the database replication loss separately from connector replay, and use controlled
resynchronization when an authoritative history cannot bridge the gap.
