# Prove persistence behavior on the target engine

## Establish the fixture before starting the application

1. Identify the deployed engine, relevant version, driver, dialect, extensions,
   collation, isolation, migrations and application transaction owner. Inspect
   test overrides and database replacement. **BAN** H2 compatibility mode as proof
   for PostgreSQL, MySQL or SQL Server. Use H2 for H2 deployments.
2. Use Testcontainers with the matching engine. Reuse an existing equivalent
   isolated real-engine harness if already provided. **NEVER** run migrations or
   cleanup against an unverified endpoint. Check application, migration and
   administrative connections separately before startup. If isolation is
   unavailable, report the gap and run independent checks.
3. For a supported Boot slice, import a shared test configuration with
   `@Import(PostgresFixture.class)`. The example uses Testcontainers 2.x
   `org.testcontainers.postgresql.PostgreSQLContainer`, Boot's testcontainers
   module, the JDBC driver and a PostgreSQL 16 target. Use the project's approved
   image and imports. Keep one lifecycle owner.

```java
@TestConfiguration(proxyBeanMethods = false)
class PostgresFixture {
    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:16-alpine");
    }
}
```

Spring manages this bean. `@ServiceConnection` supplies connection details. On an
unsupported combination use the existing test property mechanism with the running
container's URL and credentials. Do not combine a Spring-owned bean with a JUnit
stop hook. Without Spring, use the project's class or suite fixture and close it
after the last consumer. Never enable cross-run reusable containers to fix CI speed.

4. Confirm the selected datasource actually uses the expected engine, database
   and schema before assertions. Check JDBC metadata and migration state. If a
   slice replaces it, disable replacement for that test with the project's
   supported `@AutoConfigureTestDatabase(replace = Replace.NONE)` or equivalent.
5. Isolate state per worker and case with a distinct schema, database or owned keys.
   Reuse startup only. Guarantee cleanup after failure. Avoid global truncation
   while parallel tests can still read or write.

## Choose an observation that survives the ORM

| Claim                                      | Required action and observation                                                                                                                                                                                 |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Predicate, join, order or pagination       | Seed included and excluded rows, boundary values and ties. Require a unique tie-breaker for stable paging. Assert exact IDs, multiplicity and page boundaries.                                                  |
| ORM mapping or constraint                  | Flush to force deferred SQL, clear the persistence context, reload independently and assert mapped values or the specific constraint failure.                                                                   |
| Atomic rollback                            | Commit a baseline. Invoke the real application transaction outside any test-managed wrapper. Fail after the first write reaches the database. Observe both writes from a fresh transaction.                     |
| Deferred constraint or after-commit effect | Actually commit. Observe success or failure outside that transaction. Clean committed rows explicitly.                                                                                                          |
| Locking or isolation                       | Coordinate two connections in distinct transactions. Prove acquisition before allowing contention. Bound lock waits and task joins. Assert the losing outcome and final durable state. Release both on failure. |
| Migration                                  | Apply real history from empty and upgrade a seeded prior schema. Check backfill, constraints and preserved data. Exercise overlapping versions only where required.                                             |

**NEVER** infer persistence from a mocked repository, an ORM cache hit or a final
rollback performed by the test runner. A live HTTP server's writes can commit on
another thread. Commit fixtures it must read and clean up outside the test rollback.

See [Boot container lifecycles](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html)
and [Spring test transactions](https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/tx.html).
