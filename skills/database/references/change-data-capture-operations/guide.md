# Source log pressure and CDC continuity

Identify the source server and database, exact connector/runtime, topology, table
filters, publication or binlog configuration, durable restart position, snapshot
state, observation time and intended recovery point. Distinguish current source,
received, durably checkpointed and applied positions. Do not use a healthy connector
status or a wall-clock lag gauge to certify uninterrupted history.

## PostgreSQL

Use a monitoring connection on the verified primary. Substitute the actual slot.
This projection targets 16–18. Check invalidation reason and failover/synchronization
fields separately on versions exposing them.

```sql
SELECT slot_name, database, active, restart_lsn, confirmed_flush_lsn,
       wal_status, safe_wal_size, xmin, catalog_xmin,
       pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) AS retained_span_bytes,
       pg_wal_lsn_diff(pg_current_wal_lsn(), confirmed_flush_lsn) AS unconfirmed_span_bytes
FROM pg_replication_slots
WHERE slot_type = 'logical' AND slot_name = 'orders_cdc';
```

- WAL distances do not measure exact disk usage, sink lag or event counts.
  Check available disk, other retention owners, checkpoint policy, long transactions
  and cleanup horizons. A missing slot or null safe_wal_size cannot prove safety.
- Compare requested and confirmed positions. Logical streaming can start at the later
  position. Restoring an old offset alone cannot rewind a confirmed slot. Verify source
  lineage and retained history after promotion, including any synchronized failover slot.
- For missing changes check publication membership, row filters, replica identity and
  operations. Filter transitions can emit insert/delete for an update. TRUNCATE differs
  from keyed deletes. Never interpret an unavailable TOAST placeholder as SQL NULL.
  Check WAL/write costs before expanding identity or adding heartbeat traffic.

## MySQL

Use the identified source with binary logging enabled. [SHOW BINARY LOGS](https://dev.mysql.com/doc/refman/8.4/en/show-binary-logs.html)
requires REPLICATION CLIENT. Request the file inventory from an authorized observer
if restricted. Do not elevate the application's privileges to run the probe.

```sql
SHOW BINARY LOGS;
SELECT @@GLOBAL.binlog_expire_logs_seconds, @@GLOBAL.gtid_executed,
       @@GLOBAL.gtid_purged, @@GLOBAL.binlog_format, @@GLOBAL.binlog_row_image;
```

Compare actual retained files, event ranges and source UUIDs with durable file/position
or GTIDs. Executed GTIDs may have been purged. Verify schema history at the replay
position, source-switch coverage, replica update logging, row images and partial JSON
against connector requirements. Current settings cannot establish historical coverage.
Do not translate file coordinates blindly across servers.

## Establish the recovery limit

1. Sample generated and reclaimed bytes over the same interval. For positive net
   growth divide usable disk above reserve by growth rate. Compare with expiry,
   detection, restore and catch-up time. Measure sustained drain versus arrival.
2. Identify whether a consistent snapshot and change stream cover all required keys,
   including deletes and late commits. Separate current-state rebuild from complete
   event history. A new snapshot alone cannot remove stale sink keys or recover
   every past transition.
3. NEVER purge logs, reset offsets, advance/drop a slot or discard history as a
   routine tuning action. Report lost or unproven ranges and preserve evidence.
4. Return source pressure, retained range, required restart point, continuity gaps
   and the next verification. Source continuity cannot establish downstream ordering,
   replay safety or effects. Require independent evidence of destination application.

[Slot state](https://www.postgresql.org/docs/17/view-pg-replication-slots.html) ·
[Logical restart](https://www.postgresql.org/docs/17/protocol-replication.html) ·
[Binary log expiry](https://dev.mysql.com/doc/refman/8.4/en/replication-options-binary-log.html) ·
[Purged history](https://dev.mysql.com/doc/refman/8.4/en/purge-binary-logs.html)
