# Verify datasource and provider settings

## Trace the effective configuration

Record the BOM and resolved dependencies, active profiles/property sources, actual
DataSource class, persistence unit, transaction manager, database/driver metadata and
sanitized connection properties. Check custom beans and auto-configuration conditions
before assuming `spring.datasource.*` still controls a datasource. Driver configuration
under Hikari and Hibernate's own connection-provider configuration are different paths.
Do not add a second pool through Hibernate when Boot already supplies the datasource.

For multiple units, verify `@EnableJpaRepositories` package scope, entity-manager-factory
reference and transaction-manager reference, plus each manager's datasource. Local
transactions on two managers do not become atomic by sharing a method annotation.
Retain an adequate single-datasource auto-configuration; explicit factories need a reason.
[Boot SQL integration](https://docs.spring.io/spring-boot/reference/data/sql.html).

## Pool decisions

Measure acquisition wait, active/idle/pending connections, timeouts and **connection hold
time**, plus database CPU, I/O and locks for the same interval. A long checkout can include
remote waits and application work, not just SQL. Attribute the bottleneck before raising
`maximum-pool-size`. Model total potential connections across peak replicas, rolling
deployments, multiple pools, jobs, administrators and other clients. Virtual threads
increase possible waiting callers, not the database budget; bound admission when required.

| Hikari property       | Contract and decision                                                                                                              | Verification                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `maximum-pool-size`   | Concurrent physical connections, including idle ones; choose within measured database capacity                                     | Compare throughput, acquisition/hold tails and errors at representative offered load; a larger pool can increase contention |
| `minimum-idle`        | Lower values save idle resources but require connection creation after a quiet period; default behavior supports a fixed-size pool | Include cold/idle-to-burst traffic, readiness and creation latency; zero is not universally better                          |
| `connection-timeout`  | Milliseconds waiting for a pool connection; 250 ms is the documented minimum, not a recommended optimum or query timeout           | Fit the request/job deadline and test pool saturation, connection creation and database slowdown                            |
| `idle-timeout`        | Milliseconds governing eligible idle retirement; matters when minimum idle is below maximum                                        | Observe retire/recreate behavior and cost after idle, not a transaction deadline                                            |
| `max-lifetime`        | Milliseconds of connection age; active connections are retired only after return                                                   | Align with infrastructure limits; it does not terminate a stuck query or impose a security lifetime                         |
| `keepalive-time`      | Idle-connection liveness checks; must fit lifecycle/network constraints                                                            | Verify infrastructure idle policy and churn; it cannot make an active blocked statement responsive                          |
| `auto-commit`         | Default state of borrowed connections                                                                                              | Test actual borrowed state and commit/rollback for ORM and direct JDBC consumers before changing it                         |
| `connection-init-sql` | Runs when a physical connection is created, not on every checkout                                                                  | Verify session initialization and subsequent state changes; prefer a demonstrated requirement over a copied SET statement   |

Driver login/socket timeout, pool acquisition timeout, transaction timeout, query timeout
and lock timeout bound different phases. Construct a deadline budget and test cancellation
and resource return; a small pool timeout does not bound a query already executing.
REQUIRES_NEW can require another connection while an outer one remains checked out.
Reduce unnecessary nesting/hold time and assess the database budget before increasing
capacity. [Hikari configuration](https://github.com/brettwooldridge/HikariCP#configuration-knobs-baby),
[sizing and pool-locking](https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing).

## JPA/Hibernate settings

| Setting                                              | Required reasoning                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spring.jpa.open-in-view`                            | Choose persistence-context lifecycle intentionally. For an API with OSIV disabled, load required data inside the use case. Test rendering outside it; OSIV off is not an N+1 fix.                                                                                                                               |
| `ddl-auto`, SQL initialization and migrations        | Identify the one schema owner and startup order. `none` plus SQL init `never` neither migrates nor validates. Use Flyway/Liquibase according to the project; `validate` is a useful partial compatibility check, not complete migration verification. Do not use automatic update as a production rollout plan. |
| `hibernate.dialect`                                  | Keep adequate metadata detection; override for an actual custom/offline requirement and verify database support. A fixed wrong dialect is not portability.                                                                                                                                                      |
| `hibernate.connection.provider_disables_autocommit`  | Set true only when the actual provider guarantees autoCommit=false on acquired connections. It tells Hibernate to skip work; it does not change the provider state. Test rollback and direct JDBC consumers.                                                                                                    |
| `hibernate.jdbc.batch_size`                          | Maximum compatible statements per batch, not fetch size or ID allocation. Verify generator strategy, actual batches and failure behavior before adopting 50.                                                                                                                                                    |
| `hibernate.order_inserts`, `hibernate.order_updates` | May improve grouping or lock acquisition order at sorting cost; compare representative workload and failure paths.                                                                                                                                                                                              |
| Historical `hibernate.jdbc.batch_versioned_data`     | Audit support/effect against the resolved provider version. Do not preserve an inert key just because Boot forwards it, or announce removal from absence in one reference page alone.                                                                                                                           |
| `hibernate.jdbc.fetch_size`                          | Driver fetch hint, not a result limit, page size or N+1 solution. Verify driver cursor/buffering prerequisites and memory/resource lifetime.                                                                                                                                                                    |
| `hibernate.id.optimizer.pooled.preferred`            | Conditional generator policy; reconcile every affected generator and DDL. One mapping's allocation requirement does not justify changing all project sequences.                                                                                                                                                 |
| `hibernate.jdbc.time_zone`                           | Affects defined JDBC temporal paths. Verify actual attribute type/bind/extraction, database precision and two JVM zones; do not claim all Instant values bind as datetime2 in local JVM time.                                                                                                                   |
| `generate_statistics`, SQL logging and formatting    | Enable targeted observation with measured overhead and privacy controls. Statistics aggregate across operations unless isolated; formatted SQL is not proof of batching and missing logs are not proof of no queries.                                                                                           |

Check [JdbcSettings](https://docs.hibernate.org/orm/7.4/javadocs/org/hibernate/cfg/JdbcSettings.html)
and [BatchSettings](https://docs.hibernate.org/orm/7.4/javadocs/org/hibernate/cfg/BatchSettings.html)
for the baseline, then the target version. Prefer logger configuration over duplicate
`show-sql` paths. Use version-appropriate bind categories (for Hibernate 7, inspect
`org.hibernate.orm.jdbc.bind`) only with sanitized fixtures or an approved data policy;
do not log secrets/production payloads just to count queries.

## Only for SQL Server driver or plan questions

Check actual statement and bind types, predicate implication, statistics, compatibility
level and session SET options before blaming a filtered-index scan. ARITHABORT alone
cannot guarantee a seek. Check implicit settings and compare the actual plan.
Reject global Unicode parameter changes without non-ASCII round trips and evidence of
indexed predicate behavior. Check the effective driver properties after resolving duplicate
URL, pool and deployment sources.

[Filtered-index SET requirements](https://learn.microsoft.com/en-us/sql/t-sql/statements/create-index-transact-sql#filtered-indexes),
[JDBC properties](https://learn.microsoft.com/en-us/sql/connect/jdbc/setting-the-connection-properties),
[TLS behavior](https://learn.microsoft.com/en-us/sql/connect/jdbc/connecting-with-ssl-encryption).

For any tuning proposal record the baseline symptom, unit and prerequisite, observable
improvement, regression threshold and rollback. Never copy pool, allocation, batch or
fetch numbers across workloads. Prove autocommit assumptions using a real rollback.
