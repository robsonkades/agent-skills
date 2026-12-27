# Fetch exactly the authorized result

Trace predicates, tenant scope, cardinality, sort, page bounds, count semantics and
serialization. Bind values and allowlist dynamic sort fields. Never let an optional
predicate remove an authorization constraint.

## Select the plan by result shape

- A scalar/DTO or closed projection can reduce materialization when no managed update
  is needed. Verify columns and joins; an open projection with expressions or nested
  associations need not fetch only the visible fields.
- A fetch join or entity graph can initialize required associations in the current
  unit. An inner join can drop roots with no matching children; use outer semantics
  when those roots belong in the result. An entity graph is a loading request, not a
  guarantee of one SQL statement or permission to paginate a collection safely.
- Association batch fetching reduces select amplification when join multiplication is
  worse. It is distinct from JDBC `fetch_size` and DML `batch_size`; measure the actual
  statement count and memory, including serialization after the service returns.
- Preserve an adequate fetch plan. Do not globally change LAZY to EAGER or enable OSIV
  to conceal a boundary failure. With OSIV disabled, materialize the required DTO/data
  within the appropriate unit; disabling OSIV alone does not remove N+1 queries.

For a page of roots with a **to-one**, a bounded join/projection can be suitable. Change
that requirement to a **to-many collection**, and re-evaluate row multiplication,
distinct roots, database limiting and count. Hibernate **7.4** supports collection-fetch
pagination by rewriting SQL when the database supports limits/offsets in subqueries
(the documented exception is Sybase ASE). Earlier Hibernate 7 and 6 commonly limited
such results in memory. Do not upgrade a target project merely to obtain this feature. Verify the exact query/dialect,
generated SQL, root ordering/count and costs; a direct fetch may now be the simpler
valid choice. [Hibernate 7.4 limits and fetch joins](https://docs.hibernate.org/orm/7.4/whats-new/#limits-and-fetch-joins).

When direct collection fetching is unsuitable, a common alternative pages root IDs first
with stable ordering and a unique tie-breaker, then fetches children for those IDs and
restores root order. Handle empty IDs, SQL parameter limits, roots without children and
changes between the two queries according to the required consistency. Another valid
choice is a summary DTO or bounded association batching. Multiple independent fetched
collections can create a cartesian product even when Hibernate deduplicates root objects.

`Page` may require a count query. Match its predicates and root cardinality to the data
query, especially with native SQL or custom joins. In Spring Data 4.1.1, a short first
page can supply the total from its size without executing even a declared `countQuery`.
Exercise a full page too, include rows outside the filter and verify the SQL actually
issued before testing a race between the two statements.
[JPA paged execution](https://github.com/spring-projects/spring-data-jpa/blob/4.1.1/spring-data-jpa/src/main/java/org/springframework/data/jpa/repository/query/JpaQueryExecution.java#L262-L285),
[count elision](https://github.com/spring-projects/spring-data-commons/blob/4.1.1/src/main/java/org/springframework/data/support/PageableExecutionUtils.java#L48-L70).

`Slice` avoids the total-count contract when
only continuation is needed. Supported scrolling/keyset APIs require a compatible
Spring Data version, stable sort and handling of null/sort-key values. Streaming query
results retain resources: consume/close them within their transaction instead of returning
an open stream to another thread or HTTP serializer.
[Spring Data projections](https://docs.spring.io/spring-data/jpa/reference/repositories/projections.html),
[Hibernate fetching and batching](https://docs.hibernate.org/orm/7.4/userguide/html_single/).

For externally driven lists, cap page size and allowlist sort fields/directions before
building the query. Keep tenant/authorization predicates on every page and count. Apply
the limit in the database: `findAll()` followed by `subList`, `stream().limit` or a
`PageImpl` does not bound the rows loaded. A small page with an enormous offset can still
be expensive; choose a bounded offset policy or supported keyset continuation from the
access pattern. Define cursor/sort consistency under concurrent inserts instead of
promising a fixed snapshot across separate requests.

Decide whether a page's items and total must reflect the same snapshot. In PostgreSQL
18 READ COMMITTED, two successive SELECTs can observe different committed states even
inside one transaction; `@Transactional(readOnly=true)` does not change that isolation
contract. For navigation that tolerates concurrent change, the existing behavior may be
adequate. For a contractual same-snapshot result, consider one query that supplies both
values or a bounded read transaction using an appropriate isolation level; PostgreSQL
REPEATABLE READ provides a stable snapshot for its successive queries. Check effective
outer transaction settings and the cost of retaining the snapshot, and coordinate a writer
between data/count queries in a real-database test. Neither option freezes later HTTP pages.
[PostgreSQL 18 isolation contracts](https://www.postgresql.org/docs/18/transaction-iso.html),
[Spring Data 4.1.1 transaction contracts](https://github.com/spring-projects/spring-data-jpa/blob/4.1.1/src/main/antora/modules/ROOT/pages/jpa/transactions.adoc).

Verify with roots having zero, one and many children; a page boundary; duplicate sort
values; at least two pages; and a count assertion if totals matter. Statement count alone
can reward an incorrect inner join or a query that loads the entire table. Record row
counts, returned IDs, memory-sensitive size and the actual SQL pagination.

## Verify before accepting an optimization

Compare actual SQL and returned IDs at small and larger cardinalities, including serialization.
Reject reduced statement counts that drop roots, overfetch unbounded rows or change totals.
For a count mismatch, compare partial and full pages and inspect whether the count ran.
For tie-breaking, traverse adjacent pages with duplicate sort keys. Document the consistency
guarantee when concurrent inserts can change page membership.
