# Focused Spring Boot tests

Use this executable example to adapt one test to an existing application:

- `MvcSliceTest` keeps the real controller advice and security chain and uses
  `@MockitoBean` for the excluded service. Invalid or denied requests must not call it;
  successful creation returns `201` and the resource's `Location`.
- `TicketRepositoryTest` flushes and clears before reload, exposes a database constraint,
  and checks after the test transaction that rollback removed its row.
- `TicketServiceCommitTest` imports the real service into a JPA slice and disables the
  outer test transaction. It checks committed data and distinguishes an oversized
  note from a duplicate ID. `@AfterEach` removes that test's row independently.
- [TicketCreationTest](src/test/java/example/harness/TicketCreationTest.java) exercises
  the real chain, controller, advice, service and H2 repository through MockMvc.
  It posts a ticket, retries the ID with a different note, expects `409`, then
  follows the original `Location` under a context path and reads the first note.
  Neither a mocked service nor a repository test alone can establish this behavior.

`Ticket`, its Spring Data repository and concrete service are only the application
context needed to make those choices executable. No interface/fake hierarchy, custom
connection helper or event observer is needed. The service test's single write does
not prove service-level atomicity: a repository transaction alone could also commit
it. Add an actual use-case failure path when that stronger contract matters.

## Why the second POST fails

This example reserves one ticket per caller-supplied ID. The ID fits one URI
segment of 1–255 unreserved ASCII characters, excluding `.` and `..`. MVC rejects
other inputs before writing. Keep the target application's own identifier contract.

[Spring Data JPA](https://docs.spring.io/spring-data/jpa/reference/4.1/jpa/entity-persistence.html)
uses the nullable `@Version` to recognize a new `Ticket` with an assigned ID.
Relying on the non-null ID alone could select `merge` and overwrite a ticket.
Here `saveAndFlush` exposes the immediate H2 constraint inside the service.
Only one row is written and the primary key is its only unique key, so
[Hibernate's H2 UNIQUE classification](https://github.com/hibernate/hibernate-orm/blob/7.4.5/hibernate-core/src/main/java/org/hibernate/dialect/H2Dialect.java#L805-L808)
identifies this conflict. Other failures propagate. Flush does not commit.
When other writes or unique keys are possible, [identify the violated constraint
at the effective transaction boundary](../../references/jpa/queries-and-transactions.md#translate-the-failure-at-the-boundary-that-can-observe-it).
The sequential duplicate test does not exercise a concurrent race.

## Run in isolation

Baseline: **Java 25, Spring Boot 4.1.1, Maven 3.9.x**, Boot-managed dependencies and no
preview flags. The isolated H2 database tests do not validate another engine's behavior.
The security tests use MockMvc identities and test CSRF tokens, not real credentials or
an identity provider. This is an executable teaching example, not a deployable service.
The controller uses concrete `ResponseEntity` types; static JSON request fixtures use
text blocks. Keep any fuller HTTP/domain conventions in the target application.

Copy the directory without `target/` into a temporary workspace. Use a clean process
without inherited Spring configuration or application credentials. The database tests
explicitly replace the datasource with an embedded database because this fixture
requires H2. Avoid copying that setting into tests that require an external engine.
Set `JAVA_HOME` to Java 25 and run

```text
mvn --batch-mode verify
```

Expect **nine tests with zero failures, errors or skips**. Check fresh reports in
`target/surefire-reports/` for four MVC slice tests, two repository tests, two service
tests and one full-context MockMvc test.
The repository tests round-trip 40 ASCII characters and expect H2's SQLState `22001`
at flush for 41. A different persistence error must fail the check. Surefire fails if
no tests are discovered. No optional container profile or Failsafe suite is present.
JUnit parallel methods are not enabled. The MVC slice shares
a mock that Framework resets per method.

Do not point the example at a real database, copy its build policy into a project, or
commit `target/` and logs. Container lifetime, live-server cleanup and listener-phase
diagnosis are explained in the skill's conditional references; this executable does
not claim to test them. Prefer the project's existing application tests when evaluating
those boundaries.
