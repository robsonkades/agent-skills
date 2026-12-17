# Engine differences for index design

## Physical model

| Concern                  | SQL Server                                     | MySQL/InnoDB                           | PostgreSQL                                   |
| ------------------------ | ---------------------------------------------- | -------------------------------------- | -------------------------------------------- |
| Table organization       | clustered index is the table; heap is optional | primary key is clustered; no user heap | heap is separate from indexes                |
| Secondary locator        | clustered key, or RID for a heap               | primary key                            | TID/`ctid`                                   |
| Covering syntax          | `INCLUDE`                                      | append to key; no `INCLUDE`            | `INCLUDE`, but heap visibility still matters |
| Partial subset           | filtered index                                 | no general partial index               | partial index                                |
| Expression support       | indexed computed column                        | functional/generated-column index      | expression index                             |
| Automatic child-FK index | no                                             | yes, required by InnoDB                | no                                           |

A wide clustered/primary key is multiplied into secondary indexes in SQL Server and InnoDB. The
same arithmetic does not apply to PostgreSQL's heap/TID model.

The InnoDB row assumes an explicit primary key. Without one, InnoDB selects a suitable
UNIQUE NOT NULL index, or creates a hidden clustered row ID when none exists. Inspect the
actual clustered key before estimating secondary-index width.

## Plan evidence

- SQL Server: compare `SeekPredicates` with residual `Predicate`, actual rows, executions, logical
  reads, lookups, and implicit conversions.
- MySQL: inspect `used_key_parts`, access type, actual rows/loops from `EXPLAIN ANALYZE`, and rows
  examined. “Using index” means covering, not merely index access.
- PostgreSQL: compare `Index Cond` with `Filter`, `Rows Removed by Filter`, loops, buffers, and
  `Heap Fetches`. An index-only scan depends on the visibility map maintained by VACUUM.

## Statistics versus an access path

Bad cardinality estimates do not by themselves establish a missing index. Inspect statistics
freshness, sampling, parameter skew and column correlation; compare a targeted statistics remedy
when estimation, rather than navigation, ordering or coverage, drives the proposal. Diagnosis of
one statement's estimate still belongs to [SQL query performance](../sql-query-performance/guide.md).

- **SQL Server:** a statistics object has a histogram only on its first key column, with densities
  for column prefixes; a multicolumn index does not provide a histogram on every key column.
  Consider standalone statistics when that information is all that is missing, instead of
  reordering or adding an index solely to obtain it.
- **PostgreSQL 18:** new ordinary column indexes can use existing column statistics; a new
  expression index needs `ANALYZE` or auto-analyze to collect its expression statistics. For an
  estimate-only expression or correlation problem, compare `CREATE STATISTICS` followed by
  `ANALYZE` with maintaining another index. A statistics object provides neither an access path
  nor uniqueness enforcement. Choose a statistics kind that fits the estimate problem; extended
  statistics are not used for table-join selectivity in PostgreSQL 18.
- **MySQL 8.4:** sampled InnoDB key-cardinality estimates and per-column histograms are distinct
  inputs. A histogram can inform selectivity even without an index on that column; it does not
  create indexed navigation. Repeated sampling can change estimates without a workload change.

Record which statistics were created or refreshed in the before/after plan comparison. A new
plan or lower estimated cost alone does not attribute the gain to the candidate index. Statistics
collection consumes resources and can change plans; fit it to the authorized scope and engine's
locking/replication behavior, then compare actual work under representative parameters.

## Semantics that do not port

- A single-column unique nullable key: SQL Server ordinarily permits one `NULL`; PostgreSQL and MySQL permit
  multiple `NULL`s by default. PostgreSQL 15+ can request `NULLS NOT DISTINCT`; SQL Server often
  uses a filtered unique index to express “unique when present.”
- Composite uniqueness applies to key tuples, not a one-NULL-per-column allowance. Verify null
  combinations and collation semantics with representative values. `INCLUDE` columns do not
  participate in uniqueness, whereas appending a column to a UNIQUE key changes its contract:
  `(email, status)` no longer guarantees unique `email`. MySQL covering extensions must not
  silently weaken a constraint this way.
- A partial/filtered index is usable only when the optimizer can prove the query predicate implies
  the index predicate at planning time. Parameterization and generic plans can defeat that proof.
  For PostgreSQL prepared statements, use the eligibility check below before replacing a full index.
- PostgreSQL requires immutable functions/operators in index expressions and partial predicates.
  A predicate based on `now()` cannot define a self-maintaining rolling window; do not falsely
  mark a wrapper `IMMUTABLE` to accept it. A literal cutoff remains fixed as time passes. Compare
  an ordinary timestamp key with the time predicate in the query, or an explicitly maintained
  subset whose update and lifecycle rules preserve correctness.
- SQL Server computed-column indexes have ownership, determinism, precision, type and session
  `SET` requirements. Verify them on both migration and application connections: incompatible
  query-session settings can cause the optimizer to ignore an otherwise existing index.
- MySQL 8.4 functional key parts inherit generated-column restrictions, including prohibited
  stored functions and subqueries. Check the expression's permitted functions, result type and
  collation against the real query; successful DDL alone does not establish usable navigation.
- PostgreSQL index order includes explicit `NULLS FIRST/LAST`; requested null placement can decide
  whether an index satisfies ordering.
- PostgreSQL BRIN summarizes physical page ranges and fits huge correlated tables and broad scans;
  it is not a cheap substitute for a selective B-tree.
- SQL Server columnstore, PostgreSQL GIN/GiST/SP-GiST/BRIN, and each engine's full-text facility
  answer different workloads. Select from predicate semantics, not feature-name resemblance.

## Partial indexes on the prepared application path

For PostgreSQL 18, inspect generated SQL and bind types, then the deployed preparation settings
and session `plan_cache_mode`. In Java, trace the resolved pgJDBC configuration, including
`prepareThreshold`: a JDBC `PreparedStatement` alone does not establish whether the server uses
a named prepared statement or a generic plan. A manually substituted literal can expose a
candidate without proving its applicability to the application's reused statement.

Consider an index on `jobs (tenant_id, created_at) WHERE state = 'ready'`. These are illustrative
predicate fragments, not measured plans; assume matching types and no other condition proving
the state:

| Application predicate under a generic plan | Partial-index eligibility                                                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tenant_id = $1 AND state = 'ready'`       | The fixed state proves the subset; the tenant parameter does not prevent eligibility. Cost still determines selection.                                        |
| `tenant_id = $1 AND state = $2`            | The plan must work for other states too, so it cannot use this partial index as the sole access path for this query, even if every observed bind was `ready`. |

A custom plan can use the supplied state value when proving eligibility. Inspect
`EXPLAIN EXECUTE` for the matching prepared statement and parameters: generic plans retain
parameter symbols, while custom plans substitute their values. Under PostgreSQL 18's `auto`
policy, initial custom plans do not establish which plan later executions use. When a controlled
comparison of `force_generic_plan` and `force_custom_plan` is needed, keep overrides local to
the diagnostic session and record them; the result does not prove that deployment uses that mode.

If the production path is unresolved, leave applicability and runtime benefit unverified and
retain the full index pending evidence. If generic planning makes the partial candidate
ineligible, compare a full composite index or a fixed-predicate application query only where
that query preserves the required behavior. Do not remove parameter binding for arbitrary input
or globally force custom planning just to obtain an attractive plan. An eligible index still
needs workload, write-cost and rollout validation before it replaces another access path.

## Partitioned tables and uniqueness

Separate the logical identity from the physical partitioning key. A unique index on
`(event_id, event_month)` allows the same `event_id` in different months; it is not global
uniqueness of `event_id`. Adding a partition column to make DDL succeed can therefore change
valid data, references and application conflict handling. Inspect every relevant unique key,
not just the primary key, before proposing a replacement.

- **PostgreSQL 18:** a unique or primary-key constraint on a partitioned table must include
  all partition-key columns; the partition key cannot contain expressions or function calls
  for this purpose. Child indexes enforce within their partitions; independent child unique
  indexes do not enforce an identifier's uniqueness across the parent table.
- **MySQL 8.4:** every unique key, including the primary key, must include every column used
  by the partitioning expression. A legal widened key is not evidence that the original
  uniqueness contract survived.
- **SQL Server:** a partitioned unique index must include its partitioning column in the key.
  A nonaligned unique index can be an alternative when the table's partition column is not
  part of the required identity. Check the actual index's partitioning definition and the
  partition-switch/maintenance requirements; retaining global uniqueness does not establish
  that the proposed aligned maintenance plan still works.

If required global uniqueness cannot be enforced by the proposed layout, retain a compatible
layout or expose the schema-design conflict for resolution. A separately coordinated uniqueness
mechanism requires its own concurrency, failure and lifecycle design; an uncoordinated application
check-then-insert is not a substitute for an enforced invariant. This guide does not authorize
changing identity, partition strategy or conflict semantics to obtain a faster access path.

### Decisive example

These are synthetic contract cases, not executed DDL or performance measurements. Consider a
proposal to partition a PostgreSQL 18 table by the stored, non-null `event_month` column;
`event_id` is also non-null. All other schema and workload inputs are unchanged:

| Required contract                                                      | Decision about `UNIQUE (event_id, event_month)`                                                       | Counterexample/check                                                                   |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| IDs may recur in different months but must be unique within each month | Candidate enforces that stated tuple contract; still assess plans, writes and rollout                 | Same ID/month pair must fail; same ID in two months may succeed                        |
| IDs must be unique across all months                                   | Reject it as the sole enforcement mechanism; preserve global identity and resolve the layout conflict | Same ID in two months would pass this composite constraint but violate the requirement |

If the scope of uniqueness is unknown, inspect constraints, referencing keys and application
contracts, then ask that specific question if still unresolved. Do not infer a weaker contract
from current data having no duplicates or from a proposed migration that happens to compile.

## UUID warning

Time ordering is a property of the value plus the column's comparison semantics. SQL Server
`uniqueidentifier` does not compare UUID v7 bytes in timestamp order; `BINARY(16)` preserves the
chosen byte order. InnoDB pays PK width in every secondary index. A PostgreSQL `uuid` primary key
does not automatically cluster heap rows; its values still affect B-tree locality and index size.

## Sources

- [SQL Server histograms, prefix densities and statistics choices](https://learn.microsoft.com/en-us/sql/relational-databases/statistics/statistics?view=sql-server-ver17)
- [PostgreSQL 18 expression and extended statistics](https://www.postgresql.org/docs/18/sql-createstatistics.html)
- [PostgreSQL 18 statistics collection and column correlation](https://www.postgresql.org/docs/18/planner-stats.html)
- [MySQL 8.4 optimizer statistics](https://dev.mysql.com/doc/refman/8.4/en/optimizer-statistics.html)
- [MySQL 8.4 ANALYZE TABLE sampling and operational behavior](https://dev.mysql.com/doc/refman/8.4/en/analyze-table.html)
- [PostgreSQL 18 partial-index predicate implication](https://www.postgresql.org/docs/18/indexes-partial.html)
- [PostgreSQL 18 prepared statements and custom/generic plans](https://www.postgresql.org/docs/18/sql-prepare.html)
- [pgJDBC server preparation and driver configuration](https://jdbc.postgresql.org/documentation/server-prepare/) — check the resolved driver's behavior and deployed settings.
- [PostgreSQL 18 partitioned uniqueness restrictions](https://www.postgresql.org/docs/18/ddl-partitioning.html#DDL-PARTITIONING-DECLARATIVE-LIMITATIONS)
- [MySQL 8.4 partitioning and unique keys](https://dev.mysql.com/doc/refman/8.4/en/partitioning-limitations-partitioning-keys-unique-keys.html)
- [SQL Server index partitioning and alignment](https://learn.microsoft.com/en-us/sql/relational-databases/partitions/partitioned-tables-and-indexes?view=sql-server-ver17)
- [PostgreSQL 18 CREATE INDEX, INCLUDE and uniqueness](https://www.postgresql.org/docs/18/sql-createindex.html)
- [PostgreSQL 18 HOT eligibility](https://www.postgresql.org/docs/18/storage-hot.html)
- [PostgreSQL 18 CLUSTER](https://www.postgresql.org/docs/18/sql-cluster.html) — explicit physical
  reordering is separate from an index definition and is not maintained by subsequent writes.
- [InnoDB clustered and secondary indexes](https://dev.mysql.com/doc/refman/8.4/en/innodb-index-types.html)
- [MySQL 8.4 functional key parts and expression matching](https://dev.mysql.com/doc/refman/8.4/en/create-index.html)
- [SQL Server computed-column index requirements](https://learn.microsoft.com/en-us/sql/relational-databases/indexes/indexes-on-computed-columns?view=sql-server-ver17)
- [SQL Server GUID comparison semantics](https://learn.microsoft.com/en-us/sql/connect/ado-net/sql/compare-guid-uniqueidentifier-values?view=sql-server-ver17)
