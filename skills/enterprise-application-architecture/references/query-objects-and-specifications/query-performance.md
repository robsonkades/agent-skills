# Query Performance and Result Shape

## Result shape and loading behavior

For a list screen of 25 orders, lazy entity traversal can cause N+1 selects; fetch joins
may reduce round trips but multiply rows. A flat scalar DTO can avoid managed-entity
hydration, while interface/nested/open projections can have different query and loading
behavior. Measure the selected projection rather than equating "projection" with one query.

```java
// Partial JPQL scalar DTO projection; Page may also execute a count query.
public record OrderSummary(Long id, OrderStatus status, Instant placedAt,
                           BigDecimal total, String currency, String customerName) { }

@Query("""
    select new com.acme.orders.OrderSummary(o.id, o.status, o.placedAt,
                                            o.total.amount, o.total.currency, c.name)
      from Order o join o.customer c
     where o.status = :status
    """)
Page<OrderSummary> summaries(@Param("status") OrderStatus status, Pageable page);
```

Here `o.status` is an `OrderStatus` and `o.total.currency` is a string code. Match the
constructor to the mapped types and verify conversions separately for raw SQL. This snippet omits
application authorization for focus; real data and count queries must apply the trusted
scope described in the composition reference.

A DTO made only of scalar/immutable values cannot lazy-load an entity during serialization.
Nested projections or DTOs containing entity references do not provide that guarantee.
Avoiding entity hydration can reduce context overhead; it does not establish total query cost.

**When entities are still right:** the write path, where the aggregate's behaviour and its
invariants are needed. Entities can also be appropriate for bounded read use cases that need
their behavior; projection versus entity is a workload and lifecycle decision ([Repository](../repository-pattern/guide.md)).

## Counting and existence

```java
// Avoid loading every entity when the count is the only required result.
long overdue = orders.findByStatus(OVERDUE).size();

// Avoid loading matches solely to establish existence.
boolean any = orders.findByCustomerId(id).isEmpty() == false;

// Query those answers directly when the data itself is not needed.
long overdue = orders.countByStatus(OVERDUE);
boolean any = orders.existsByCustomerId(id);
```

If a complete bounded result is already needed for the use case, its size/emptiness may
answer count/existence without another query. A partial page does not reveal the full total.

`Page` generally needs a count, but Spring Data can skip it when the total is inferable.
`Slice` commonly requests `size + 1` to detect continuation without total counting. Verify
the executor and result shape; content/count must preserve identical filters and scope.
Even matching predicates may see different database states without a suitable snapshot.

## Pagination at depth

Deep OFFSET often requires producing and skipping many qualifying rows; first-page work
is not free either. Actual work depends on the plan, filters, indexes and visibility.

```sql
-- Deep offset can require substantial skipped work; inspect the actual plan.
SELECT ... FROM customer_order ORDER BY placed_at DESC, id DESC OFFSET 500000 ROWS FETCH NEXT 25 ROWS ONLY;

-- PostgreSQL-style row comparison; efficient seek depends on the full plan/filter/index.
SELECT ... FROM customer_order
 WHERE (placed_at, id) < (:lastPlacedAt, :lastId)
 ORDER BY placed_at DESC, id DESC
 FETCH NEXT 25 ROWS ONLY;
```

Keyset pagination requires a stable, unique sort key — hence the `id` tiebreaker — and it
gives up direct arbitrary-page jumps. This example assumes non-null keys and matching
comparison/order directions. Mutable sort keys or concurrent inserts can still change the
traversal. Define snapshot or live-view semantics.
Do not promise constant cost from one index declaration; verify rows examined and plans.
Choose from required navigation, consistency and actual depth.

A client-held cursor identifies a position. Bind it to the search, ordering and relevant
caller scope using trusted server state or verified token integrity. Check authorization
on every request, including counts and subsequent fetches. A valid signature cannot establish
that the caller still has access. If permissions change, restart the traversal or continue
within current permissions according to the consistency contract. See
[AIP-158 on page tokens](https://google.aip.dev/158#opacity) and
[OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request).

## What composition does to plans

A composition mechanism may produce different SQL for selected filters or reuse one
parameterized shape. Inspect emitted SQL, parameter types and driver/server preparation:

- **Plan reuse and cache pressure.** Distinct prepared statement shapes can consume cache
  space or planning work, depending on the stack; different values do not necessarily create
  new statements/plans. Preserve useful selective shapes rather than merging everything blindly.
- **Parameter-sensitive cost.** Reuse of a plan suited to some values can hurt others, but
  generic/custom plan selection and replanning are database/configuration dependent. A query
  fast for one customer and slow for another is a clue, not a diagnosis; inspect selectivity,
  actual work and representative plans.
- **Index usefulness varies by query.** An index on `(status, placed_at)` does not directly
  provide a selective lookup on unrelated customer/total columns. It may still participate
  through ordering or a broader scan; index-only/covering access additionally requires the
  needed data and engine visibility conditions. Inspect the full plan and workload rather
  than infer either usefulness or impossibility from the filter names alone.

A frequent costly combination may justify a dedicated statement or index when evidence
shows a benefit. The composer may already emit the desired SQL shape; naming it separately
does not itself change the plan or reduce execution work.

## Fetching and the aggregate

A report that lazily traverses several relationships may execute hundreds of statements.
A projection, batching or a suitable fetch plan can change that count; there is no universal
"500 aggregates = 2,000 queries" law. Compare returned bytes, row multiplication, hydration,
latency and correctness rather than forcing every read around the domain model
(`java-performance` (Architecture costs)).

## Streaming large results

For a read-only export, prefer scalar projection streaming or bounded keyset chunks where
they fit the database/driver. A Java `Stream` return type or positive fetch size alone does
not prove server-side streaming or bounded driver buffering. Check transaction/autocommit,
cursor/fetch behavior, buffering and cancellation on the actual stack.

Close the stream with try-with-resources and complete consumption inside the intended
transaction/session. Entity streams can retain managed instances; bounded processing or
careful context clearing may be needed. Do not flush pending changes in a transaction marked
read-only and assume they persist: provider flush-mode/read-only optimizations can prevent
dirty tracking, and database read-only transactions can reject writes.

For archiving that writes, design explicit write transactions or bounded chunks instead.
Do not mutate the cursor's filtering/sort columns without a traversal plan; define retries,
progress checkpoints and external-effect idempotency. Test failure cleanup and connection
release, not just the happy-path row count.

## The query budget test

For the affected query contract, use integration cases with controlled fixtures, cleared context/cache policy and a scoped
statement counter; background queries must not pollute it. These are recipes, not executed
tests. A narrow review can reuse adequate existing evidence:

- Seed one order with two matching child rows and another with separately matching children.
  Assert the requested same-child versus any-child semantics, unique root results and total
  count. Two to-one joins need not change counts, so inspect emitted SQL as well.
- For "urgent OR has a red line", seed an urgent order with no lines and a non-urgent order
  with a red line; both must survive. Change only OR to AND and neither should match.
  For "has no red lines", seed empty, red-plus-blue and blue-only line collections;
  expect the empty and blue-only orders, never the mixed collection.
- Test absent filters, empty sort, both directions, equal sort values, both date boundaries
  (including a zone transition), mixed currencies and empty authorization scope. With identical
  amounts in two currencies, verify both codes survive projection and a currency-specific
  minimum admits only the matching currency.
- For text filters, test literal `%`, `_`, the configured escape character and an apostrophe,
  plus nonmatching near-matches. Change only literal versus pattern mode and assert the
  intended difference; include empty input and any promised case/accent semantics. Keep
  mandatory scope in both modes and test the actual framework path for double escaping.
- Seed another tenant and an unauthorized customer that match a user OR clause. Assert no
  data, count, existence or export path leaks them; user NOT must not negate mandatory scope.
- With matching rows present, set the trusted allowed-customer scope to empty and compose it
  through the actual framework path, including empty `anyOf` and negated absent specifications
  if the builder uses them. Assert empty content/export, zero count and false existence even
  when a user OR branch matches every row. Separately, omit optional user filters while retaining
  a nonempty trusted scope; authorized matches must remain. Check both current and proposed
  framework releases when these composition semantics are part of an upgrade.
- For paging, assert deterministic order and page traversal on a fixed fixture. Distinguish
  a List content-query budget from Page content-plus-count and Slice continuation behavior.
  Replay a cursor under another tenant and after revoking access to a later row. Verify
  no unauthorized data or counts appear. Check an unchanged authorized traversal too.
- For streaming/chunks, abort during processing and verify resources are released and restart
  behavior meets the operation's contract.

Keep query-count expectations tied to the chosen API, cache state and provider. Counts alone
do not expose an incorrect predicate or guarantee an efficient query plan.

Sources: [Spring Data projections](https://docs.spring.io/spring-data/jpa/reference/repositories/projections.html),
[Spring Data query methods](https://docs.spring.io/spring-data/commons/reference/repositories/query-methods-details.html)
and [PostgreSQL 17 LIMIT/OFFSET](https://www.postgresql.org/docs/17/queries-limit.html).
For plan/scan claims, see [PostgreSQL 17 prepared statements](https://www.postgresql.org/docs/17/sql-prepare.html),
[multicolumn indexes](https://www.postgresql.org/docs/17/indexes-multicolumn.html) and
[index-only scans](https://www.postgresql.org/docs/17/indexes-index-only-scans.html); other engines differ.
