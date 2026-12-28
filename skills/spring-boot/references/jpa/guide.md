# JPA investigation

Identify the entity manager factory, transaction manager, physical datasource, dialect,
provider version, production DDL and migration owner. Trace one repository call through
the consuming operation. Verify multi-unit selection explicitly. Never introduce JPA
to replace adequate JDBC or use it as reactive persistence.

## Mandatory routes

- Entity fields, associations, identifiers, reference proxies or new mappings require
  [mapping and identifiers](mapping-and-identifiers.md).
- Derived methods, JPQL, native SQL, filtering, fetching, projections, pagination or
  read amplification require [queries and fetching](queries-and-fetching.md).
- Any entity mutation, lock, stale edit, bulk operation, constraint failure or audit change
  requires [writes and concurrency](writes-and-concurrency.md) and
  transactions `references/transactions-and-events/guide.md`.
- Data source selection, provider settings, pool behavior and property reviews require
  [datasource configuration](datasource-configuration.md).

## Evidence before completion

Capture only the relevant SQL, sanitized bind types, result identities, transaction scope
and affected rows. Separate absence, forbidden access, conflicts and storage faults.
A repository annotation cannot certify deployed DDL. Never return an unbounded collection
for a growing public query or expose managed state after its persistence context closes.

Use migrations against the actual disposable engine for vendor behavior. Verify the clean
schema and supported upgrade path. A local H2 result applies only to its exercised behavior.
For engine-specific questions report the emitted SQL, relevant schema, sanitized bind
types and measured failure. Do not prescribe query plans or session tuning.
