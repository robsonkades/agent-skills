# Isolate before startup

## Mandatory before starting a schema-changing context

Before starting a context that can run migrations or DDL, isolate its configuration
and credentials. When replacement is disabled and Boot configures Hikari from
[pool properties](https://github.com/spring-projects/spring-boot/blob/v4.1.1/module/spring-boot-jdbc/src/main/java/org/springframework/boot/jdbc/autoconfigure/DataSourceConfiguration.java#L111-L121),
an inherited `spring.datasource.hikari.jdbc-url` can redirect the pool
even if `spring.datasource.url` names a test database. Check both and remove unrelated
overrides in the test process. If the destination is uncertain, resolve it before
startup. A check inside the test method can come too late to prevent schema changes.

Check every configured datasource, service connection, routing target, migration-specific
URL and credential, schema initializer and tenant. Verify host, engine and database ownership
without exposing secrets. Reject shared or unresolved destinations before any context launch.
Use an isolated, disposable engine and confirm the connected product and catalog afterward.
Do not enable embedded replacement when the production dialect is the claim.

## If a test passes alone but fails in a suite

For a test that passes alone but fails after another class, collect the first failure,
test execution order/forks, context cache DEBUG logs and the service start/stop trace.
Distinguish a different cached configuration, dirty shared state, and a stopped service
behind a still-live client before proposing a fix.

Spring caches by merged configuration, including configuration classes, profiles,
properties and context customizers (including relevant overrides and dynamic property
methods). Test-class names alone do not imply different contexts. A supplier returning
a changing endpoint is not a reliable cache invalidation mechanism: a client can retain
the old endpoint even when a property lookup returns a new value. Separate incompatible
configurations deliberately, or keep the endpoint valid for the cached context.

| Situation                                                                  | Decision                                                                                                                      | Observable check                                                                                       |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Same configuration, fresh test class                                       | Reuse the cached context if its dependencies and state permit it.                                                             | Same context/resource identity; service still responds.                                                |
| Different property/override/profile required                               | Preserve the meaningful key difference. Do not unify it merely to reduce startup count.                                       | Both configurations produce their intended different behavior.                                         |
| Mutable fake, listener collector or database state leaks                   | Reset the owned state or namespace it by test; decide parallel execution isolation explicitly.                                | Reordered cases still pass and each cleanup removes only its own state.                                |
| Test permanently mutates context structure                                 | Targeted `@DirtiesContext` can be justified.                                                                                  | Old resource closes and a new usable context is created.                                               |
| JUnit-owned container stops after a class while its context remains cached | Prefer context-owned container beans for that shared lifetime, or scope the context to the shorter lifetime when intentional. | Reuse across class boundaries still reaches the service; shutdown closes clients before the container. |

Cache is process-local. Forking a fresh JVM per class defeats cross-class reuse; cache
eviction and dirtiness can also close it. Inspect these facts before attributing suite
time to a particular annotation. Do not introduce a suite-wide `@DirtiesContext` rule
or enable parallel execution as an unmeasured speed fix.

Before proposing faster reuse, run representative classes in one fork with
`org.springframework.test.context.cache` at DEBUG. Record loads, hits, misses
and elapsed time. Hold profiles, bean names and qualifiers constant where equivalent.
A changed stub answer alone needs no fresh context. Repeat in both test orders and
the affected suite. Never race resets or share a mutable fixture across concurrent cases.

## If using a shared container

For supported Boot/Testcontainers versions, an imported `@TestConfiguration` can
declare a typed container `@Bean` with `@ServiceConnection`. Boot then manages its
lifecycle with the context and supplies recognized connection details. Those details
take precedence over connection properties: assert the **actual connection's** product
and endpoint rather than trusting a YAML URL. A generic image may need a supported
connection name; consult the available factory instead of inventing one. For a JPA
slice intended to use the container, make the database replacement choice explicit.

For example, if two real application test classes reuse a context, import this shared
test configuration into both. This partial configuration targets Boot 4.1.1 and its
managed Testcontainers 2 API; it needs the test-scoped `spring-boot-testcontainers`,
`testcontainers-postgresql` and PostgreSQL JDBC dependencies. It starts a disposable
container when the importing test context starts and stops it when that context closes:

```java
@TestConfiguration(proxyBeanMethods = false)
class PostgresTestConfiguration {
    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:17.6-alpine");
    }
}
```

Here `PostgreSQLContainer` is `org.testcontainers.postgresql.PostgreSQLContainer`.
Use `@Import(PostgresTestConfiguration.class)` on the actual `@DataJpaTest` or
`@SpringBootTest`. For the slice, `@AutoConfigureTestDatabase(replace = NONE)` can make
the intended external database explicit; inspect the target's replacement defaults.
Keep schema setup appropriate to the actual project. The image is illustrative and
must match the project's required engine/version; it does not certify that version.

If connection details are unsupported, bind the running container's actual endpoint
with the project's test property mechanism. Never add a second lifecycle owner or
a JUnit stop hook to a context-owned bean. Verify migrations and schema via JDBC.
Use the approved image for the actual target, including a 16 image for PostgreSQL 16.

The decisive constraint is the consumer lifetime. An existing JUnit `@Container` is
adequate when its lifetime already covers every consuming context. Do not convert it
merely to use another annotation. Conversely, a cached datasource cannot safely depend
on a container that stops at the previous class boundary. Boot's bean-owned lifecycle
solves that mismatch without manual starts, dynamic port propagation or a custom
`TestContextManager` test framework.

Verify with the affected **application tests** run together: a meaningful database
operation must still succeed in the later class. Read context-cache and container
lifecycle logs, and inspect actual connection metadata when wrong-database selection
is suspected. There is no need to ship a separate test of Spring's cache identity or
eviction implementation. If Docker is unavailable, report real-service execution as
unavailable; compilation and H2 tests do not establish PostgreSQL wiring or lifecycle.

Check the [Boot Testcontainers lifecycle](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html)
for the resolved release. Compare both test orders in the same fork and verify endpoints,
context reuse and state cleanup independently.
