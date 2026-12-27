# Map the actual schema

## For entity creation or a mapping review

Inventory every persistent attribute in scope, including optional, embedded, inherited,
generated, relationship and version fields. Compare Java semantics, ORM mapping and
deployed schema. For a narrow change include the columns, constraints and writers it affects.

- Record Java and SQL type, precision, scale, length unit, nullability, defaults, encoding,
  collation, normalization and migration ownership. Check the value after binding and reload.
- Distinguish validation, provider optionality and actual database constraints. Test absent,
  null, boundary and invalid values, including supplementary Unicode. Check optional uniqueness
  against actual dialect behavior and the business rule for multiple null values.
- Name the owning FK side, update both sides where consumers observe them and verify after
  flush and clear. Restrict orphan removal and cascades to true aggregate ownership. Check
  reassignment and independent child lifetime. NEVER cascade removal into shared records.
- For time values distinguish instant, wall time and retained offset. Compare precision and
  round trips under two JVM zones. A UTC binding property cannot repair historical data.

## Only for an engine-specific mapping

On SQL Server, `TINYINT` reaches 255. Java `Byte` cannot. Verify the resolved Hibernate
dialect binder before choosing `Short` with `@JdbcTypeCode(SqlTypes.TINYINT)`. Test
0, 127, 128, 255 and rejection of -1 and 256. A PostgreSQL SMALLINT needs a separate
range constraint for that domain. Verify NVARCHAR, `@Nationalized` and the actual bind
API before changing Unicode driver flags. Compare non-ASCII round trips and indexed plans.

## Only for equality, references or identifier generation

- Preserve reference identity unless detached comparisons or collection membership require
  more. Test distinct transient instances, equal persisted identities, stable hash membership
  across assignment, detached proxies, inheritance and lazy initialization. Avoid mutable
  fields and associations in equality. Do not assume proxy and entity runtime classes match.
- Use a reference proxy for a known FK only when existence, tenant, status and access need
  no further checks. Capture when missing rows fail. Never treat a proxy as authorization.
- For assigned IDs, check Spring Data newness detection. A nullable version can distinguish
  a new entity. `merge` can overwrite an existing row and returns the managed instance.
  For create-only behavior use insert semantics, enforce uniqueness and repeat the ID with
  a different payload to prove the original survives.
- For sequences compare schema, initial state, increment, allocation, optimizer and external
  writers. With pooled-lo the returned value starts the block. Coordinate physical increments
  with allocation. Never reset to `max(id)+1` while ranges are reserved. Interleave two
  factories across a block boundary, rollback and restart. Assert uniqueness, allow gaps.
  For identity generation measure actual insert batching before promising throughput.

See [Spring Data newness](https://docs.spring.io/spring-data/jpa/reference/jpa/entity-persistence.html)
and [Hibernate pooled-lo](https://docs.hibernate.org/orm/7.4/javadocs/org/hibernate/id/enhanced/PooledLoOptimizer.html).
