# Bulk-loading mechanisms by engine

## JDBC layer

`addBatch`/`executeBatch` groups API calls but does not guarantee one network round-trip, one server
statement, or atomicity. Inspect the effective driver version and settings:

- PostgreSQL: `reWriteBatchedInserts=true` can combine compatible inserts; `COPY` through
  `CopyManager` bypasses per-row parse/bind overhead for larger loads.
- MySQL: `rewriteBatchedStatements=true` rewrites compatible inserts to multi-values or multiple
  statements. Server prepared-statement caching is a separate choice; changing batch sizes can
  multiply prepared statement shapes.
- SQL Server: `useBulkCopyForBatchInsert=true` can route eligible parameterized inserts through Bulk
  Copy. Table locking for that route is a separate property and must not be assumed.

Generated-key requirements, mixed statement shapes, incompatible SQL, or driver limits can disable
rewrite. Confirm by server/protocol evidence rather than configuration intent.

Regrouping inserts can change trigger behavior even when triggers remain enabled. Inspect row-level
versus statement-level execution and the rows visible to each invocation. For example,
[PostgreSQL statement triggers](https://www.postgresql.org/docs/18/trigger-definition.html) run once
per statement, so combining statements can change audit/event counts without changing loaded rows.
Preserve required effects, not merely the enabled flag; retain the existing path if the proposed
grouping cannot meet that contract.

## PostgreSQL upserts

Before combining upserts, check whether two inputs can target the same row under the actual
unique index, including expressions and any key normalization. Consider a table with primary
key `id` and this statement shape.

```sql
INSERT INTO target (id, v) VALUES (7, 1), (7, 2)
ON CONFLICT (id) DO UPDATE SET v = excluded.v;
```

Two separate one-row statements in that order can leave `v = 2`. In the single command shown,
[PostgreSQL 17](https://www.postgresql.org/docs/17/sql-insert.html) cannot affect the same
row twice and raises [SQLSTATE 21000](https://www.postgresql.org/docs/17/errcodes-appendix.html).
This can happen even if the row was absent initially.

Check the SQL emitted for the actual batch. For example, pgJDBC 42.7.8 checks
[rewrite eligibility](https://github.com/pgjdbc/pgjdbc/blob/REL42.7.8/pgjdbc/src/main/java/org/postgresql/core/SqlCommand.java)
before [combining value lists](https://github.com/pgjdbc/pgjdbc/blob/REL42.7.8/pgjdbc/src/main/java/org/postgresql/core/v3/BatchedQuery.java).
Compare distinct and repeated keys, both within and across statement boundaries, in an
isolated test. Check final values, side effects, errors and transaction recovery. Keep ordered
statements if every transition matters. Collapse duplicates only under an explicit conflict
policy that also preserves required effects.

## PostgreSQL COPY

`COPY` is atomic by default and still enforces constraints and triggers. PostgreSQL 17/18
`ON_ERROR ignore` handles certain input-conversion errors, not arbitrary constraint failures; use
staging when rejects need broad classification. For client-side data use STDIN/`CopyManager`; do not
grant server file access merely to avoid streaming.

`COPY FROM` maps fields positionally to its column list; `HEADER true` discards a header rather
than mapping by its names. In PostgreSQL 18, `HEADER MATCH` validates names and order but does not
reorder fields. Use the intended column list and verify the input schema. With default CSV
options, an unquoted empty field is SQL NULL and a quoted empty field is an empty string;
custom NULL/FORCE options change this. Pin encoding and date interpretation for exported text.

`COPY FROM` does not invoke rules and is unsupported when row-level security applies to the caller.
Use a supported policy-enforcing path such as `INSERT`; do not bypass required tenant/access
checks merely to select the bulk API. Test with the actual loading role, not only the table owner.

`COPY FROM` accepts explicit identity values without automatically advancing their sequence.
After importing existing IDs, verify subsequent application inserts that use generated values.
If reconciliation is needed, coordinate writers and sequence consumers, account for cached
allocations and the sequence's increment/range, and avoid blindly resetting a live sequence from
`MAX(id)`. Sequence changes made by `setval` are not undone by transaction rollback.

For `UNLOGGED` staging, match checkpoint validity to
[data survival](recovery-and-validation.md#chunk-transaction-contract).
New-table and WAL optimizations also have backup, replication and recovery conditions.
Measure WAL generation and replica lag rather than assuming a `COPY` variant is minimally logged.

A failed `COPY FROM` can leave already processed rows invisible but still consuming storage.
Account for that space before retrying a large failed load; arrange appropriate vacuum/reuse
within the operational policy. Transactional rollback is not proof of immediate disk reclamation.

## MySQL LOAD DATA

`LOAD DATA LOCAL INFILE` needs server and client enablement. LOCAL permits a server to request a
client file, so prefer a constrained input stream/path API and keep broad file access disabled.
Always inspect `SHOW WARNINGS` and warning counts: truncation and conversion may not fail the
command.

In MySQL 8.4, `IGNORE`, or `LOCAL` without `REPLACE`, can downgrade interpretation errors even
under restrictive SQL mode; LOCAL is not merely a file-location choice. Pin SQL mode, storage
engine, duplicate policy, charset, escaping and null/default rules. Collect warnings promptly on
the same connection; retained warning details may be capped, so preserve the total warning count
and validate staged values independently. Test rollback on the actual target storage engine.

`LOAD DATA ... REPLACE` has delete-and-insert semantics on a duplicate key. Missing columns can
take defaults, and conflicts against different unique indexes can delete multiple existing rows.
Check delete/insert triggers and foreign-key actions before using it for replay; it does not
provide update-style preservation of existing data. When that preservation is required, consider
staging followed by an explicit update/insert policy and test the conflicting-key cases.

If a load disables `foreign_key_checks`, re-enabling it does not scan the rows loaded while checks
were off. Validate those relationships explicitly before publication, with a stable dataset or
coordination that prevents concurrent writes from invalidating the check. Returning the setting
to its original value is a separate completion condition.

Changing `innodb_flush_log_at_trx_commit` or `sync_binlog` changes crash-loss guarantees, not the
amount of logical row/index work. Treat it as a durability incident procedure, not a tuning default.

## SQL Server Bulk Copy

Bulk Copy options for table locks, constraint checking, triggers, identity preservation, and
transaction participation determine semantics. Minimal logging depends on recovery model, target
shape/state, table lock, and other prerequisites; compare transaction-log growth to verify it.

For direct `SQLServerBulkCopy`, default `FireTriggers` and `CheckConstraints` are false;
`KeepIdentity` and `KeepNulls` also change generated/default value behavior. Do not transfer
direct-API defaults blindly to the driver's batch-insert optimization; verify that route's
documented options for the installed driver.

`FireTriggers=true` does not make single-row trigger logic safe for a bulk rowset. SQL Server
bulk imports [fire insert triggers for completed batches](https://learn.microsoft.com/en-us/sql/t-sql/statements/bulk-insert-transact-sql?view=sql-server-ver17#fire_triggers),
and `inserted` can contain multiple rows. A summary trigger that takes one arbitrary row's value
can silently undercount when several rows share the same parent. Review all trigger paths for
[multirow handling](https://learn.microsoft.com/en-us/sql/relational-databases/triggers/create-dml-triggers-to-handle-multiple-rows-of-data?view=sql-server-ver17),
including grouped totals and audit effects; enabling triggers alone is not equivalence evidence.

Without column mappings, `SQLServerBulkCopy` associates columns by ordinal. Validate both schemas
or use explicit `addColumnMapping` entries, especially when reusing the object for another source
or target. Name-compatible source data does not establish position-compatible data; compare stored
values, not just counts. Match source metadata/types to the target to avoid unintended conversions.

For direct Bulk Copy, default `KeepNulls=false` substitutes destination defaults where applicable.
Choose `KeepNulls=true` when explicit source nulls must remain null; retain default substitution
only when that is the input contract. Missing/unmapped fields are a separate mapping decision.

When bulk loading bypasses `CHECK` or foreign-key validation, inspect both enabled and trusted
constraint state afterward; primary/unique keys are still enforced. Re-enabling a constraint alone
does not validate existing rows. Validate the affected constraints with the appropriate
`WITH CHECK CHECK CONSTRAINT` operation and confirm `is_not_trusted = 0` and `is_disabled = 0`.
Budget the validation scan and locking before choosing to skip incremental checks; trusted
constraints also supply assumptions the optimizer can use.

`UseInternalTransaction=true` commits each bulk batch on its dedicated connection; a later failure
does not undo earlier committed batches. To commit bulk data and a checkpoint together, supply an
existing connection with the caller's transaction and leave internal transactions disabled.
The driver rejects internal transactions with an existing connection. `BatchSize` controls rows
sent per batch, not a universal all-or-nothing boundary.

Online traffic, Availability Groups, and indexes can turn log generation or replica redo into the
bottleneck even when the loader is fast.

## Sources

- [PostgreSQL 18 COPY](https://www.postgresql.org/docs/18/sql-copy.html) — field/header/null interpretation, validation, conversion-error handling and failed-load storage; check the deployed major version.
- [PostgreSQL 18 sequences](https://www.postgresql.org/docs/18/sql-createsequence.html) — post-COPY sequence adjustment, cached allocations and rollback limits.
- [MySQL 8.4 LOAD DATA](https://dev.mysql.com/doc/refman/8.4/en/load-data.html) — LOCAL, warnings and interpretation semantics.
- [MySQL 8.4 REPLACE](https://dev.mysql.com/doc/refman/8.4/en/replace.html) — delete/insert semantics, defaults and multiple unique-key conflicts.
- [MySQL 8.4 foreign keys](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html) — referential actions and absence of historical validation when checks are re-enabled.
- [MySQL 8.4 SHOW WARNINGS](https://dev.mysql.com/doc/refman/8.4/en/show-warnings.html) — session diagnostics and retained-warning limits.
- [Microsoft JDBC bulk copy](https://learn.microsoft.com/en-us/sql/connect/jdbc/using-bulk-copy-with-the-jdbc-driver?view=sql-server-ver17) — mappings, null/default options and transaction participation.
- [Microsoft JDBC batch-insert bulk optimization](https://learn.microsoft.com/en-us/sql/connect/jdbc/use-bulk-copy-api-batch-insert-operation) — eligibility and route-specific behavior.
- [SQL Server bulk constraint handling](https://learn.microsoft.com/en-us/sql/t-sql/statements/bulk-insert-transact-sql?view=sql-server-ver17#check_constraints) — skipped CHECK/foreign-key checks and trust state.
- [SQL Server constraint revalidation](https://learn.microsoft.com/en-us/sql/relational-databases/tables/disable-foreign-key-constraints-with-insert-and-update-statements?view=sql-server-ver17) — enabling, validating and restoring trust are distinct.
