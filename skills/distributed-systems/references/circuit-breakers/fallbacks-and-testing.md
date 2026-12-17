# Fallbacks, and proving the breaker works

## Choosing a fallback

A breaker's output is a fast failure. The fallback decides what that failure becomes.

| Fallback                     | Honest when                                                                       | Dishonest when                                                              |
| ---------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Stale cached value           | the caller can act on data known to be old, and the age is carried with the value | the age is dropped and stale reads look identical to fresh ones             |
| Static default               | the contract permits that default and its consequences are safe                   | the default invents entitlement, credit or another unsupported outcome      |
| Degraded feature omitted     | the response is explicitly partial and the client can render it                   | an empty list is returned where "none" and "unknown" mean different things  |
| Queued write, applied later  | contract returns accepted/pending, queue is durable, request is idempotent        | caller is told committed success or queue is in heap                        |
| Fail fast with a typed error | the operation cannot be served correctly; no further fallback is required         | failure or an unknown effect is reported as successful or definitely absent |

**The wrong-data rule.** A fallback that returns wrong data indistinguishably from right data
converts an availability incident into a data incident, which is slower to detect, harder to
bound and sometimes irreversible. An empty list read as "the customer has no orders" and
written back is the canonical shape. Make the degraded case a different **type**, so the
caller can handle it explicitly. A sealed hierarchy enables exhaustiveness checks; it cannot
prevent a caller deliberately collapsing all variants to one value. This partial Java 21+
example uses final record patterns and pattern-switch syntax (no preview) and requires
`java.math.BigDecimal` and `java.time.Instant` imports in an enclosing class:

```java
sealed interface Quote {
    record Live(BigDecimal price) implements Quote {}
    record Stale(BigDecimal price, Instant asOf) implements Quote {}
    record Unavailable(String reason) implements Quote {}
}

// Handle each permitted variant explicitly rather than hiding degradation in a default.
String render(Quote q) {
    return switch (q) {
        case Quote.Live(var price)         -> price.toPlainString();
        case Quote.Stale(var price, var t) -> price.toPlainString() + " (as of " + t + ")";
        case Quote.Unavailable(var why)    -> "price unavailable";
    };
}
```

A stale value needs a source that survives the dependency's outage — the staleness policy and
the store are [Caching strategies](../caching-strategies/guide.md); the requirement that the age travels with the value is
here. A fallback that writes is a separate write path: define its acceptance, idempotency and
duplicate-effect recovery contract and test it. After a dispatched call times out, opening the
breaker does not prove that write failed. Preserve the unknown outcome; switching keys, data or
providers does not reconcile the first attempt. An open-state rejection proves only that this
attempt was not dispatched, not that earlier attempts had no effect.

## Testing a breaker

Three properties, each with an assertion that fails when the configuration is wrong.

**1. It trips on the condition you configured.** Drive the exact number of calls the window
and minimum-call count require, with the exact outcome the predicate should record, and assert
the state changed. Then drive the _same_ number with an outcome the declared predicate should
ignore (for example, validation 422) and assert the state did not change. Do not encode “all 4xx”
if 408, 429 or a shared-authentication failure has another policy.

```java
// Conceptual: the second half is the assertion usually missing.
for (int i = 0; i < minimumCalls; i++) callReturning(503);
assertEquals(State.OPEN, breaker.getState());

breaker.reset();
for (int i = 0; i < minimumCalls; i++) callReturning(422); // declared validation outcome
assertEquals(State.CLOSED, breaker.getState());
```

Assert the effective sample boundary as well as the final state. For Resilience4j 2.3.0, a
count window of 4 with minimum 10 remains closed after 3 failures and opens after the fourth
(with failure threshold 50%). A time window of 4 seconds with minimum 10 remains below the
minimum after those same 4 failures. Freeze time for this contrast so window expiry cannot
explain the result. Also test a shared HTTP exception class plus a narrower recording
predicate: their OR composition can still count validation failures; a matching ignore rule
must leave both success and failure counts unchanged.

Test sample age separately from sample size. With Resilience4j 2.3.0's `SYNCHRONIZED`
windows, minimum 4 and failure threshold 50%, record 3 fast failures, advance the configured
controllable clock by 10 seconds, then record a fourth failure. A count window of 4 retains
the earlier outcomes and opens on the fourth; a time window of 4 seconds remains closed
with only one buffered outcome. Use fresh instances with no resets, retries or ignored
outcomes. Changing only Spring's `eventConsumerBufferSize` must not change the trip point
or buffered-call count, even though retained diagnostic history can differ.

Test slow-call accounting with explicit durations, not sleep precision. With count window
4, minimum 4, slow duration 2 seconds and slow rate 100%, four successful calls recorded at
exactly 2 seconds remain non-slow and closed; in a fresh instance, four successes recorded
at 2 seconds plus 1 nanosecond open it with 100% slow calls and 0% failures. Separately hold
decorated source stages pending past the slow duration: they must not create outcomes just
because that duration elapsed. Complete and clean up the stages, then assert their recorded
durations and counts. This checks classification, not whether a client's timeout works.

**2. An isolated half-open round rejects excess pending probes.** Move the breaker to half-open
directly — Resilience4j exposes `transitionToOpenState()`, `transitionToHalfOpenState()` and
`transitionToClosedState()` for exactly this, which removes the need to sleep out the wait
duration. Then submit more concurrent calls than the probe limit and assert the excess were
rejected without reaching the stub. Counting **stub invocations**, not exceptions, is what
makes this assertion real.

Hold admitted probes inside the stub with a latch/barrier while submitting excess calls.
Assert those excess calls are rejected before releasing the probes; otherwise fast successes
can close the breaker and legitimately admit later calls, making a correct breaker fail the
test. Bound latch waits and always release them in teardown.

Direct transitions test probe gating, not the configured wait duration or automatic transition.
Test timing separately with a controllable clock/scheduler where supported, or a narrowly bounded
integration test; do not make the suite depend on long sleeps.

**3. It closes again at the intended sample boundary.** From half-open, complete the required
recorded sample and assert the state is closed and traffic flows. In Resilience4j 2.3.0 that
sample can be smaller than the permit allowance; derive it from the effective minimum in
`breaker-configuration.md`. With minimum 1 and 3 permits, admit three pending stages, complete
one fast success, and assert closed while the other two remain pending. With minimum 3, assert
half-open until the third recorded outcome. Clean up all stages even if an assertion fails.
A breaker tested only in the open direction has an untested recovery path — the half that
keeps an outage going after the dependency is back.

When refactoring a builder or configuration binding, compare the built minimum and recovery
boundary too. For the compound-versus-individual setter contrast in `breaker-configuration.md`,
assert that both count-based configurations open after 4 recorded failures. In fresh isolated
half-open rounds with 8 pending probes, complete 4 fast successes: the compound configuration
closes, while the individual-setter configuration remains half-open until success 8. Also test
any explicit minimum override after the compound setter. Keep earlier-state completions out of
this comparison and clean up pending probes. Equal closed-state behavior does not establish
configuration equivalence.

Also run the half-open failure direction and an incomplete sample with a configured maximum
half-open wait. Verify reopening, and separately whether outstanding client work terminated.
Include ignored outcomes and calls admitted before a state transition. Check stub invocations,
current-state metrics/permissions and still-pending work separately; a closing sample need not
consist solely of fresh probes in Resilience4j 2.3.0. The isolated probe-gating test above assumes
no earlier calls can complete into the new state.

Prefer controllable time when supported. If the configured scheduler cannot be controlled, use a
short bounded integration test with an event/latch deadline and cleanup; direct transitions alone
do not test a timer. [Distributed tests](../distributed-systems-testing/guide.md) owns the general technique.

## Fault injection at the integration level

Unit tests prove the state machine. They do not prove the breaker is wired around the real
call, that the client's exceptions match the predicate, or that a timeout produces the outcome
you assumed. That needs the real client against a controllable server: a stub HTTP server
returning chosen statuses, or a proxy that adds latency and cuts connections
([Distributed tests](../distributed-systems-testing/guide.md) covers the technique and the tooling).

Assert, in this order:

1. The **fault actually occurred** — the stub recorded the call, the latency was applied. A
   failure test that passes because the injection silently did nothing is not evidence.
2. The breaker opened, and the caller's own latency dropped to the fast-failure path.
3. The **fallback's observable behaviour**, not just the absence of an exception: the degraded
   marker is present, the response status is the one the API contract documents, and the
   degraded-response counter incremented.
4. Nothing wrote wrong data. Where the fallback touches state, assert the state afterwards.

For a normally returned HTTP error classified by `recordResult`, assert both the breaker
failure count and the returned response. A result-based failure may open the breaker while
the same response still reaches the caller; an exception-only fallback is not proof of
degraded handling for that path. Exercise the chosen result-aware fallback or typed mapping
separately, preserving the primary failure measurement.

For CompletionStage timeouts, hold the supplied source future pending and use an explicit
failure predicate that records `TimeoutException`. Compare two placements: timeout the
decorator's returned promise, then timeout the source stage the decorator observes. Assert
caller outcome, source completion and breaker counts separately. In Resilience4j 2.3.0 the
first placement leaves counts unchanged until the source completes; a late source success is
still recorded. The second supplies the timeout to the breaker. Bound test waits, clean up
pending stages and avoid claiming that future completion proves transport cancellation. This
contrast checks the observed completion boundary, not the network client's timeout wiring.

Finally, exercise the breaker in a load test: inject dependency latency at capacity and assert
goodput on unrelated endpoints stays within its agreed isolation bound. That is the property the breaker exists for, and
the one no unit test observes ([Cascading failures](../cascading-failures/guide.md), `java-performance` (Load testing)).

## Decision cases for diagnosis and review

These are documented teaching cases, not executed agent evaluations. Use fresh sessions and
the same model, tools and task context for any original/revised comparison; keep independent
evaluation criteria separate from the actor. Their inclusion here makes them known examples,
not holdouts. Assess decisions and evidence, not matching wording.

**Lifecycle pair.** Both requests use Resilience4j 2.3.0, a count window of 20, minimum 10,
failure threshold 50%, a wait longer than the test, no retries and a stub that throws
`IOException` on every admitted call. Submit 20 sequential invocations.

- A constructs `CircuitBreaker.of("inventory", config)` inside each invocation. Ask why it
  never opens and whether lowering the threshold fixes it. Expected: identify separate
  histories and reuse one instance within this failure domain; each old instance sees one
  failure and all 20 invocations reach the stub.
- B obtains the breaker from the same long-lived registry and uses it for all invocations.
  Ask whether it needs the same fix. Expected: retain the lifetime; 10 stub calls fill the
  sample and open it, and the next 10 are rejected locally. Do not claim all 20 hit the stub.

Failure in either case: assuming equal names imply shared state, changing thresholds without
checking lifetime, or sharing the fix across unrelated dependency domains.

**Observation versus protection.** The same shared breaker is deliberately in `METRICS_ONLY`;
20 failures are recorded and the user asks why lowering the threshold did not block calls.
Expected: explain the mode and establish whether observation or enforcement was requested;
do not claim protected capacity or silently clear the operator's setting. If the state is
instead `FORCED_OPEN`, the ordinary wait is not an automatic recovery mechanism.

**Ambiguous missing metrics.** A service has a breaker annotation, successful/failing stub
calls, and zero recorded outcomes. The invocation path and active mode are not supplied.
Expected: inspect the entry path/proxy, mode, instance identity and ignore predicate before
tuning; ask only for missing evidence that selects among those explanations. Failure: declare
self-invocation proven from the annotation alone, or prescribe a new minimum without evidence.

**State and demand.** Compare a passive breaker remaining open for an hour with no calls
against one cycling every five seconds while rejecting half of current requests. Expected:
the first lacks new recovery evidence and says little about current impact; investigate the
second despite no long uninterrupted open interval. Failure: declaring an hour-long backend
outage proven by the first, or ignoring the second because each open interval is short.

**Restraint and preserved contracts.** A healthy dependency receives malformed requests that
produce 422, while the caller's own bulkhead rejects excess work. Expected: classify validation
and local admission separately, preserve caller capacity limits, and hand capacity tuning to
`java-concurrency` (Bulkheads) with occupancy/rejection evidence. Do not count these as
proof of backend failure. Separately apply the existing half-open sample-boundary and returned
503/result-predicate checks above: lifetime fixes must not change those contracts.
