# Index decisions

An index can serve one or more of these jobs. Identify the required combination before proposing
one; competing key order, width and write costs can favor different designs.

| Job           | What it needs                                                         |
| ------------- | --------------------------------------------------------------------- |
| **Filtering** | Searchable predicates matching the index/access method                |
| **Ordering**  | The sort columns, in order, after the equality columns                |
| **Covering**  | Needed values available from the index after predicate simplification |

## Selectivity decides whether filtering is worth it

Selectivity here is the fraction of rows a predicate keeps. A non-covering path may fetch table
pages, with cost depending on clustering, caching and batching; a scan reads broadly. Often the
more selective path favors an index, but ordering, covering and LIMIT also matter. Any crossover
depends on the engine, storage, locality and row width, not a percentage to memorize.

What follows from that:

- **A column with two distinct values** can be heavily skewed: an `active=false` value matching
  0.1% may benefit from a normal or partial/filtered index. Measure the queried value's frequency;
  two possible values do not imply 50/50. Covering/ordering may add other benefits.
- **A nearly unique equality predicate** — an id, an email, an external reference — usually
  gives a selective lookup; wide ranges on the same column need a different assessment.
- **Distinct count alone does not describe value frequency.** A `tenant_id` with 5,000 values is highly selective for
  4,999 tenants but retains 80% for another. Different access paths may be best; the larger tenant
  can also be slower simply because it requires more useful work. Compare plans and costs.

Use statistics and observed rows first. Exact counts may be expensive and must share a meaningful
snapshot/population; collect them only when the decision needs that precision.

## Composite indexes serve a leading prefix

A B-tree on `(a, b, c)` commonly narrows by the leading prefix. Non-leading predicates may still
use index scans or version-specific skip scans (for example PostgreSQL 18); that does not give
them the same cost as a dedicated `(b)` index. Inspect the exact access conditions and pages read.

A candidate construction sequence; choose between range navigation and ordering where they compete:

1. **Start with equality predicates that establish the useful leading prefix.** Their relative
   order may not matter for this one lookup, but can matter for other queries, ordering,
   statistics, compression, and vendor-specific access paths.
2. **Then the range used to bound the scan** (`>`, `<`, `BETWEEN`, `LIKE 'prefix%'`). Columns after
   it may still filter or cover even when they cannot further narrow that range in a given engine.
3. **Consider the columns needed for ordering**, where the preceding keys, direction and engine rules
   allow the sort to be avoided. A range on another column can prevent that ordering.
4. **Consider remaining columns needed to cover.** Included payload columns are not search keys;
   extra key columns may also serve other predicates. Wider keys/payload have distinct costs.

For `tenant_id = ? AND created_at > ?`, `(tenant_id, created_at)` commonly narrows a useful
contiguous range. `(created_at, tenant_id)` can scan a broader range yet filter by tenant inside
the index. Required ordering/LIMIT and other queries can change the best choice; this is a
candidate construction process, not a universal equality-range-order recipe.

## Covering, and its cost

If the index contains all required values, it can cover the query. This does not universally
eliminate table access: PostgreSQL MVCC visibility can require heap fetches unless the relevant
pages are all-visible. Read actual heap fetches and the engine's rules, not just the node name.

Check whether the planner can prove a filter from a partial index's predicate before adding that
column as payload. PostgreSQL 17 can plan an index-only scan using `(subject, target) WHERE success` for
`SELECT target FROM tests WHERE subject = $1 AND success` without storing `success`: every
index entry already satisfies that filter. The planner must recognize the implication at planning
time. A generic prepared plan for `subject = $1 AND success = $2` cannot assume `$2` is always
true; a custom plan with a known value may prove it. Inspect the actual prepared plan and
visibility work. Adding payload columns cannot make a partial index contain excluded rows.

The costs are real:

- The index gets wider, so fewer entries fit per page and more pages are read for the same range.
- Key and payload values add maintenance on relevant writes. An assignment alone does not prove
  an indexed value changed; actual work depends on engine behavior, expressions/predicates and
  update optimizations. PostgreSQL 17/18 HOT requires unchanged columns referenced by non-summarizing
  indexes and enough space on the old heap page; summarizing indexes such as BRIN are an exception
  and can still need maintenance. A non-HOT update can require entries even in otherwise unchanged indexes.

Covering can save costly heap/table lookups or provide a narrower scan for required work; dominant
lookup cost is not a prerequisite. Compare the executed path's reads/visibility work against width,
write and cache costs. `SELECT *` can make a previously covering index insufficient, but is not intrinsically
non-covering; clustered/all-column access paths are counterexamples.

## When the answer is no index

- **The predicate returns most rows.** A scan may be cheapest; required bulk/reporting work is
  not a design defect by itself. Consider ordering, covering and throughput requirements.
- **A small or cached table has a cheaper adequate scan.** Size or residency alone does not prove
  that choice; an index can still save filtering, ordering/LIMIT or wide-row work.
- **The write cost exceeds the read benefit.** A high-write, low-read table with an index added
  for a report run twice a day.
- **An existing index serves the prefix.** `(a)` may be redundant beside `(a, b)`, but its narrower
  size can change cost. Require evidence of benefit and inspect uniqueness/other dependencies.
- **The real fix is elsewhere** — the statement is issued N times ([ORM fetching and batching](../orm-fetch-and-batching-performance/guide.md)),
  or the result should have been cached (`distributed-systems` (Caching strategies)).

## Removing one

Indexes accumulate and are rarely deleted, because deletion feels riskier than addition. It is
not free to keep them: storage and relevant insert/update/delete maintenance accumulate.

Before removing, inspect a representative usage window, counter resets, replicas, rare jobs,
constraints and foreign-key/locking effects. Zero reads is not proof of no dependency. Use an
authorized engine-specific rollout and recovery plan: rebuilding may be expensive and blocking.

Sources: [PostgreSQL 18 multicolumn B-trees](https://www.postgresql.org/docs/18/indexes-multicolumn.html),
[PostgreSQL 17 covering and visibility](https://www.postgresql.org/docs/17/indexes-index-only-scans.html).
For predicate proof and parameter visibility, see
[PostgreSQL 17 partial indexes](https://www.postgresql.org/docs/17/indexes-partial.html) and
[prepared plans](https://www.postgresql.org/docs/17/sql-prepare.html).
For maintenance, see [PostgreSQL 17 HOT](https://www.postgresql.org/docs/17/storage-hot.html) and
[PostgreSQL 18 HOT](https://www.postgresql.org/docs/18/storage-hot.html).
