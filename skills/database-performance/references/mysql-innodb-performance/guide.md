# MySQL and InnoDB

## Identify engine, volume and workload

Target MySQL 8.0.18+ and 8.4. Verify the patch, fork, table engine and enabled
Performance Schema consumers. Check SELECT access to each referenced monitoring
table. If denied, request a limited export from an authorized observer. A permission
error cannot exclude a wait. Substitute the actual database, table and captured
digest. Use the target session for session settings.

```sql
SELECT VERSION(), @@version_comment, DATABASE(), CURRENT_USER(),
       @@session.transaction_isolation, @@session.sql_mode, @@read_only;
SELECT ENGINE, TABLE_ROWS, DATA_LENGTH, INDEX_LENGTH
FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_name = 'orders';
SHOW CREATE TABLE orders;
SHOW INDEX FROM orders;
```

TABLE_ROWS and key cardinalities are estimates. Check sampling and metadata age.
For representative read and write statements capture paired snapshots. Protect
sensitive statement samples and check resets, digest loss, instrumentation and uptime.

```sql
SELECT NOW(6) AS sampled_at, SCHEMA_NAME, DIGEST, COUNT_STAR, SUM_ERRORS,
       SUM_TIMER_WAIT, SUM_ROWS_EXAMINED, SUM_ROWS_SENT, SUM_ROWS_AFFECTED,
       SUM_CREATED_TMP_DISK_TABLES, SUM_SORT_MERGE_PASSES
FROM performance_schema.events_statements_summary_by_digest
WHERE SCHEMA_NAME = DATABASE() AND DIGEST = ?;
```

Bind the digest using the driver. Convert timer deltas from picoseconds to milliseconds
by dividing by 1e9. Divide by calls only for comparable populations. A digest can hide
skew and multiple plans. Attribute calls to the operation through traces.

## Inspect access and storage

- For supported statements, `EXPLAIN ANALYZE` executes and reports iterator timings,
  rows and loops. Match its tree to `EXPLAIN FORMAT=JSON` for key parts, conditions
  and cost. Plain EXPLAIN can invoke a writing stored function via a subquery.
  Inspect functions and side effects even when collecting estimates.
- Iterator times include children and average over loops. Compare rows examined
  with returned rows, residual filters, repeated clustered lookups, materialization
  and sort work. Using filesort alone cannot establish disk I/O. Correlate temporary
  file activity and memory limits. Check real client fetch time separately.
- Inspect the clustered key. With no explicit PK check the first eligible UNIQUE
  NOT NULL key or hidden row ID. Account for its width in secondary indexes.
  MySQL lacks general partial indexes and INCLUDE. Appending keys to achieve coverage
  can weaken uniqueness. Verify functional key restrictions, result type and collation.
- Compare histogram coverage, sampled persistent statistics and data skew before
  targeted ANALYZE TABLE. Budget locks and plan changes. Verify the result after
  application binds, prepared execution and Connector/J rewrites.
- Verify cursor fetching and server preparation on the resolved driver. An open stream
  can retain a read view and connection. Test closing an unread result and cancellation.

## Trace locking and history

```sql
SELECT w.REQUESTING_THREAD_ID AS waiter, w.BLOCKING_THREAD_ID AS blocker,
       r.OBJECT_SCHEMA, r.OBJECT_NAME, r.INDEX_NAME, r.LOCK_TYPE,
       r.LOCK_MODE AS requested, b.LOCK_MODE AS blocking_mode
FROM performance_schema.data_lock_waits w
JOIN performance_schema.data_locks r ON r.ENGINE = w.ENGINE
 AND r.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID
JOIN performance_schema.data_locks b ON b.ENGINE = w.ENGINE
 AND b.ENGINE_LOCK_ID = w.BLOCKING_ENGINE_LOCK_ID
WHERE r.OBJECT_SCHEMA = DATABASE() LIMIT 50;

SELECT OWNER_THREAD_ID, OBJECT_NAME, LOCK_TYPE, LOCK_DURATION, LOCK_STATUS
FROM performance_schema.metadata_locks
WHERE OBJECT_SCHEMA = DATABASE() AND OBJECT_NAME = 'orders' LIMIT 50;
```

Follow the relevant thread IDs through `performance_schema.threads` to connection
IDs and `information_schema.innodb_trx`. Check blocker age, isolation and actual
index interval. A pending exclusive metadata request can queue later traffic.
For deadlocks inspect the matching cycle in an authorized, redacted
`SHOW ENGINE INNODB STATUS` capture. The latest cycle may be unrelated.

- At REPEATABLE READ a found record through full non-null unique equality can avoid
  the preceding gap lock. A miss, partial key or range can lock gaps and block inserts.
  Check secondary and FK work. READ COMMITTED still uses gap locks for some FK and
  duplicate checks. Preserve snapshot and binlog requirements.
- For purge lag compare history-list trend, oldest read views, write rate and purge
  progress. A long transaction alone does not establish when its view was created.

## Separate write-path bottlenecks

```sql
SHOW GLOBAL STATUS WHERE Variable_name IN (
  'Uptime','Threads_running','Innodb_buffer_pool_read_requests',
  'Innodb_buffer_pool_reads','Innodb_buffer_pool_wait_free','Innodb_log_waits',
  'Innodb_os_log_written','Innodb_redo_log_current_lsn',
  'Innodb_redo_log_checkpoint_lsn','Innodb_redo_log_capacity_resized'
);
```

Use available fields only. Difference cumulative events over a stable interval.
Treat Threads_running as a gauge. Compare current minus checkpoint LSN within each
sample with effective redo capacity where supported.

| Evidence                                            | Check next                                                                 |
| --------------------------------------------------- | -------------------------------------------------------------------------- |
| Log waits increase                                  | Log buffer, large transactions and flush progress before file sizing       |
| Checkpoint age keeps growing                        | Generation versus sustained drain and device latency before burst capacity |
| Commit slows with low checkpoint pressure           | Redo/binlog sync, group commit and replica acknowledgements                |
| Wait-free counter increases despite high cache hits | Dirty-page flushing, eviction and clean-page availability                  |

Never relax durability to claim a speedup. Verify the same failure guarantees and
include global, connection, temporary and OS allocations in the memory budget.

[Iterator plans](https://dev.mysql.com/doc/refman/8.4/en/explain.html) ·
[Lock edges](https://dev.mysql.com/doc/refman/8.4/en/performance-schema-data-lock-waits-table.html) ·
[Digest counters](https://dev.mysql.com/doc/refman/8.4/en/performance-schema-statement-summary-tables.html) ·
[Lock scope](https://dev.mysql.com/doc/refman/8.4/en/innodb-locks-set.html) ·
[Status variables](https://dev.mysql.com/doc/refman/8.4/en/server-status-variables.html)
