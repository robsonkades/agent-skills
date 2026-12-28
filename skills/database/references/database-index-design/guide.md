# Index decision

## Prove a gap before designing a key

Apply the root's executed-plan gate. For new schemas, separate mandatory integrity
constraints from provisional performance choices. Record table size and growth,
write-hot columns, every existing key, direction, collation, filter, included payload,
uniqueness, foreign-key support, partition scope, size and usage interval.

Build one row per important query and parameter cohort. Include observed calls/s,
equality joins, range predicates, ordering, limit, output, actual entries or pages
visited, rejected rows, lookups, spills and latency. Identify the specific cost a
different path must remove. Retain the current path if its work meets the budget and
the proposed change has no demonstrated net benefit.

## Derive the smallest candidate

1. Choose a useful contiguous equality prefix. Order equality keys by reuse across
   queries, statistics, physical cost and ordering needs. BAN automatic most-selective-first.
   A multi-value IN predicate need not leave the following keys globally ordered.
2. Compare **equality → sort → range** against **equality → range → sort** when
   ordering and filtering compete. The former can stop early for a limit but reject
   many rows. The latter can bound traversal but need a sort. Test both favorable
   and adverse parameter distributions. Verify backward scans, mixed directions,
   null placement and collation before creating a reverse index.
3. Mark each key as navigation, ordering, residual, enforcement or payload. Keys after
   the first range may filter without narrowing a single contiguous interval. Confirm
   actual traversal, repeated searches and skip scans on the deployed version.
4. Add payload ONLY IF saved lookups or narrower scans justify the bytes. Verify
   heap visibility or clustered lookups. Check existing implicit locators first.
5. For partial or filtered indexes require predicate implication on the actual
   prepared path. Compare a full index if runtime binds prevent proof. For expressions
   prove eligibility, type, collation and matching predicates. NEVER falsify volatility
   or determinism declarations or inline untrusted parameters to make a plan eligible.
6. Compare reusing an existing prefix, improving statistics, changing the access pattern
   and doing nothing. Do not bundle a statistics refresh with the candidate experiment.

For a tenant feed with a price range and newest-first limit, compare the observed work
of tenant/time/id order against tenant/price order plus a sort. Count rejected entries
before the limit for sparse matches. A global selectivity estimate can hide tenant skew.

## Compute costs in comparable units

| Quantity                   | Calculation or measurement                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| Read work saved per second | Sum over cohorts of (baseline − candidate logical reads per call) × calls/s                               |
| Steady storage             | Measure index bytes on representative data and scale with explicit density and growth assumptions         |
| Additional write work      | Compare CPU, logical writes and log bytes per insert, affected update and delete × their respective rates |
| Peak rollout footprint     | Existing and new structures, build scratch, retained logs, replica lag and concurrent maintenance         |
| Service impact             | Compare read and write p95/p99, lock duration, throughput and errors at matched concurrency               |

Keep units separate. Compare against actual budgets. An invisible or hypothetical
index cannot demonstrate write savings. Include page splits, cache displacement,
loss of HOT eligibility and secondary-locator width where applicable.

## Protect constraints and remove safely

- Appending a key can weaken UNIQUE. Test duplicate keys, null combinations, collation
  equivalence, cross-partition identity, referenced keys and concurrent conflicting inserts.
  UNIQUE(event_id, month) admits the same event in two months. Reject it when identity
  must be global. Do not replace enforced uniqueness with check-then-insert.
- NEVER drop an index on zero reads or prefix overlap alone. Verify counters span
  a full business cycle, all read roles, resets, failovers and rare jobs. Check FK and
  lock effects, direction, predicate, width, constraint ownership and statistics.
- Compare affected plans at realistic load. Record exact definition, recreation time,
  approval scope and rollback triggers. Change one independent index at a time.
  For deployment use the root's DDL controls. Verify definition, validity, write
  costs and workload behavior after completion or interruption.
- Report retain, add, replace or remove. For an accepted change provide the exact
  dialect-specific diff, role of each column and expected positioned versus residual
  predicates. Separate eligibility, optimizer choice and measured improvement.
