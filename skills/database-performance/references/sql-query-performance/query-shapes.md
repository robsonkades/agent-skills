# Rewrite decisions

Before changing SQL, write down the required row identity, multiplicity, tenant and access
predicates, nulls, collation, ordering, time zone, isolation, pagination and side effects.
Use the actual plan gate for every performance rewrite. A semantic defect can be reported
directly without claiming that its correction will be faster.

## Inspect the access condition

| Suspicious shape                               | FORBIDDEN shortcut                                                      | Test instead                                                                                      |
| ---------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `DATE(ts) = :day` on an ordinary timestamp key | Assume a plain index can navigate the expression                        | Bind typed lower and exclusive upper boundaries for the intended local calendar day               |
| `LOWER(email) = :value`                        | Drop normalization to obtain a seek                                     | Verify a matching expression, computed key or normalized value with identical collation semantics |
| Numeric bind against a string key              | Cast the indexed column or assume conversion direction                  | Inspect the actual converted operand and bind the column's type if the contract permits           |
| `LIKE '%term%'`                                | Prescribe a plain B-tree prefix seek or silently change to token search | Preserve substring semantics and test the engine's supported search structure                     |
| `LIKE 'abc%'`                                  | Assume eligibility from syntax alone                                    | Check collation, operator class, escaping, parameter visibility and range conditions              |
| Wide projection                                | Remove columns without knowing consumers                                | Measure bytes, lookup work and required output before narrowing                                   |
| `a = ? OR b = ?`                               | Split into overlapping UNION ALL branches                               | Test index combination and prove disjoint branches under SQL three-valued logic                   |

A function can already have an expression index or an optimizer transformation. Reject
the diagnosis if the actual access condition disproves it. For dates derive both
midnights in the intended zone, including daylight-saving transitions.

## Deep pagination

Measure shallow and deep pages with the same filters. Capture skipped rows, sort work,
reads, first-row latency, total consumption and the independent count query. For sequential
navigation, compare a seek on a stable unique ordering. This PostgreSQL/MySQL shape assumes
non-null values, descending order, a unique pair within tenant and identical filters.

```sql
SELECT id, created_at FROM orders
WHERE tenant_id = :tenant
  AND (created_at < :last_ts OR (created_at = :last_ts AND id < :last_id))
ORDER BY created_at DESC, id DESC
LIMIT :page_size;
```

Omit the cursor predicate on the first page. Use native typed binds and SQL Server
`TOP (@page_size)` instead of LIMIT there. Verify actual range positioning. Compare a
supported row-value predicate if the disjunction leaves expensive residual work.
Bind cursors to the authorized tenant, filters and exact timestamp precision.

- Reverse comparison per sort direction. Define null ordering and a unique tie-breaker.
- Test equal timestamps across a boundary, deletes, inserts and moving sort keys.
  Neither OFFSET nor keyset freezes a cross-request snapshot. Specify a consistency
  boundary or document tolerated changes.
- Preserve arbitrary page jumps if required. Test bounded offsets or materialized
  anchors. Never remove an exact total or change navigation without agreement.

### Counterexample from a disposable fixture

The same cursor can become a residual filter on one engine and a range on another.
Compare the expanded predicate above with
`(created_at, id) < (:last_ts, :last_id)` where row comparison is supported.

In a local test the key was `(tenant_id, created_at DESC, id DESC)`. One tenant had
30,001 rows with IDs 100 through 30,100, each timestamp equal to a fixed instant
plus floor(id / 4) seconds. The cursor after 25,000 rows ended at ID 5101.
Both literal forms returned the same next 50 IDs and timestamps as the OFFSET control.

| Engine           | Expanded OR                                              | Tuple comparison                                   |
| ---------------- | -------------------------------------------------------- | -------------------------------------------------- |
| PostgreSQL 16.16 | Only tenant in Index Cond, 25,000 rows removed by filter | Cursor in Index Cond, no residual discard          |
| MySQL 8.0.46     | Covering range scan emitted 50 rows                      | Tenant lookup emitted 25,050 rows before filtering |

Use this as a test of plan interpretation. Recheck the real prepared path, distribution,
types and work at depth. Never infer a universal winning syntax or latency reduction.

## Prove equivalence

- For membership, compare EXISTS only if inner multiplicity and values are irrelevant.
  JOIN plus DISTINCT may collapse separate outer rows sharing a projected value.
- For NOT IN versus NOT EXISTS, test null outer values against empty, null-containing,
  matching and nonmatching sets. Preserve the required policy.
- For outer joins, distinguish a filter on matched children from a filter eliminating
  unmatched parents. Test zero, one and many children and two sibling collections.
- Keep authorization predicates in all branches. Test a second tenant, duplicates, ties
  and empty results. Check type, order and multiplicity on the same snapshot.
- Compare grouped projected values and counts in both directions or use a supported
  multiset difference. Plain set difference can hide lost duplicates. Check ordered
  results positionally. Re-evaluate volatile expressions, errors and write effects.
