# Inventory persistence example

Use this example when implementing a managed update or an edit conditioned on the
version a client previously read. Start with
[InventoryService](src/main/java/example/persistence/InventoryService.java): it injects a
concrete Spring Data repository, loads the current entity and changes it inside
`@Transactional`. Boot supplies the datasource, entity-manager factory and transaction
manager. There is no separate persistence framework to copy.

The two operations deliberately have different contracts:

```java
service.reserve("A", 3);                       // command against current stock
service.changeNote("A", clientVersion, null); // conditional edit; null clears the note
```

`reserve` updates available stock and adds an owned movement in the same transaction.
`changeNote` checks the client's earlier version before changing the current managed
entity; Hibernate's `@Version` checks the version when an update is written. A same-value
edit may emit no UPDATE: this example accepts its initial comparison and does not request
an additional optimistic read check. If that stronger validation is required, use the
[lock-mode decision](../../references/jpa/writes-and-concurrency.md).
Neither operation reconstructs a detached entity or overwrites omitted description/stock fields.

[InventoryException](src/main/java/example/persistence/InventoryException.java) gives
the expected business failures a common code contract. Its specific
[missing inventory](src/main/java/example/persistence/InventoryNotFoundException.java)
and [stale client version](src/main/java/example/persistence/InventoryVersionConflictException.java)
failures retain the SKU and, for conflicts, expected/current versions. Their diagnostic
messages are not an HTTP response contract. The latter is distinct from Hibernate's
optimistic exception when two database transactions update the row after the initial check;
both paths remain protected. The base has no cause constructor because these failures
originate here; an adapter translating infrastructure failures must preserve their cause.

The repository's `findWithMovementsBySku` uses a derived predicate and `@EntityGraph`
when the caller needs the movements as well. Ordinary `findById` keeps its usual fetch
plan. This example makes no promise about a universal query count or collection paging.

## Run in isolation

The test pins Boot's datasource type
to H2's unpooled `JdbcDataSource` and selects an in-memory URL before `create-drop`.
This keeps inherited Hikari settings from redirecting schema creation. No HTTP server
or container is needed. Do not copy `create-drop` into production configuration.

To check isolation, supply a Hikari URL for a missing in-memory database. The suite
must still run against `jdbc:h2:mem:inventory-service`. If the pool starts using the
override, `IFEXISTS=TRUE` will prevent it from creating that database.

```text
mvn -B -ntp "-Dspring.datasource.hikari.jdbc-url=jdbc:h2:mem:wrong-target;IFEXISTS=TRUE" test
```

## What the tests establish

[InventoryServiceTest](src/test/java/example/persistence/InventoryServiceTest.java) exercises
the actual service proxy and repository. Tests have no surrounding test-managed transaction:
after a service call returns, repository queries read committed state in a new context.
The rollback test uses Boot's `TransactionTemplate`. After flushing, `JdbcTemplate`
reads both uncommitted changes on the transaction's connection. The test then checks
that the exact injected failure escaped and that neither change survived rollback.
An earlier service exception or an operation that wrote nothing must fail the test.

The only manual entity managers create **two overlapping persistence contexts** for the
optimistic-conflict case. They share Boot's factory, close deterministically and roll back
active transactions even when an assertion fails. This controls the stale-read interleaving;
it is not a template for routine service code or a parallel load test.

Nine tests cover:

- A reservation commits stock and its movement while preserving description.
- A failure after flush rolls back both changes, checked after transaction completion.
- A duplicate primary key fails at transaction completion after both `save` calls return;
  the companion insert rolls back and the original row survives.
- A stale client version is rejected even though the service loads fresh state.
- A current version permits an edit and then explicit clearing with a refreshed version.
- A missing version cannot bypass the conditional edit.
- Missing inventory identifies the requested SKU for both operations and changes no rows.
- Two transactions reading the same version cannot both commit their reservation; only
  the winner's stock and movement remain after the loser's rollback.
- An optional note round-trips null and its length limit; an oversized edit preserves
  the previously committed note and version.

Read the Surefire results, not only the process exit. These checks cover this H2/provider
setup. They do not establish SQL Server/PostgreSQL binding, pessimistic lock timeouts,
pagination plans, custom equality, auditing or load behavior. Conditional guidance for
those tasks stays in the skill's references and must be verified in the consuming project.
The note edit does not implement HTTP `If-Match`, authorization or conflict UI policy.

## Mapping decisions worth carrying into a project

Field access applies. Conventional names/types stay implicit; annotations express material
constraints. Column metadata does not prove a deployed constraint or validate every input.

| Attribute             | Contract and owner                                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inventory.sku         | Assigned String ID, up to 40 UTF-16 code units in this example; fixed after creation. The nullable version lets Spring Data identify a new assigned-ID entity. |
| Inventory.version     | Provider-owned nullable Long before insertion; non-null in stored rows. Never assigned from a request.                                                         |
| Inventory.description | Required String, at most 200 UTF-16 units; note/reservation commands preserve it.                                                                              |
| Inventory.available   | Nonnegative int controlled by the reservation rule. A Java primitive cannot represent SQL NULL; the annotation does not create a business CHECK by itself.     |
| Inventory.note        | Optional String, at most 500 UTF-16 units; null, empty and omitted commands have distinct meanings.                                                            |
| Inventory.movements   | Inverse one-to-many, cascade and orphan removal only because the children belong to this inventory item.                                                       |
| Movement.id           | Generated Long; defaults are sufficient for the fixture's generated sequence/schema.                                                                           |
| Movement.inventory    | Required LAZY owning association, immutable `inventory_sku` FK; no cascade to the parent.                                                                      |
| Movement.quantity     | Positive int; guarded on creation and excluded from ORM updates.                                                                                               |
