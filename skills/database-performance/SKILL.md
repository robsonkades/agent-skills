---
name: database-performance
description: Diagnose database performance and plan data changes. Use for SQL execution plans, index
  design, JDBC pool sizing, ORM fetching and batching, bulk imports, change data capture (CDC),
  online schema migration and engine selection. Includes PostgreSQL, MySQL/InnoDB and SQL Server
  behavior.
---

# Database performance and data changes

## Start from the observed behavior

Identify the engine and version, workload, affected operation and time window.
Compare a representative slow operation with a known baseline. Separate time
waiting for a connection, SQL execution, blocking, network transfer and client
work. Keep the same inputs, concurrency and data distribution when comparing
alternatives. Protect sensitive values in traces and plans.

For a known mechanism, go directly to its guide. When the outcome depends on
the engine, also consult the matching engine guide. For example, a growing
pool queue can be caused by a transaction holding connections while waiting
on a lock. Check the hold time and the blocker before resizing the pool.

## Locate the bottleneck

| Decision                                                                                                   | Guide                                                                               |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Determine whether time is spent acquiring a connection, running SQL, waiting on locks or consuming results | [Database triage](references/triage/guide.md)                                       |
| Explain a plan with row counts, parameter values, work done and waits                                      | [SQL query performance](references/sql-query-performance/guide.md)                  |
| Choose an index for a workload and account for write and storage costs                                     | [Index design](references/database-index-design/guide.md)                           |
| Distinguish connection scarcity from slow work and budget concurrency across replicas                      | [Connection pools](references/connection-pool-sizing/guide.md)                      |
| Find excess ORM round trips, hidden fetches and ineffective batches                                        | [ORM fetching and batching](references/orm-fetch-and-batching-performance/guide.md) |

## Check engine behavior

| Decision                                                             | Guide                                                            |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Check PostgreSQL plans, statistics, vacuum progress and contention   | [PostgreSQL](references/postgresql-performance/guide.md)         |
| Check InnoDB access paths, locks, buffer use and transaction history | [MySQL and InnoDB](references/mysql-innodb-performance/guide.md) |
| Check SQL Server plans, waits, grants and parameter sensitivity      | [SQL Server](references/sql-server-performance/guide.md)         |

## Move or change data

| Decision                                                                         | Guide                                                                                         |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Choose batch boundaries and reconcile errors, retries and partial imports        | [Bulk loading](references/database-bulk-loading/guide.md)                                     |
| Track a CDC snapshot, log position, lag and safe restart point                   | [Change data capture](references/change-data-capture-operations/guide.md)                     |
| Change schema while readers and writers coexist and verify backfill and rollback | [Online schema changes](references/online-database-schema-migrations/guide.md)                |
| Compare engines, build a representative trial and plan a cutover                 | [Engine selection and migration](references/database-engine-selection-and-migration/guide.md) |

## Verify the claim

For a diagnosis, report what the evidence rules in or out and the next
discriminating observation. For a change, check correctness and compare the
same operation before and after. Include tail latency, throughput and costs
shifted to writes or other callers when relevant. Use existing read-only
evidence first. An actual plan may execute its statement. Rehearse mutating
or expensive checks on disposable data before considering a live operation.

For migrations, identify the authoritative writer, mixed-version compatibility,
checkpoint and rollback or recovery limit. Validate row contents and side
effects after a retry. Use `distributed-systems` for cross-service guarantees
and `architecture-governance` for a consequential technology decision when
needed. Keep unresolved operational assumptions explicit.
