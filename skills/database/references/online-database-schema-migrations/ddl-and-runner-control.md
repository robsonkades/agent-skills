# DDL execution and recovery

For each statement inspect the actual operation, engine build, edition, storage,
partitions, constraints and dependent tables. Record lock acquisition and release,
scan or rewrite, peak disk and log usage, transaction legality, cancellation and
leftover objects. A fast metadata operation can queue behind old transactions and
block later traffic. Capture blockers before starting.

**FORBIDDEN** to substitute a blocking algorithm when the availability budget
requires online execution. Rehearse the exact operation against representative
concurrent writes. Below are syntax examples for an isolated fixture with an
already justified key. Never infer an index requirement from these examples.

## PostgreSQL 16–18

Use a dedicated session with bounded lock and statement settings derived from
the deployment budget. Concurrent creation must run outside a transaction block.

```sql
CREATE INDEX CONCURRENTLY orders_tenant_created_idx
    ON public.orders (tenant_id, created_at DESC, id DESC);

SELECT i.indisvalid, i.indisready, pg_get_indexdef(i.indexrelid)
FROM pg_index i
WHERE i.indexrelid = to_regclass('public.orders_tenant_created_idx');
```

- Monitor old snapshots and `pg_stat_progress_create_index`. Failure can leave an
  invalid maintained index. Failed unique builds can still enforce uniqueness.
  Verify definition and readiness before supported cleanup or rebuild. A name match
  or IF NOT EXISTS cannot repair it.
- For partitioned parents use eligible per-partition concurrent builds and verified
  attachment. Check global uniqueness requirements. Concurrent drop accepts a
  single eligible index outside a transaction. Check constraint ownership and
  partition restrictions. Never fall back to ordinary blocking DROP automatically.
- Assess each ALTER subcommand. An additive nullable column can avoid rewriting while
  still taking ACCESS EXCLUSIVE. For eligible checks/FKs use separately committed
  NOT VALID and VALIDATE phases. Budget the validation scan and related table locks.
  A validated non-null CHECK can avoid a later SET NOT NULL scan, though locking remains.

## MySQL 8.4 / InnoDB

For an eligible ordinary secondary index, insist on explicit algorithm and concurrency.
Inspect actual catalog state and metadata-lock waits before and after the attempt.

```sql
ALTER TABLE orders ADD INDEX orders_tenant_created_idx
    (tenant_id, created_at DESC, id DESC), ALGORITHM=INPLACE, LOCK=NONE;
SHOW INDEX FROM orders;
```

INPLACE can rebuild for other operations. INSTANT permits only LOCK=DEFAULT or
omission on 8.4. Check row format, row-version budget and operation matrix.
`lock_wait_timeout` applies per metadata-lock attempt. A row-lock timeout cannot
bound that queue. Also set an overall deployment deadline. ALTER can implicitly
commit. Atomic DDL crash recovery cannot roll back a completed user migration.

## SQL Server 2022

Verify exact edition and index eligibility including data types. For eligible online
creation, the example's one-minute low-priority wait is illustrative. Substitute a
supported bound within the actual lock budget or do not schedule the operation.

```tsql
CREATE INDEX orders_tenant_created_idx ON dbo.orders (tenant_id, created_at DESC, id DESC)
WITH (ONLINE = ON (WAIT_AT_LOW_PRIORITY (MAX_DURATION = 1 MINUTES, ABORT_AFTER_WAIT = SELF)));
SELECT name, is_disabled, has_filter FROM sys.indexes
WHERE object_id = OBJECT_ID(N'dbo.orders') AND name = N'orders_tenant_created_idx';
```

Check key definitions and includes separately. Budget final schema locks, long
explicit transactions, log growth, concurrent DML, version storage and replica redo.
Do not kill blockers by default. For supported resumable work inspect
`sys.index_resumable_operations` and choose pause, resume or abort deliberately.
Do not assume online index options apply to column alterations.

## Control the migration runner

- Verify rendered SQL, target database/schema/role, runner history, per-step transaction
  mode, mutual exclusion and connection affinity. Runner locks cannot fence app writes.
  Keep long work separate from strong metadata locks. Restore session settings.
- Check Flyway per-script transaction control separately from PostgreSQL advisory lock
  lifetime. Session locks require a stable backend through the migrator. For Liquibase
  verify runInTransaction and executor behavior. Isolate nontransactional statements.
  Identify the actual initialization runner, target connection and ordering. Withhold
  clearance if independent runners can race or the target remains unresolved.
- On budget breach stop dispatch. Verify actual cancellation, released locks, residual
  objects, constraints, data and history. Classify absent, partial, completed or
  completed-but-unrecorded before retrying. NEVER repair history, bypass checksums or
  edit applied migrations to conceal uncertainty. Test restart and forward recovery.

[PostgreSQL index builds](https://www.postgresql.org/docs/18/sql-createindex.html) ·
[ALTER locks](https://www.postgresql.org/docs/17/sql-altertable.html) ·
[InnoDB operation matrix](https://dev.mysql.com/doc/refman/8.4/en/innodb-online-ddl-operations.html) ·
[SQL Server CREATE INDEX](https://learn.microsoft.com/en-us/sql/t-sql/statements/create-index-transact-sql?view=sql-server-ver16)
