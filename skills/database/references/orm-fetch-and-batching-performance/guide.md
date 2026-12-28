# Generated SQL and round trips

## Prove amplification before choosing a remedy

Capture one operation through serialization and connection return. Group executions
by SQL fingerprint, bind types, parent or association key and caller. Include count
queries, implicit flushes, retries, lazy reads during rendering and generated IDs.
Use scoped telemetry or an isolated fixture. NEVER reset a shared ORM statistics
factory or log raw customer values to obtain counts.

1. Run the same traversal with zero, one, several and many parents. Include repeated
   and distinct foreign keys, empty relationships, skewed child counts and another
   tenant. Record cache state and transaction boundaries.
2. Report per request the parent count, distinct accessed keys, SQL executions,
   round trips, rows and bytes transferred, hold time and latency. Preparations,
   JDBC batches and server executions measure separate events.
3. Find where the repeated call originates. Compare call growth with traversed
   relationships. Separate retry loops, manual queries, intentional per-row checks
   and repeated loading. A global call count alone cannot establish N+1.
4. If one statement also dominates, inspect its actual plan. If changing the SQL
   shape, satisfy the root's tuning gate for each affected statement first.
   Without actuals report the measured amplification and request representative plans.

## Compare the resulting SQL

| Failure                           | Candidate to test after the gate                          | Rejection condition                                                          |
| --------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Repeated key lookup               | Bounded set fetch or join                                 | Missing optional parents or excessive repeated parent bytes                  |
| Two independent child collections | Separate bounded reads by root key                        | Cross-product or incomplete child collections                                |
| Pagination over joined children   | Page ordered root IDs, then fetch those roots             | In-memory pagination, missing roots, unstable order or unbounded child count |
| Repeated child filters            | Separate parent qualification from complete child loading | Matching subset passed off as complete collection                            |
| Extra count query                 | Measure separately and remove only if contract allows     | Exact totals still required                                                  |
| Oversized entity payload          | Narrow scalar projection                                  | Changed null handling, identity, visibility or access policy                 |

Preserve tenant scope and restore ID-page order explicitly. Two reads can see different
states under READ COMMITTED. Verify the required snapshot contract. An ID page does
not cap child rows. Test ties and deep pages separately. NEVER fix a local symptom
by globally forcing eager loads or extending the session lifetime.

## Verify write batching independently

- Count pre-insert reads, ID allocation, logical writes, addBatch calls, actual
  executeBatch group sizes, driver rewrites, commits and wire round trips.
  Distinguish a persistence-context flush from a database commit.
- Match generated key strategy, provider/dialect and driver. For example Hibernate
  6.6 IDENTITY inserts cannot use ordinary JDBC insert batching. Verify the actual
  path before attributing a regression. Do not change IDs to fit a batching example.
- Test repeated keys and a bad middle row. Check rollback, warnings and ordered
  per-statement outcomes. SUCCESS_NO_INFO cannot prove a version predicate matched.
  Race two writers on one version and prove stale updates are rejected.
- Compare useful throughput, affected rows, lock duration, memory and redo/WAL at
  equal load. Fewer client calls alone cannot establish a faster or equivalent path.

Return generated SQL, bind shapes, per-cardinality counts, cost and result assertions.
Limit conclusions to observed statements, driver behavior and transaction scope.
Exclude provider mapping, repository implementation and framework wiring.

[Hibernate 6.6 batching](https://docs.hibernate.org/orm/6.6/userguide/html_single/#batch) ·
[Fetch joins and paging](https://docs.hibernate.org/orm/6.6/querylanguage/html_single/) ·
[JDBC partial batch results](https://docs.oracle.com/en/java/javase/25/docs/api/java.sql/java/sql/BatchUpdateException.html)
