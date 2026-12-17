# Sizing and configuration

## Identify the pool being changed

Follow one affected caller through its repository/JDBC access and transaction manager to the
selected DataSource. In a multi-DataSource application, inspect bean qualifiers, transaction-manager
selection and routing targets; a read-only annotation or a familiar bean name alone does not prove
which physical pool is used. Trace the selected pool's property binding, active profile and deployment
overrides, then compare effective values from existing runtime evidence. Record the relevant file,
bean/pool name, replica and database endpoint without copying credentials.

For Spring Boot custom DataSources, inspect `@Bean` and `@ConfigurationProperties` declarations:
the pool may bind under an application-specific prefix rather than `spring.datasource.hikari`.
See the [Spring Boot 3.4.5 custom DataSource examples](https://github.com/spring-projects/spring-boot/blob/v3.4.5/spring-boot-project/spring-boot-docs/src/docs/antora/modules/how-to/pages/data-access.adoc).
Correcting the wrong property is not a pool-size experiment; first confirm that the proposed setting
actually reaches the intended pool.

Match runtime identities before comparing metrics. Spring Boot 3.4.5 tags `jdbc.connections` by a
DataSource name derived from its bean, while `hikaricp` metrics use the pool name; these need not be
the same string. Keep replica/pool labels when diagnosing local waits, and aggregate separately for
the database-wide budget. Two ten-connection pools with ten active on one and zero on the other
have 50% aggregate occupancy, yet the first can have waiters. Spare connections in the second do
not establish local headroom in the first. If only aggregate data is available, leave local sizing
conditional and obtain a scoped capture; do not derive a per-instance increase from the aggregate alone.
See [Spring Boot 3.4.5 metric identities](https://github.com/spring-projects/spring-boot/blob/v3.4.5/spring-boot-project/spring-boot-docs/src/docs/antora/modules/reference/pages/actuator/metrics.adoc).

## The calculation

```
1. Measure mean W with hikaricp.connections.usage; inspect p50/p99 separately
2. Mean checked-out connections L = completed borrows/second × mean W in seconds
3. Obtain a per-workload connection budget from measured database saturation, reserved
   administrative capacity, all application instances, and failover topology
4. Model a candidate maximumPoolSize against the latency/error budget
5. Load-test the candidate; if demand exceeds the safe database budget, reduce W or λ
```

`W` is time from successful checkout to return, not query or transaction duration. Use one pool
and a stable measurement interval. For 200 borrows/s and mean hold time 0.020 s, mean occupancy is
4 connections; a p99 of 0.200 s does not change that estimate to 40. Tails still govern wait/SLO
risk. Stuck borrows may not yet appear in the completed-use timer: cross-check active counts,
transaction age and checkout traces.

For HikariCP 5.1.0/6.3.3 with its Micrometer tracker, use the interval increase in
`hikaricp.connections.usage` count divided by interval seconds for completed borrows/s, and the
matching usage sum/count for mean `W`; handle counter resets and units. The acquisition timer
records successful checkouts **and acquisition timeouts**, so its count is not a successful-borrow
count. Usage records returned borrows, including ones whose SQL failed; distinguish borrow
throughput from successful business operations. Verify these event boundaries for the resolved
version/adapter before deriving rates. See HikariCP 6.3.3's
[pool metric recording](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/src/main/java/com/zaxxer/hikari/pool/PoolBase.java)
and [Micrometer mapping](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/src/main/java/com/zaxxer/hikari/metrics/micrometer/MicrometerMetricsTracker.java).

`L` describes work that obtained connections. A saturated four-connection pool completing 200
borrows/s with mean `W = 0.020 s` yields `L = 4` even when another 200 attempts/s time out. That
does not prove four connections satisfy demand. Record offered acquisition attempts, successful
checkouts, timeouts, cancellations and upstream rejections separately; request rate needs the
number of borrows per request. Validate candidate sizes at the intended offered load, including
error and queue-wait budgets. Do not multiply attempted acquisitions by completed-use `W` and
call the result observed occupancy, or assume `W` stays fixed as database concurrency increases.

For direct connections, sum each pool's maximum over peak coexisting replicas, including rolling
deployments, batch workers and other clients of the same database. Keep administrative/recovery
reserve available; neither an average replica count nor one pool per process is a safe assumption.
The configured session limit is not a target for useful concurrent queries: validate the workload's
safe execution concurrency separately. If a proxy such as PgBouncer multiplexes sessions, account
for its client limits, backend pools per user/database, pooling mode and queue/deadline behavior;
application pool maxima no longer map one-to-one to database sessions. Do not introduce a proxy
solely to hide excess demand.

## HikariCP settings and their real defaults

| Property                   | Default (5.x/6.x)                                           | What to set                                                                        |
| -------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `connection-timeout`       | 30,000 ms                                                   | inside the endpoint's latency budget; **never 0**; min 250 ms                      |
| `validation-timeout`       | 5,000 ms                                                    | below `connection-timeout`; min 250 ms; verify driver timeout support              |
| `max-lifetime`             | 1,800,000 ms                                                | budget allowed hold time and retirement delays before an enforced age cutoff       |
| `keepalive-time`           | version-dependent; 120,000 ms upstream since HikariCP 6.2.1 | budget against the idle cutoff it refreshes; below finite `max-lifetime`           |
| `leak-detection-threshold` | 0 (disabled)                                                | choose above legitimate hold durations; diagnostic warning, not forced reclamation |
| `maximum-pool-size`        | 10                                                          | from the calculation above                                                         |

HikariCP logs the effective configuration at startup at `DEBUG` level. Confirm bound values rather
than trusting the file — a property in the wrong prefix may be silently ignored.

### Acquisition and validation budgets

Lowering `connectionTimeout` does not automatically lower `validationTimeout`. Keep validation
below the finite acquisition timeout, as required by the
[HikariCP 6.3.3 configuration contract](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/README.md#infrequently-used).
The default five-second validation budget is therefore unsuitable for the three-second acquisition
example below; set both deliberately and verify their effective values.

Even with that ordering, `getConnection()` is not guaranteed to return within `connectionTimeout`.
In HikariCP 6.3.3, a pool entry obtained near the end of the queue-wait budget may then be validated
using the separate `validationTimeout`, rather than the remaining acquisition budget. That check
can extend the call. See the [checkout path](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/src/main/java/com/zaxxer/hikari/pool/HikariPool.java)
and [validation path](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/src/main/java/com/zaxxer/hikari/pool/PoolBase.java).
Drivers without `Connection.setNetworkTimeout` support cannot honor subsecond validation in this
path; the fallback uses at least one second. Check the target driver rather than assuming a
250 ms setting establishes a 250 ms bound.

Test exhausted-pool waits separately from slow validation of stale idle connections. Capture
elapsed `getConnection()` calls and driver stacks under the failure mode; reserve validation,
execution and cleanup time in the caller's budget. Raising pool size does not repair a validation
or network stall, and a caller timeout alone does not establish that JDBC work has stopped.

### Fixed or elastic idle capacity

In [HikariCP 6.3.3](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/README.md#frequently-used),
omitted `minimumIdle` defaults to `maximumPoolSize`; the pool tries to maintain that total
capacity. It does not merely open a new connection on each demand spike. `idleTimeout` trims
excess idle connections only when the minimum is below the maximum, with delayed retirement;
it neither shrinks below the minimum nor reclaims checked-out connections.

Keep a fixed warm pool when measured connection creation would breach burst deadlines and
the aggregate session budget permits it. Consider a lower idle floor for sparse traffic or
scarce idle-session capacity, then test growth from that floor under cold bursts, simultaneous
replica starts and database recovery. Do not choose elasticity from average traffic alone or
assume setting the maximum instantly creates usable connections. Both choices retain the same
worst-case maximum-session budget.

### Connection age and idle cutoffs

Separate an absolute connection-age limit from an inactivity timeout. In HikariCP 6.3.3,
`maxLifetime` schedules retirement, with random early attenuation; it does not interrupt an
active borrower. A connection borrowed at age 279 s for 30 s can cross a hard 300 s cutoff even
with `maxLifetime=280000`. Select a candidate with room for the longest allowed hold and
validation/scheduling/setup delays; mean or p99 hold time is not a hard maximum. Do not rely on
random early retirement as that margin. If those durations cannot be bounded, do not promise
cutoff avoidance from pool settings: bound the work or verify failure detection and recovery.
Test borrows near retirement as well as idle connections. See the
[6.3.3 retirement paths](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/src/main/java/com/zaxxer/hikari/pool/HikariPool.java)
(`createPoolEntry`, `MaxLifetimeTask`, `softEvictConnection`).

When keepalive is needed, choose its interval below the shortest verified idle cutoff along
the path, with scheduling/network margin, and confirm the driver's ping actually refreshes
that timer. For example, a 120 s ping interval cannot protect a 90 s idle cutoff merely because
it is below a 30-minute `maxLifetime`. Infrastructure timers are path-specific; an
[AWS Network Load Balancer TCP idle timeout](https://docs.aws.amazon.com/elasticloadbalancing/latest/network/update-idle-timeout.html)
measures inactivity, not connection age. Do not assume another proxy or database uses the same
reset conditions. Hikari's ping only visits connections idle in the pool; application-held
connections idle at the database need separate hold-time and driver/network investigation.

In [HikariCP 6.3.3 configuration validation](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/src/main/java/com/zaxxer/hikari/HikariConfig.java),
`keepaliveTime=0` disables pings; a nonzero value below 30,000 ms is also disabled with a warning.
The `keepaliveTime < maxLifetime` requirement applies only when `maxLifetime` is nonzero:
`maxLifetime=0` with a 60 s keepalive is valid. Check effective settings and warnings. If an idle
cutoff is too short for a supported interval plus margin, a sub-minimum value will not solve it;
review infrastructure policy or a supported driver/OS mechanism and verify the actual path.

### Configuration example

Illustrative Spring Boot properties, not portable production settings. The 280 s lifetime needs
a verified age cutoff beyond 280 s plus the allowed hold duration and validation/retirement
margin. The 120 s keepalive assumes a longer idle cutoff with margin and a ping that refreshes
it. The request budget must cover acquisition, possible checkout validation, execution and
cleanup. Verify binding, driver behavior and version support before adapting.

```properties
spring.datasource.hikari.connection-timeout=3000
spring.datasource.hikari.validation-timeout=1000
spring.datasource.hikari.max-lifetime=280000
spring.datasource.hikari.keepalive-time=120000
spring.datasource.hikari.leak-detection-threshold=60000
spring.jpa.open-in-view=false
```

Open-in-view keeps the persistence context available through web rendering; physical connection
holding depends on acquisition/release mode, transaction boundaries and lazy access. Measure
checkout/return across rendering before attributing hold time to it. If disabling it, supply the
needed projection/fetch plan inside the service boundary and test serialization/lazy-loading behavior.

## Batching

Illustrative loop inside an existing transaction; `events` are persistable values and `em` is the
project's EntityManager (javax/jakarta package depends on the target). This demonstrates flush
boundaries, not a complete runnable application or proof of JDBC batch execution.

```java
// Flush can execute configured batches; clear bounds managed-state retention.
for (int i = 0; i < events.size(); i++) {
    em.persist(events.get(i));
    if ((i + 1) % 50 == 0) { em.flush(); em.clear(); }
}
em.flush(); // remaining tail, still inside the transaction
em.clear();
```

```yaml
spring:
  jpa:
    properties:
      hibernate.jdbc.batch_size: 50
      hibernate.order_inserts: true
      hibernate.order_updates: true
```

Periodic flush/clear is useful for large persistence contexts; it is not required for every small
batch. Hibernate 6.6 disables insert batching for identity-generated identifiers. Sequence-based
allocation can enable batching where the database and schema support it, but a generator migration
must preserve existing IDs and mixed-version operation. Do not change it solely to fit this example.

Verify JDBC `addBatch`/`executeBatch` calls and batch sizes with driver instrumentation or a
representative integration test. `Statistics.getPrepareStatementCount()` counts prepared-statement
acquisition, not network round trips or batch executions. Driver rewrite settings may affect wire
behavior separately; compare hold time and database load as well as statement counts.

## Pre-deploy checklist

- [ ] Mean `W` measured from checkout to return; p50/p99 and outstanding borrows inspected
- [ ] `L = λ_borrow × mean(W)` calculated for one pool and stable interval
- [ ] Direct/proxied session budgets and safe execution concurrency agreed across all pools,
      peak instances, admin/recovery reserve, workload classes and failover
- [ ] Candidate pool size validated at intended offered load, including failed/rejected work and
      wait/error budgets; margin justified by evidence
- [ ] Idle floor and growth delay tested against burst deadlines and aggregate session budget
- [ ] Acquisition and validation budgets fit the endpoint deadline; validation is below acquisition,
      acquisition is never 0, and exhausted-pool and stale-connection behavior have been tested
- [ ] `max-lifetime` leaves room for allowed hold duration and retirement delays before an age cutoff;
      near-retirement borrows and recovery tested, with idle drops handled separately
- [ ] Effective `keepalive-time` fits the idle cutoff it refreshes with margin, meets version-specific
      minimums and stays below `max-lifetime` when the latter is finite
- [ ] Leak-detection threshold, if enabled, distinguishes suspected leaks from legitimate long work
- [ ] Open-in-view choice validated against physical hold time and lazy-loading contract

## Monitoring

- [ ] Pending/acquire latency and timeout rate assessed against request budgets and service SLO
- [ ] Mean occupancy `L` cross-checked against interval-average active connections; `L/c` is the
      occupied fraction of configured capacity `c`, not a connection count
- [ ] Transaction age, idle-in-transaction duration and blockers monitored against workload expectations
- [ ] Server idle-transaction timeout, if used, tested for rollback/client recovery and legitimate idle work

## Before committing database access code

- [ ] Query count scales as intended with endpoint result cardinality and fetch strategy
- [ ] **An automated test locking the statement count** on the critical path
- [ ] External waits removed from connection hold time where the consistency contract permits;
      remaining waits justified and bounded. Moving an effect across commit changes failure/atomicity
      semantics and needs an accepted recovery contract
- [ ] Transaction interception mode verified; in default proxy mode, calls cross the proxy and do
      not use self-invocation. Method visibility is checked against proxy type and Spring version
- [ ] Nested transactions/additional borrows cannot strand all outer borrowers waiting for another
      connection; propagation semantics and capacity both reviewed
- [ ] Bulk write batch execution verified for the actual provider, driver and identifier strategy
- [ ] Owned JDBC resources closed on every path; use `try-with-resources` for connections the code
      owns. Spring `DataSourceUtils.getConnection` pairs with `releaseConnection` in `finally` so
      a transaction-bound connection is not prematurely closed; verify wrapper/framework ownership

Sources: [HikariCP configuration](https://github.com/brettwooldridge/HikariCP#configuration-knobs-baby)
and [Hibernate 6.6 batching](https://docs.hibernate.org/orm/6.6/userguide/html_single/#batch).
For the relevant boundary, consult [PgBouncer client and backend configuration](https://www.pgbouncer.org/config.html),
[Spring transaction propagation](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html)
and [Spring DataSourceUtils ownership](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/jdbc/datasource/DataSourceUtils.html).
