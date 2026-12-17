# Budgeting the request path

## Define a budget without inventing a diagnosis

An illustrative hypothesis, not a default SLO or measured result:

```text
GET /orders?page=0&size=25
  target: p95 <= 200 ms at the agreed request mix and arrival rate
  expected SQL: <= 3 (root page, optional count, grouped line summary)
  remote calls: 0
  returned roots: <= 25; response: <= 60 KB
  connection hold: measure separately from request/transaction time
```

Derive the numbers from the use case, consumer contract and baseline. A measured 180 queries
against an expected 3 locates a discrepancy to explain, not proof that those queries dominate
latency. A measured 900 ms endpoint duration is valid evidence even before attribution.
Count background work and retries separately: an asynchronous acknowledgement is not the same
completion contract as a synchronous finished operation.

## Attribute wall time without double counting

Construct a timeline or dependency graph from traces and local timings. Include request queue,
framework/authentication, pool acquisition, database/client calls, hydration/domain work,
mapping/serialization and response transfer. Locate the critical path and unexplained gaps.

Child time inside a parent interval is already included; overlapping calls consume time
simultaneously. Sum only non-overlapping intervals on the path being explained. Do not subtract
a sum of inclusive SQL or service spans from request time, or add component p99 values to obtain
endpoint p99.
A database client span may include network, server waits and result transfer; server execution
requires server-side evidence.

Check three limits before using a trace as a performance budget:

- **Dependency:** parentage or a link establishes related work, not that response completion
  waited for it. Inspect await/join, callbacks and the operation's completion contract.
  Background work outside that contract still consumes capacity but is not added to response
  latency. OpenTelemetry permits [child spans to outlive their parent](https://opentelemetry.io/docs/specs/otel/trace/api/#end).
- **Clock:** do not derive one-way network time or exact gaps by subtracting timestamps from
  different hosts without clock evidence. Prefer measured local client duration for the call's
  elapsed budget. Inspect raw timestamps and any display adjustment; an adjusted timeline is
  not a measured decomposition. See [Jaeger 2.6 clock-skew adjustment](https://www.jaegertracing.io/docs/2.6/deployment/configuration/#clock-skew-adjustment).
- **Selection:** record sampling, retention and dropped-span behavior. Traces selected for
  latency or errors can explain those requests but their unweighted distribution does not
  establish the population's p99, error rate or traffic mix. Use request metrics covering the
  population or a validated representative sample for those claims. See
  [OpenTelemetry sampling criteria](https://opentelemetry.io/docs/concepts/sampling/#tail-sampling).

| Evidence                                          | Architectural question                                    | Limit                                                                          |
| ------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Request-correlated SQL executions and rows        | Repeated access, overfetching, hidden view queries?       | Statement count alone omits row volume, plan cost and wire batching            |
| Complete client spans with attempts               | Serial dependencies, fan-out, retries?                    | Missing/sampled spans cannot prove absence of calls                            |
| Pool acquisition and checkout-to-return timing    | Waiting versus occupied connections?                      | Acquisition includes normal overhead; a nonzero value need not mean saturation |
| Database plans, waits and locks                   | Expensive SQL or blocked transactions?                    | Match parameters/data and distinguish server time from client time             |
| CPU and allocation profiles tied to the operation | Mapping, hydration or serialization cost?                 | Allocation volume does not establish elapsed CPU time                          |
| Queue/admission and timeout/rejection metrics     | Is low throughput intentional limiting or a blocked path? | Low average CPU can hide a busy core, I/O waits or downstream throttling       |

Read `jvm-memory-gc` (Allocation profiling) for allocation evidence, [Performance triage](../triage/guide.md) for JVM attribution,
and `jvm-platform` (Serialization) when payload processing is implicated. Payload bytes divided
by network throughput estimates transfer time, not serialization CPU. A no-op endpoint can
be a control for shared overhead, but different authentication, routing and queue behavior
mean it is not a universal floor to subtract from another endpoint.

## Query-count tests: scope the counter

Hibernate Statistics is SessionFactory-wide and must be enabled. Its prepared-statement count
is a preparation count, not a universal execution or network-round-trip count.
See [Hibernate Statistics](https://docs.hibernate.org/orm/7.1/javadocs/org/hibernate/stat/Statistics.html).

The reference baseline for this fragment is Hibernate 7.1 / Jakarta Persistence 3.2, with
Java 17 as its minimum Java baseline; see [Hibernate compatibility](https://hibernate.org/orm/releases/7.1/#compatibility).
Inspect the target's compiler release/toolchain, resolved ORM/framework/test dependencies and
runtime image before adapting it. Use the target version's statistics API; this example does
not authorize upgrading Java or replacing dependencies. No preview features are needed.

For an isolated integration test on that baseline, the following fragment needs a supplied
EntityManagerFactory, Hibernate Statistics/SessionFactory imports and endpoint test driver.
It is not a standalone test:

```java
// Enable statistics in test configuration; isolate this SessionFactory from concurrent work.
// Finish fixture setup first; use the cache state that the test explicitly promises.
Statistics stats = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
long before = stats.getPrepareStatementCount();
executeAndFullyConsumeOrderPage(25); // test helper, includes mapping/serialization
long prepared = stats.getPrepareStatementCount() - before;
assertThat(prepared).isLessThanOrEqualTo(3); // derived budget, AssertJ dependency required
```

Verify statistics are enabled and a known database access is observed, so disabled instrumentation
cannot pass as zero queries. For concurrent traffic, use request-correlated execution events or
a datasource interceptor with propagated context; global deltas mix requests. Avoid recording
sensitive bind values. Endpoint-tagged aggregate rates can estimate average demand but cannot
identify an individual slow request's count.

Use several result sizes and both fresh and deliberately warm persistence/cache states. Assert
returned contents, ordering and completeness as well as counts, including serialization where
lazy access may occur. Do not add extra result-consuming operations that themselves query.
Delegate detailed fetch controls to `database-performance` (ORM fetching and batching) and regression placement
to `architecture-governance` (Architecture tests).

## Occupancy: measure the actual resource interval

Use checkout-to-return duration for occupied pooled connections, not annotated method time.
A method timer can exclude commit/flush, include nontransactional work or time a method that
joins an existing transaction. Advisor ordering, proxy invocation and propagation matter; use
transaction-manager events when actual begin/completion is needed. See
[Spring transaction semantics](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html).

Request, persistence context and database transaction lifetimes may differ. OSIV allows lazy
loads after the original transaction has completed; it does not itself guarantee one request-long
transaction or connection checkout. Inspect provider connection handling and actual borrow/return
events. See [Spring OSIV](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/orm/jpa/support/OpenEntityManagerInViewFilter.html)
and [Hibernate connection handling](https://docs.hibernate.org/orm/7.1/userguide/html_single/#database-connection-handling).

Applying Little's Law to occupied connections in a stable observation window:

```text
mean occupied connections = successful checkout rate/second × mean hold seconds
120 checkouts/s × 0.080 s = 9.6 average occupied
120 checkouts/s × 0.400 s = 48 average occupied
```

These are averages, not recommended pool sizes. Use checkout rate rather than endpoint rate
unless each request borrows exactly once; account for multiple pools, replicas, retries and
background traffic consistently. Do not insert p99 hold time into an equation for mean occupancy.
If the boundary includes acquisition wait, the population also includes waiters, not just holders.
See [MIT OpenCourseWare's Little's Law notes, pages 5–6](https://ocw.mit.edu/courses/esd-86-models-data-and-inference-for-socio-technical-systems-spring-2007/6f188063c7051ea94c5db10683665f21_lec9.pdf#page=5).

Determine whether long holds contain avoidable remote work, lock waits, slow SQL or hydration
before changing boundaries. Moving a call outside a transaction may change atomicity or introduce
a race; specify the consistency mechanism and failure handling first. Shorter holds may help,
but burstiness, database capacity and admission limits still constrain safe concurrency.
Use `database-performance` (Connection pools) for configuration and [Little’s law](../littles-law-and-queueing/guide.md) for fuller models.

Count CPU work inside the hold interval too. At a stable 100 checkouts/s, reducing mapping
from 40 to 10 ms while keeping the connection checked out throughout predicts 3 fewer occupied
connections on average, if the rest of the hold interval is unchanged. The same mapping change
after connection return has no direct hold-time saving. In either case, CPU relief may change
other queues: check borrow/return events, acquisition waits, CPU and offered work rather than
inferring database execution improvement or a fixed p99 gain from the 30 ms local saving.

## Translate ingress into shared dependency demand

Account at the dependency boundary across all caller replicas, request classes and background
jobs. Distinguish logical operations, physical attempts, admitted work and successful completions.
For a stable workload, a useful demand estimate is:

```text
dependency attempts/s = sum over classes (logical operations/s × mean attempts/operation)

Illustration: 250 operations/s, 20% miss the cache; each miss makes 3 source calls,
with 1.4 attempts per source call on average, including its initial attempt.
250 × 0.20 × 3 × 1.4 = 210 source attempts/s
```

This factorization assumes hits make no source calls and 1.4 describes those miss calls,
not an unrelated fleet average. Prefer correlated counts when fan-out, misses and retry costs
vary together. Count each attempt once, include nested client/proxy retries and timed-out work
that continues at the server, and align measurement windows or cohorts. In a growing backlog,
completed operations are not a valid proxy for arriving demand. A configured retry maximum is
an upper bound for its scope, not the observed mean; attempt counts also do not measure the
work each attempt consumes.

With unchanged traffic, cache behavior and call policy, doubling frontend replicas splits the
210 attempts/s among more callers but leaves the shared source's total unchanged. Increasing
per-replica pools or concurrency limits may instead increase simultaneous pressure on it.
Check whether the bottleneck is local compute, a shared dependency, a hot partition or a quota
before claiming that scaling or extraction adds useful capacity. Compare resource use and
successful completion at the same request mix: many cheap lookups and a few scans are not
interchangeable units. See [Google SRE on request cost and overload](https://sre.google/sre-book/handling-overload/).

If independent calls have downstream headroom, bounded overlap is a latency candidate. If the
dependency is already saturated, first compare eliminating repeated work, coarsening calls,
reducing payloads or admission control; moving the queue or launching calls sooner does not
create dependency capacity. Recheck failure traffic: layered retries can amplify load when
the source is least able to serve it. Their policy belongs to `distributed-systems` (Retries and backoff); pass the
attempt graph, failure classes, deadline and replay-safety contract. Use
`java-concurrency` (Bulkheads) for resource-local limits and [Capacity planning](../capacity-planning/guide.md) for
replica/headroom decisions, supplying the demand model and measured limiting resource.

## Transfer the comparison, not just the test result

Compare production and test request mix, offered/achieved rate, errors, data skew/selectivity,
query plans, replica resources, downstream limits, cache state, connection reuse and JVM warmup.
Exact duplication is often impossible; state mismatches and the conclusions they limit.
A nested loop is not inherently bad at large table sizes: selectivity, indexes and actual rows
processed determine its cost.

A closed-loop harness can reduce offered load when responses slow; whether that biases the
test depends on the intended arrival model. Route harness design to [Load testing](../load-testing/guide.md) and
[Coordinated omission](../coordinated-omission/guide.md). Include failures/timeouts alongside latency so dropping slow requests
does not masquerade as improvement. A high p99 warrants investigation against an SLO; it does
not by itself establish instability or its cause.

For a change, require the predicted count/bytes/hold-time effect and the end-to-end result
under comparable offered work. Record resource and correctness regressions even when latency
improves. A deterministic query-budget test is an architectural regression guard, not a load test.
