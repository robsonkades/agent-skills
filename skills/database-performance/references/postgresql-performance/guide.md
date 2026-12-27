# PostgreSQL

## Identify the session and baseline

These probes target PostgreSQL 16–18. Substitute the verified schema and table.
Use a monitoring role with the necessary visibility. Each sample needs a fresh,
short monitoring transaction. Cached statistics, publication lag, denied fields and
resets invalidate naive deltas. Do not reset shared counters.

```sql
SELECT current_setting('server_version') AS server_version, current_database(),
       current_user, pg_is_in_recovery(), current_setting('transaction_isolation'),
       current_setting('plan_cache_mode'), current_setting('track_io_timing');

SELECT statement_timestamp() AS sampled_at, s.relid, s.n_live_tup, s.n_dead_tup,
       s.n_tup_ins, s.n_tup_upd, s.n_tup_del, s.n_tup_hot_upd, s.n_mod_since_analyze,
       s.last_analyze, s.last_autoanalyze, s.last_vacuum, s.last_autovacuum,
       age(c.relfrozenxid) AS xid_age, c.relpages, c.relallvisible,
       pg_table_size(s.relid) AS table_bytes, pg_indexes_size(s.relid) AS index_bytes
FROM pg_stat_user_tables s JOIN pg_class c ON c.oid = s.relid
WHERE s.relid = to_regclass('public.orders');

SELECT i.indexrelid::regclass, i.indisunique, i.indisvalid, i.indisready,
       pg_get_indexdef(i.indexrelid), pg_relation_size(i.indexrelid) AS bytes,
       u.idx_scan, u.idx_tup_read, u.idx_tup_fetch
FROM pg_index i LEFT JOIN pg_stat_user_indexes u ON u.indexrelid = i.indexrelid
WHERE i.indrelid = to_regclass('public.orders');
```

Check actual partitions separately. Live and dead tuple counts are estimates.
Scan counts can include multiple searches per statement. For statement rates use
matched trace events or, when already enabled, bind the actual four-part key below
in pg_stat_statements (oid, oid, bigint, boolean). Check installed extension columns.
Preserve 64-bit IDs. On supported extension versions also select `stats_since`.

```sql
SELECT statement_timestamp(), dbid, userid, queryid, toplevel, calls,
       total_exec_time, rows, shared_blks_hit, shared_blks_read,
       temp_blks_written, wal_bytes
FROM pg_stat_statements
WHERE dbid = $1 AND userid = $2 AND queryid = $3 AND toplevel = $4;
```

Compare successful call deltas over a continuous interval. Check failures and active
requests separately. `Δtotal_exec_time / Δcalls` gives mean milliseconds per completion.
Classify statements and count affected rows separately for the read/write mix.

## Read the executed path

Use a captured `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` on the representative
statement, or `EXPLAIN (ANALYZE, BUFFERS) EXECUTE name(...)` on the same prepared
session under the root's execution rules. Add WAL for write work. TIMING OFF removes
node timing overhead and evidence. Plain EXPLAIN cannot supply runtime proof.

- Compare estimated rows with actual rows per loop. Multiply per-loop rows, removed
  rows and times by loops for approximate total work. Buffers already span loops.
  Parent times and buffers include children. Account for parallel participants.
- Compare Index Cond, Filter, Rows Removed, Heap Fetches, rechecks and lossy heap blocks.
  An index condition may filter without shortening traversal. PostgreSQL 18 B-tree
  skip scans can reposition. Check searches and buffers before judging the prefix.
- Shared reads can hit the OS cache. Correlate I/O timing, device latency and waits.
  For external sorts, hash batches and temporary blocks check estimates, row width,
  simultaneously live operations and workers. Count shared Parallel Hash state once.
  Test scoped memory changes only within a concurrency budget.
- Inspect `pg_stats`, sampled skew and parent statistics. Analyze partitioned parents
  explicitly when stale. Test targeted ANALYZE separately. Extended dependencies can
  help same-table equality predicates, MCV captures combinations and ndistinct helps
  group counts. Do not assume direct join-selectivity correction.
- Check pgJDBC `prepareThreshold` separately from generic/custom choice. Inspect
  `pg_prepared_statements` on the affected backend after representative warm-up.
  Compare forced modes in isolation only. A generic `state = $1` cannot alone prove
  a partial predicate `state = 'ready'`. A fixed state and bound tenant may qualify.
- Verify immutable index expressions. Compare INCLUDE with heap visibility and width,
  BRIN with physical correlation and lossy rechecks, and GIN with the actual operator.
  Plain B-tree payload cannot supply a substring search.

## Find blockers and cleanup pressure

```sql
SELECT statement_timestamp() AS sampled_at, pid, state, backend_xmin,
       statement_timestamp() - xact_start AS transaction_age,
       wait_event_type, wait_event, pg_blocking_pids(pid) AS blockers
FROM pg_stat_activity
WHERE datname = current_database() AND pid <> pg_backend_pid()
  AND (xact_start IS NOT NULL OR wait_event_type = 'Lock')
ORDER BY xact_start LIMIT 50;
```

Filter directly by observed PID when a limited sample misses it. Follow granted and
queued blockers through `pg_locks`. PID zero can identify prepared work. Inspect
`pg_prepared_xacts`. An idle backend's last query may differ from the lock owner's
earlier statement. A queued exclusive ALTER can stall later readers.

- Before blaming vacuum, correlate dead-but-unremovable tuples, active horizons, slots,
  standby feedback, prepared transactions and `pg_stat_progress_vacuum`. A streaming
  cursor can pin a snapshot. Check transaction end and pool return on cancellation.
- Compare `Δn_tup_hot_upd / Δn_tup_upd`, table growth and reads. HOT needs same-page
  space and unchanged columns referenced by non-summarizing indexes. Recheck after
  adding payload. Dead tuples alone cannot quantify bloat.
- Verify autovacuum trigger, completion and freeze headroom. PostgreSQL 18 adds
  `autovacuum_vacuum_max_threshold`. NEVER disable maintenance as a latency fix.
  VACUUM FULL rewrites under exclusive lock. REINDEX cannot reclaim heap bloat.
- For commit stalls compare `pg_stat_wal` deltas, sync latency, checkpoint causes,
  archive backlog and replica pressure. `max_wal_size` cannot cap retained WAL.

[Plan counters](https://www.postgresql.org/docs/18/using-explain.html) ·
[Activity and resets](https://www.postgresql.org/docs/16/monitoring-stats.html) ·
[Statement statistics](https://www.postgresql.org/docs/17/pgstatstatements.html) ·
[Prepared plans](https://www.postgresql.org/docs/18/sql-prepare.html) ·
[Multicolumn indexes](https://www.postgresql.org/docs/18/indexes-multicolumn.html) ·
[Vacuum](https://www.postgresql.org/docs/18/routine-vacuuming.html)
