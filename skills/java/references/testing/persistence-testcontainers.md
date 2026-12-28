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
3. Match the container API and driver to the supported engine. For Testcontainers
   2.x with PostgreSQL 16, use `org.testcontainers.postgresql.PostgreSQLContainer`
   with an approved 16 image. Start one class or suite fixture, publish the running
   endpoint and credentials to the test process and close after its last consumer.
   NEVER enable cross-run reuse as a CI speed fix or install two shutdown owners.
4. Check JDBC metadata, actual engine, catalog, schema and migration history before
   relying on assertions. Reject silent substitution of an embedded engine.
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
