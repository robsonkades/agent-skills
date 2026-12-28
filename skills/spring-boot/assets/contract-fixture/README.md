# Hexagonal application and adapter contract fixture

Follow `HttpOrders` and `IntegrationTest.DirectDriver` into the same transaction-decorated
`Orders` bean. Verify the undecorated `CreateOrder` cannot be injected independently.
The caller must own the order and supply a quantity from 1 to 10. Reusing a global
order ID is a conflict even for an identical payload.

## Responsibilities and execution

| File                           | Responsibility                                                 |
| ------------------------------ | -------------------------------------------------------------- |
| `domain/Order.java`            | Valid construction, including the quantity invariant           |
| `application/Orders.java`      | Input port and plain Java actor/command types                  |
| `application/CreateOrder.java` | Authorization and ordering of the two writes                   |
| `application/OrderStore.java`  | Output port with explicit absence and failure categories       |
| `adapter/HttpOrders.java`      | Principal/request mapping and HTTP status/body representations |
| `adapter/JdbcOrders.java`      | SQL mapping and infrastructure exception translation           |
| `FixtureApplication.java`      | Boot composition and the transaction-decorated input port      |

## Observable contracts

The table assumes an entry with no existing transaction. The template's default
`TransactionTemplate` joins an existing caller transaction with `REQUIRED`. When joined,
wait for the outer owner before acknowledging success or mapping completion failures.

| Outcome                                | Core/port behavior                                | HTTP behavior            |
| -------------------------------------- | ------------------------------------------------- | ------------------------ |
| Valid creation                         | Return an immutable `Order`; both writes commit   | 201 with ID and quantity |
| Another customer's identity            | `Orders.Forbidden` before either write            | 403                      |
| Invalid quantity                       | `Order.InvalidOrder` before either write          | 400                      |
| Existing order ID                      | `DuplicateOrder`, preserving the original row     | 409                      |
| Storage operation or transaction fails | `StorageFailure`, retaining the diagnostic cause  | 500 with safe detail     |
| Missing stored ID                      | `Optional.empty()` from the internal storage read | No public read endpoint  |

Check that an audit duplicate stays a storage failure. Only the order's unique key
identifies an order conflict. Translate invalid stored rows to `StorageFailure` with
their cause. Never infer retry safety from that category or from a lost commit response.

## Inspect the isolated run

`IntegrationTest` drops and recreates tables. Its test configuration supplies a
Hikari pool backed by a fixed H2 data source and checks that target before DDL.
The conflicting `spring.datasource.hikari.jdbc-url` points to a second in-memory
name on purpose. It would redirect a [Boot-configured pool](https://github.com/spring-projects/spring-boot/blob/v4.1.1/module/spring-boot-jdbc/src/main/java/org/springframework/boot/jdbc/autoconfigure/DataSourceConfiguration.java#L98-L123).
Keep both targets disposable.

- `UseCaseTest` (5) runs direct policy checks and a fake. Run the same
  [insert/find contract](src/test/java/example/hexagonal/application/OrderStoreContract.java)
  against JDBC. Assert absence, full round trip, both duplicate shapes and original value.
- `IntegrationTest` (11) must exclude direct injection of the raw use case and cover both drivers, missing principal, invalid stored data,
  audit failure, rollback and a caller rolling back after the inner result. Observe
  final rows outside any test-managed transaction.
- `ArchitectureTest` (3) must select expected production classes and reject forbidden
  Spring and JDBC dependencies. Broad `java..` allowances can leak `java.sql` into core.

In a disposable copy, register a separate `CreateOrder` bean and mark the wrapped port
primary. Require `onlyDecoratedOrdersCanBeInjected` to fail. Restore the original.
For another sensitivity check, bypass the transaction wrapper and expect
the rollback test to expose the first write. Change to `REQUIRES_NEW` and expect the
caller rollback check to fail. Restore between trials and use `mvn -B clean test`.

MockMvc supplies the principal directly. Validate real credential handling, access
filters, concurrency and the production database in the target system.
