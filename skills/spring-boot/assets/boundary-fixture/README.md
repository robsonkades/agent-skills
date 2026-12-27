# Clean boundary and composition fixture

Trace a purchase with a positive USD-cent total and a trusted actor submitting for
their own customer account. Require both the order and its local receipt to commit.
A preexisting receipt can force the second write to fail after the order insert.
NEVER derive the actor's entitlement or owner from the submitted command.

## What to inspect

| File                                                                 | Decision illustrated                                                                          |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `domain/Purchase.java`                                               | Invariant validated by plain construction regardless of entry                                 |
| `application/PlaceOrder.java`                                        | Entitlement, trusted owner, orchestration, inner result and ledger contract                   |
| `outer/JdbcLedger.java`                                              | JDBC implementation of an inner contract, parameterized values, technical failure translation |
| `outer/TransactionalOrders.java` and `outer/OrderConfiguration.java` | Boot-managed entry wraps both writes; raw use case is not a separately injectable bean        |
| `outer/ReceiptViews.java`                                            | Two stateless representation mappings without a callback output port                          |
| `PolicyTest`, `WiringTest`, `BoundaryTest`                           | Pure rules, actual H2 commit/rollback and sensitive bytecode guards                           |

Production paths above are relative to `src/main/java/example/clean/`; test paths are
under `src/test/java/example/clean/`.

## Check composition in the isolated copy

Before DDL confirm `WiringTest` uses its test-owned Hikari pool and a unique in-memory
H2 URL despite the conflicting `spring.datasource.hikari.jdbc-url`. Check the actual
connection. JUnit compiles temporary negative cases for the bytecode guard.

- `PolicyTest` (3) must reject invalid totals and identity, prevent writes on denial
  and map one authorized result into two representations.
- `WiringTest` (5) must commit both writes, reject an unauthorized actor, roll back on
  receipt failure and expose partial state in the deliberately unwrapped control.
  The final case rolls back a caller transaction **after** a successful inner return.
  Inspect durable state only after the outer owner completes.
- `BoundaryTest` (4) must select real production classes, pass the intended rule, reject
  compiled framework and outer signature violations and fail on an empty selection.

These checks cover H2, trusted identity and static dependencies. Verify real access,
the target engine and reflective wiring separately.
