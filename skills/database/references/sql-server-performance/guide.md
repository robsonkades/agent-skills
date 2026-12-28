# SQL Server

## Check the actual execution environment

These probes target SQL Server 2022 rowstore. Confirm database, edition, compatibility,
service tier, replica role and session SET options. For the server-wide performance DMVs
below check VIEW SERVER PERFORMANCE STATE on 2022 and target-specific visibility.
Request a scoped capture when restricted. Substitute the actual object and session ID.

```sql
SELECT SERVERPROPERTY('ProductVersion') AS build, SERVERPROPERTY('Edition') AS edition,
       name, compatibility_level, is_read_committed_snapshot_on,
       snapshot_isolation_state_desc, is_accelerated_database_recovery_on
FROM sys.databases WHERE database_id = DB_ID();

DECLARE @obj int = OBJECT_ID(N'dbo.orders', N'U');
SELECT p.index_id, i.name, i.type_desc, i.is_unique, i.is_disabled, i.filter_definition,
       SUM(p.row_count) AS approx_rows, SUM(p.used_page_count) * 8 AS used_kib
FROM sys.dm_db_partition_stats AS p
JOIN sys.indexes AS i ON i.object_id = p.object_id AND i.index_id = p.index_id
WHERE p.object_id = @obj
GROUP BY p.index_id, i.name, i.type_desc, i.is_unique, i.is_disabled, i.filter_definition;

SELECT s.name, s.stats_id, p.last_updated, p.rows, p.rows_sampled, p.modification_counter
FROM sys.stats AS s OUTER APPLY sys.dm_db_stats_properties(s.object_id, s.stats_id) AS p
WHERE s.object_id = @obj;
```

Check metadata visibility for NULL object IDs. Use the heap or clustered index for
table cardinality. Do not sum rows across indexes. Inspect `sys.index_columns` and
`sys.columns` for key order, included payload, types and collations. Check privileges
on the database DMVs separately. On 2022 partition stats require VIEW DATABASE
PERFORMANCE STATE and VIEW SECURITY DEFINITION. Compare scoped statement rates and affected rows.
`user_updates` in index usage statistics cannot count affected rows.

## Obtain actuals and explain the difference

- Inspect the application's actual execution plan XML for runtime counters. Require
  executed operators, ActualRows, ActualExecutions and available ActualRowsRead per
  thread. Check aggregation before totaling. Compare with estimates on the same basis.
  `SET SHOWPLAN_XML ON` supplies estimates without execution. A ShowPlanXML root,
  cached plan or Query Store plan cannot alone establish runtime work.
- For an authorized isolated replay on a dedicated connection, enable the following
  around the exact typed parameterized call. Use the same session options and consume
  all results. Restore settings on every path or close the diagnostic connection.

```sql
SET STATISTICS IO ON;
SET STATISTICS TIME ON;
SET STATISTICS XML ON;
-- Execute the original bounded call here, preserving parameter declarations and values.
SET STATISTICS XML OFF;
SET STATISTICS TIME OFF;
SET STATISTICS IO OFF;
```

- Compare SeekPredicates with residual Predicate, logical reads, returned rows,
  repeated Key/RID Lookups and actual spill warnings. Check indexed-side
  CONVERT_IMPLICIT against bind types and collation. Verify Unicode round trips
  before changing JDBC binding. Never change global Unicode or ARITHABORT settings
  just to reproduce a console plan.
- For sniffing, match compiled and runtime parameters to the affected plan. Compare
  selective and broad inputs. Check actual histogram, leading column, sampling and
  modifications. A histogram covers only the first statistics key. Rebuilds can
  refresh statistics. Test one cause at a time and plan recovery from recompilation.
- Query Store aggregates by plan, interval and execution type. Weight durations by
  executions, preserve microseconds and identify aborted work. Means cannot recover
  p99 or the actual parameter list. For PSP verify version, compatibility level
  (160+ for SQL Server 2022), eligibility, settings and dispatcher/variant plans.
  Avoid blanket RECOMPILE, hints or forcing. Monitor force failures and define removal.
- A clustered key is carried into nonclustered rowstore locators. Account for width,
  page density, splits and write hotspots. Compare INCLUDE with lookup cost. Verify
  filtered-predicate implication, computed-column SET requirements and null uniqueness.
  For a filtered-index scan inspect effective and implicit SET values, statistics,
  compatibility level, bind types and actual operators. ARITHABORT alone cannot
  guarantee a seek. Require non-ASCII round trips and indexed predicate evidence
  before changing Unicode handling globally.
  [Filtered-index SET requirements](https://learn.microsoft.com/en-us/sql/t-sql/statements/create-index-transact-sql#filtered-indexes).
  Check partition alignment before changing a unique key. Do not transfer rowstore
  assumptions to columnstore or memory-optimized tables.

For a Query Store baseline bind the verified query ID and incident interval ID.
Check capture policy, retention, read/write state and full interval coverage. Run
separately for read and write statements. Keep failed and cancelled work separate.

```sql
DECLARE @query_id bigint = 42, @interval_id bigint = 7;
SELECT p.plan_id, r.runtime_stats_interval_id, r.execution_type_desc,
       SUM(r.count_executions) AS calls,
       SUM(r.avg_duration * r.count_executions) /
         NULLIF(SUM(r.count_executions), 0) AS mean_us,
       SUM(r.avg_logical_io_reads * r.count_executions) AS logical_pages
FROM sys.query_store_plan AS p
JOIN sys.query_store_runtime_stats AS r ON r.plan_id = p.plan_id
WHERE p.query_id = @query_id AND r.runtime_stats_interval_id = @interval_id
GROUP BY p.plan_id, r.runtime_stats_interval_id, r.execution_type_desc;
```

Compare complete matched intervals. The [runtime aggregates](https://learn.microsoft.com/en-us/sql/relational-databases/system-catalog-views/sys-query-store-runtime-stats-transact-sql?view=sql-server-ver16)
can contain multiple rows for an active interval. Do not attribute the entire
interval to a shorter incident or infer an individual execution's plan counters.

## Follow blockers and grants

```sql
DECLARE @sid smallint = 57;
SELECT r.session_id, r.request_id, r.blocking_session_id, r.status,
       r.wait_type, r.wait_time, r.wait_resource, r.total_elapsed_time,
       r.cpu_time, r.logical_reads, r.reads, r.writes, r.open_transaction_count,
       g.requested_memory_kb, g.granted_memory_kb, g.max_used_memory_kb
FROM sys.dm_exec_requests AS r
LEFT JOIN sys.dm_exec_query_memory_grants AS g
  ON g.session_id = r.session_id AND g.request_id = r.request_id
WHERE r.session_id = @sid OR r.blocking_session_id = @sid;

SELECT s.session_id, s.status, s.transaction_isolation_level, s.last_request_end_time,
       a.transaction_begin_time, a.transaction_state
FROM sys.dm_exec_sessions AS s
LEFT JOIN sys.dm_tran_session_transactions AS t ON t.session_id = s.session_id
LEFT JOIN sys.dm_tran_active_transactions AS a ON a.transaction_id = t.transaction_id
WHERE s.session_id = @sid;
```

Repeat for each positive blocking session, including sleeping owners. Inspect negative
blocker codes separately. Match `sys.dm_tran_locks` and `sys.dm_os_waiting_tasks`
to the actual resource. Coordinator counters can omit parallel worker activity.
Use the matching `xml_deadlock_report` from system_health where available.

| Signal                           | Required distinction                                                     |
| -------------------------------- | ------------------------------------------------------------------------ |
| LCK_M or Sch-M                   | Data versus schema lock, open transaction and queued DDL                 |
| PAGELATCH versus PAGEIOLATCH     | In-memory page contention versus I/O, identify page and object           |
| RESOURCE_SEMAPHORE               | Requested, granted and used memory versus concurrent demand and limits   |
| WRITELOG versus HADR_SYNC_COMMIT | Local flush volume/latency versus synchronous secondary hardening        |
| ASYNC_NETWORK_IO                 | Client consumption, result volume and transport                          |
| CXPACKET / CXCONSUMER            | Worker distribution, skew and CPU saturation before changing parallelism |

For version pressure inspect generation, oldest snapshots and cleanup. With ADR check
the persistent version store, otherwise tempdb. RCSI supplies statement snapshots.
SNAPSHOT can encounter update conflicts. Neither removes writer or schema conflicts.

[Actual XML](https://learn.microsoft.com/en-us/sql/t-sql/statements/set-statistics-xml-transact-sql?view=sql-server-ver16) ·
[Requests](https://learn.microsoft.com/en-us/sql/relational-databases/system-dynamic-management-views/sys-dm-exec-requests-transact-sql?view=sql-server-ver16) ·
[Statistics](https://learn.microsoft.com/en-us/sql/relational-databases/system-dynamic-management-views/sys-dm-db-stats-properties-transact-sql?view=sql-server-ver16) ·
[PSP eligibility](https://learn.microsoft.com/en-us/sql/relational-databases/performance/parameter-sensitive-plan-optimization?view=sql-server-ver16)
