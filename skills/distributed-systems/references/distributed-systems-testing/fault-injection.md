# Injecting Failure in a Java System

## The tooling ladder

Choose the cheapest fixture that exercises the claimed failure and the relevant client behavior.
These capabilities overlap; a lower row does not include every fault supported by the rows above.

| Level                           | Produces                                                            | Cannot produce                                 | Cost            |
| ------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------- | --------------- |
| Pure policy unit test           | Selected classification and state transitions                       | Anything involving a socket                    | Microseconds    |
| Stub HTTP server                | Delays, error codes, malformed bodies, supported socket resets      | Arbitrary packet loss on real dependency paths | Milliseconds    |
| TCP proxy between real parties  | Latency, jitter, bandwidth caps, cut connections, one-way blackhole | Node death, scheduler behaviour                | Seconds         |
| Container/pod manipulation      | Process death, restarts, rolling updates, probe failures            | Cross-region partitions                        | Tens of seconds |
| Mesh / platform fault injection | Fault types supported by the chosen platform on selected targets    | Unsupported or bypassed paths and fault types  | Minutes         |

Check actual path coverage and fault behavior, including direction and existing connections.
A route-level delay/abort is not automatically a packet partition; confirm that the intended
requests traverse the injector. Cost labels are rough planning categories, not measured durations.
Verify socket faults on the actual runtime and OS: WireMock documents that its connection-reset
fault may hang on Windows instead of resetting. Inspect the observed client error; use a supported
network fixture if the required reset cannot be produced by the stub.

**Where a mock fits.** A mocked client throwing `SocketTimeoutException` can test policy and
error translation. It does not exercise the real connection pool, the socket
timeout, the read timeout, connection release on failure, or what happens to the thread that
was waiting — which is the entire subject.

## Timeouts

The claim: _a dependency that stops responding causes a bounded failure, within the configured
time._

Use a stub that hangs rather than one that errors, and assert the elapsed time.

```java
@Test
void slowGatewayFailsWithinTheReadTimeout() {
    stub.stubFor(get("/payments/42")
            .willReturn(aResponse().withFixedDelay(30_000)));   // hangs, does not fail

    long start = System.nanoTime();
    assertThatThrownBy(() -> gateway.fetch("42"))
            .isInstanceOf(GatewayTimeoutException.class);

    assertThat(Duration.ofNanos(System.nanoTime() - start))
            .isLessThan(Duration.ofSeconds(3));                 // the assertion that matters
}
```

Without the duration assertion the test passes with a 60-second timeout, which is the
configuration that causes the outage.

**Test both timeouts.** A connect timeout governs reaching the host; a read timeout governs
waiting for response data according to the client contract. Use a controlled DROP rule or
network fixture for a connection blackhole; TEST-NET addresses may be rejected immediately
or routed differently and are not a reliable test. Also distinguish DNS, TLS, pool acquisition,
read-idle and end-to-end deadlines. Verify the delayed request actually reached the stub,
reset its journal between tests, and bound the test process independently of the client timeout.
Use a healthy-response control to reject fixtures that fail immediately for every request.
Observe resource release and surviving server work separately from the caller's elapsed time;
for example, `Socket` read timeout leaves the socket valid until its owner closes it.

## Retries and the budget

The claim: _retries are bounded, backed off, and only applied to retryable failures._

Count calls per logical operation. Reset the journal between isolated single-operation tests;
for concurrent operations, filter each one's attempts by correlation identity. The following
fixture assumes its accepted API contract maps 409 to a permanent duplicate rejection and 503
to a repeat-safe retry with three total attempts; derive these choices from the real contract
rather than treating status classes as a universal policy.

```java
@Test
void permanentFailureIsNotRetried() {
    stub.stubFor(post("/payments").willReturn(aResponse().withStatus(409)));

    assertThatThrownBy(() -> gateway.pay(request))
            .isInstanceOf(DuplicatePaymentException.class);

    stub.verify(exactly(1), postRequestedFor(urlEqualTo("/payments")));
}

@Test
void transientFailureUsesThreeTotalAttempts() {
    stub.stubFor(post("/payments").willReturn(aResponse().withStatus(503)));

    assertThatThrownBy(() -> gateway.pay(request));

    stub.verify(exactly(3), postRequestedFor(urlEqualTo("/payments")));
}
```

These examples check classification and attempt counts, not the backoff or total deadline.
For backoff, observe the previous failure's completion and the next attempt's start at the client
using one monotonic time source, or a supported scheduler seam that actually drives the retry.
Start-to-start gaps also include response time, so a slow failure can hide a missing wait. Assert
the configured fixed/exponential intervals or allowed jitter range with an explicit timing
tolerance; a jittered delay need not increase on every attempt. Test the caller's total bound
separately. Where deadline expiry or cancellation must prevent new attempts, advance the relevant
scheduler through a pending retry and verify that no new call starts after that cutoff; record
already-running work separately. In an isolated test variant, bypass the wait and confirm the
backoff assertion fails without changing the allowed attempt count.

For unknown outcomes, test the actual repeat-safety mechanism: a timeout after a charge may lose
only the response. Natural or conditional operations, durable operation keys and proven
non-application have different contracts. In the keyed fixture below, assert the same scoped
key on retries and verify the protected effect; header equality alone does not prove deduplication.

```java
@Test
void retriesReuseTheIdempotencyKey() {
    stub.stubFor(post("/payments")
            .inScenario("flaky").whenScenarioStateIs(STARTED)
            .willReturn(aResponse().withStatus(503))
            .willSetStateTo("second"));
    stub.stubFor(post("/payments")
            .inScenario("flaky").whenScenarioStateIs("second")
            .willReturn(okJson("{\"status\":\"OK\"}")));

    gateway.pay(request);

    List<LoggedRequest> sent = stub.findAll(postRequestedFor(urlEqualTo("/payments")));
    assertThat(sent).hasSize(2);
    assertThat(sent.get(0).getHeader("Idempotency-Key"))
            .isNotBlank()
            .isEqualTo(sent.get(1).getHeader("Idempotency-Key"));
}
```

### The budget across hops

Per-service tests cannot see the multiplication. Assert it where the chain is assembled:

```text
Gateway (3 attempts) → Orders (3 attempts) → Payments (3 attempts)
                                        = up to 27 calls to Payments
                                          for one user request
```

Count calls where the chain is assembled, including configured client/SDK retries. One retrying
layer is a useful simplification when it meets recovery needs; if several layers are intentional,
verify their aggregate bound and deadline/admission clipping instead of banning the topology
([Retries and backoff](../retries-and-backoff/guide.md), [Cascading failures](../cascading-failures/guide.md)).

## Circuit breakers

Before testing behavior, identify whether the breaker persists across logical calls, which
outcomes count, and its window/minimum-call rules. For example:

```text
Breaker opens after:      10 consecutive failures
Each failure takes:       the read timeout, 5 s
Serial failure time:      about 50 s for ten recorded failures
Caller's own timeout:     10 s

→ one request may finish before the threshold, while a shared breaker
  still accumulates failures from later requests. Ten concurrent 5 s
  failures can reach the threshold in about 5 s, not 50 s.
```

Then test the transitions, using time you control rather than sleeps. A breaker whose state
depends on wall-clock sleeps produces slow, flaky tests; use the library's supported ticker,
scheduler or test seam. The conceptual `clock` below must actually drive that breaker's state;
an unrelated `java.time.Clock` cannot advance it.

```java
@Test
void breakerOpensAndThenProbes() {
    stub.stubFor(get("/quotes").willReturn(aResponse().withStatus(503)));

    for (int i = 0; i < threshold; i++) {
        assertThatThrownBy(() -> quotes.fetch());
    }
    // Open: the downstream is no longer called at all.
    int callsBeforeOpen = stub.findAll(getRequestedFor(urlEqualTo("/quotes"))).size();
    assertThatThrownBy(() -> quotes.fetch()).isInstanceOf(CircuitOpenException.class);
    stub.verify(exactly(callsBeforeOpen), getRequestedFor(urlEqualTo("/quotes")));

    clock.advance(openDuration.plusSeconds(1));
    stub.stubFor(get("/quotes").willReturn(okJson("{}")));

    assertThat(quotes.fetch()).isNotNull();          // half-open probe succeeded
}
```

The middle assertion checks that this new rejected call does not reach downstream. Track prior
admitted work separately: opening need not cancel it, and it may still reach the server. Account
for permitted half-open probes and the implementation's outcome recording ([Circuit breakers](../circuit-breakers/guide.md)).

## Slow-dependency behaviour under load

Use this when the claim concerns held capacity, admission or feedback under a slow dependency.
A single-call test can miss the interaction with concurrent load; size the workload from the
actual question rather than making this experiment mandatory for every client policy.

```text
1. Drive the system at its normal rate.
2. Inject 2 s of latency into ONE dependency (proxy or mesh rule).
3. Watch: thread pool occupancy, connection pool waiters, queue depth,
   the caller's p99, and whether unrelated endpoints degrade.
```

Useful hypotheses this combined experiment can test:

- Unbounded queues in front of a bounded pool — latency grows without limit while throughput
  collapses (`java-performance` (Little’s law)).
- One slow dependency taking down endpoints that never call it, because they share a pool
  (`java-concurrency` (Bulkheads)).
- A readiness probe that starts failing because it shares the exhausted pool, so healthy pods
  are removed from the load balancer and the survivors get more traffic
  (`jvm-platform` (Kubernetes lifecycle)).

Verify the shared-resource and probe path rather than assigning the cause from correlated
degradation alone. A smaller controlled fixture may reproduce the same feedback path.

## Duplicate delivery

The claim: _the consumer is idempotent._ Test it by delivering twice — sequentially and
concurrently, because they fail differently.

```java
@Test
void duplicateMessageAppliesOnce() {
    Envelope message = orderPlaced("order-1", "msg-1");

    consumer.handle(message);
    consumer.handle(message);                       // exact redelivery

    assertThat(orders.findAll()).hasSize(1);
}

@Test
void concurrentDuplicatesApplyOnce() throws Exception {
    Envelope message = orderPlaced("order-2", "msg-2");

    var scope = Executors.newVirtualThreadPerTaskExecutor();
    List<Future<?>> deliveries = new ArrayList<>();
    try {
        var barrier = new CyclicBarrier(2);
        Callable<Void> deliver = () -> {
            barrier.await(5, TimeUnit.SECONDS);
            consumer.handle(message);
            return null;
        };
        deliveries.add(scope.submit(deliver));
        deliveries.add(scope.submit(deliver));
        for (Future<?> delivery : deliveries) delivery.get(5, TimeUnit.SECONDS);
    } finally {
        for (Future<?> delivery : deliveries) delivery.cancel(true);
        scope.shutdownNow();
        assertThat(scope.awaitTermination(5, TimeUnit.SECONDS)).isTrue();
    }

    assertThat(orders.findAll()).hasSize(1);
}
```

The sequential test can pass with a racy `SELECT`-then-`INSERT`; simultaneous starts increase
exposure but do not force both reads before either write. Use a controlled seam at that race
when needed and verify a deliberately broken implementation is detected. Observe every Future:
one successful insert and one hidden task exception must not count as two successful deliveries.
Validate the expected duplicate response/ack contract and business effects, not just row count.
Bound client I/O as well; a forked test watchdog contains code that ignores interruption.

Run these against the real database. An in-memory one may not enforce the constraint the same
way, which is the entire subject of the test (`architecture-governance` (Architecture tests)).

## Death mid-flight

The claim: _a consumer crash after commit but before acknowledgement causes recovery without
an extra protected effect._ First inspect the actual subscription/listener, effective acknowledgement
mode, transaction completion and any framework acknowledgement callback. A method named `save`
or a handler returning does not itself establish the durable commit/acknowledgement boundary.

For example, RabbitMQ AMQP 0-9-1 manual acknowledgements leave a delivery outstanding until
acknowledged; connection loss requeues unacknowledged deliveries after failure detection.
Automatic acknowledgement considers a delivery handled on sending, so the same post-commit
crash does not exercise that redelivery path. Publisher confirms establish a different boundary.
Derive the equivalent conditions from the actual broker/client version and accepted delivery
contract; do not silently switch modes only in the test to make production appear covered.

For a consumer whose accepted contract requires this recovery, use this controlled fixture:

```text
1. Publish one uniquely identified message to an isolated real broker/store fixture.
2. At a test-only hook after confirmed commit and before acknowledgement, signal
   the controller and block; no other callback may acknowledge that delivery.
3. The controller waits for that signal and queries the committed protected effect
   through a separate authoritative store connection. If the boundary is not reached,
   record missing coverage.
4. Hard-kill that consumer while it remains held; verify that process has exited.
   Keep the broker/store alive. Restart the consumer without the blocking hook.
5. Within the declared recovery budget, observe broker redelivery of the same
   logical message, its legal completion/acknowledgement and exactly one protected
   effect. Record attempts separately from the business outcome.
```

Bound the hook wait, kill, recovery and cleanup independently; a sleep followed by a kill does
not establish this order. Do not manually republish or call the handler to manufacture redelivery:
that tests duplicate handling, not crash recovery. Use a no-crash control, and check that the
coverage assertion rejects a run which acknowledged before the kill. A final row count of one
can pass in that run without exercising deduplication at all. Missing boundary evidence is an
inconclusive test; a reached boundary followed by a contract violation is a system finding.

A policy mock can test branching, but it cannot establish actual process termination without
shutdown hooks or the broker's recovery path. Keep the existing before-commit crash case as a
separate cut; an outbox also needs producer commit and relay publish/mark cuts. This consumer
case can expose in-memory-only deduplication ([Transactions and sagas](../distributed-transactions-and-sagas/guide.md)).

A related pair worth running on the same harness:

- **Graceful shutdown**: exercise the configured termination signal and assert the accepted
  admission, drain and termination bounds. If admitted work must complete, prove completion
  before the remaining grace expires. If bounded cancellation or durable handoff is allowed,
  assert that outcome and its protected-state/recovery contract instead of requiring grace
  longer than every request. Observe surviving remote work separately from process exit.
- **Startup**: does the instance accept traffic before its dependencies and caches are ready?

For Kubernetes, a `preStop` hook consumes the same termination grace budget before the
application receives its stop signal. Measure hook time and the remaining drain/cleanup time;
the configured grace is not a fresh application budget after the hook. Verify actual runtime
signals, forced termination and serving recovery on the target platform/version
(`jvm-platform` (Kubernetes lifecycle)).

## Partitions

A partition leaves some communication paths unavailable while participants may remain alive.
Failure detection and the protocol determine what each side believes and may do; split ownership
or divergent state is a possibility to test, not an inevitable outcome.

A simulation can explore the modeled protocol. Actual network/client behavior needs a fault on
the relevant paths between real instances, with direction and coverage verified. What to assert:

- **Lock and lease behaviour** — distinguish successor grant from its resource claim; verify
  that a stale holder cannot violate the protected invariant. Cooperative stopping alone is
  insufficient if an old request remains in flight ([Locks and leases](../distributed-locks-and-leases/guide.md)).
- **Leader election** — authority and accepted effects obey the protocol during the fault;
  assert convergence within the declared recovery bound after healing, rather than immediate
  agreement among local leader labels ([Leader election](../leader-election/guide.md)).
- **Client-visible consistency** — record read/write histories on the exercised sides and check
  the accepted model, including indeterminate writes. Convergence after healing alone does not
  establish legal observations during the fault; see
  [history checking](techniques.md#checking-client-visible-histories) and [Consistency models](../consistency-models/guide.md).

## A note on determinism

Fixed injection points reduce variation, but real threads and networks still have scheduling
nondeterminism. Use bounded waits, observable synchronization and reproducible traces. Seeded
random tests can belong in CI when cost and cleanup are bounded.

Randomised and exploratory fault injection has its place — it finds the combination nobody
thought to write down — but its output is a _finding_, and the finding's value is realised by
turning it into one of the deterministic tests above (`references/distributed-systems-testing/chaos-experiments.md`).

## Source

- [Resilience4j retry](https://resilience4j.readme.io/docs/retry) — attempt count and wait intervals are separate settings; inspect the installed policy.
- [WireMock fault simulation](https://wiremock.org/docs/simulating-faults/) — supported socket faults and the platform caveat for connection reset.
- [Resilience4j circuit breaker](https://resilience4j.readme.io/docs/circuitbreaker) — shared sliding-window history, minimum recorded calls and concurrent execution; verify the installed library.
- [JDK 25 Socket read timeout](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/net/Socket.html) — timeout leaves the socket valid; ownership and close are separate.
- [RabbitMQ acknowledgements](https://www.rabbitmq.com/docs/confirms) — 4.3 documentation: manual versus automatic acknowledgement, connection-loss requeue and the separate publisher-confirm boundary for AMQP 0-9-1.
- [RabbitMQ Java client guide](https://www.rabbitmq.com/client-libraries/java-api-guide) — `basicConsume` acknowledgement mode and explicit `basicAck`; inspect the application's actual registration and framework wiring.
- [Kubernetes Pod termination](https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/#pod-termination-flow) — stop signals, `preStop` within the grace period and forced termination; verify the deployed platform/version.
