# Retry failure modes

Five shapes. Each is given as the mechanism, the code or config that produces it, and the
observation that distinguishes it from the others.

## 1. The retry storm

**Mechanism.** A dependency slows past the caller's timeout. Every caller times out and
retries. The dependency's inbound rate rises by the attempt multiplier exactly while its
capacity is reduced, so more calls time out, so more are retried. The loop sustains itself
after the original trigger is gone: removing the cause does not end the incident, because the
retries are now the cause.

**Signature.** The dependency's inbound attempts per logical call rise while success falls,
with attempt ordinals/backoff visible in traces. Raw inbound rate rising while success falls is
not unique—it can also be overload, fan-out change or attack—so correlate logical operation IDs
and retry policy activation.

**Exit.** If retry load sustains overload, reduce or stop that work. A success-refilled budget
empties after its burst when no successes replenish it; during partial recovery its behavior
depends on the actual refill policy and traffic. Shedding at the dependency
([Admission and shedding](../rate-limiting-and-load-shedding/guide.md)) and breaking the circuit are the other two levers. The
system-level treatment is [Cascading failures](../cascading-failures/guide.md).

## 2. Layered amplification

**Mechanism.** Retry configured at more than one layer multiplies rather than adds.

```
gateway 3 attempts × service 3 attempts × HTTP client 3 attempts = 27 requests
```

**Where it hides.** Additional layers may be outside application code: a service mesh sidecar
with a default retry policy, an SDK with retries enabled by default, or a database driver
reconnecting. Repository configuration alone may not reveal the deployed policy.

**Observation.** Use trace/counter evidence at each hop for matching logical calls when
assessing observed amplification; a configuration review establishes only a configured bound.
A ratio above the layer's `maxAttempts` warrants checking other retry layers, fan-out,
hedges, redirects and mismatched measurement windows/populations; it does not identify the cause alone.

**Fix.** Give one layer ownership of the operation-level retry policy/budget and explicitly
configure transport, proxy, SDK and application attempt counts. A lower transport layer needs
reliable no-effect evidence or an explicit safe replay contract, plus inclusion in the combined
maximum and deadline. Reconnecting alone proves neither condition.

## 3. The non-idempotent write retried after a timeout

**Mechanism.** The caller times out; the request had already been applied; the retry applies
it again. The caller reports a failure and the user is charged twice.

**Code shape.**

```java
// wrong: a timeout is not evidence that nothing happened
catch (HttpTimeoutException e) {
    return http.send(request, handler);      // POST, no idempotency key
}
```

**Observation.** Duplicate business records whose creation timestamps differ by roughly the
client timeout plus one backoff. Timing is a clue, not a unique fingerprint; correlate intent
IDs, attempts and commit/delivery records to distinguish other duplication paths.

**Fix.** A stable idempotency key or equivalent conditional/replay protocol that prevents
duplicate effects (idempotency), or preserve a pending/unknown outcome and reconcile before
retrying. Verify how the same intent's authoritative outcome is recovered, not just deduplicated.

## 4. Retry with no budget during a partial outage

**Mechanism.** Suppose 100 calls are initially split evenly over five instances and one fails.
If each of its 20 failed calls makes two more attempts and both land on healthy instances,
healthy instances receive 120 calls instead of their original 80: **1.5×** load. If retries
can select the failed instance or trigger nested attempts, the distribution differs; calculate
from routing and attempt policy rather than quoting a fixed multiplier.

**Observation.** Healthy instances saturate while the unhealthy one is idle. Per-instance
request rate diverges from the load balancer's intended split.

**Fix.** A retry budget earning 0.1 token per success approaches at most 0.1 retries per
success after its initial burst within that budget scope; this is not universally 1.1× of
offered traffic. Combine it with per-call attempts, deadline, endpoint ejection and shedding.

## 5. Retry that holds a resource

**Mechanism.** The backoff sleep happens inside a transaction, or while a pooled connection
is checked out. Each retrying request holds its resource for `Σ backoff` longer, so the pool
drains at the dependency's failure rate and requests that never touch the failing dependency
start timing out on connection acquisition.

**Code shape.** `@Retryable` and `@Transactional` on the same method with the retry advice
inside; or a retry loop between `getConnection()` and `close()`.

**Observation.** Pool acquisition timeouts on endpoints unrelated to the failing dependency.
The blast radius is wrong for the fault, which is the tell.

**Fix.** Retry above the transaction boundary. Pool sizing under this load is
database-performance (Connection pools); the queueing arithmetic is java-performance (Little’s law).

## What to plot

| Series                                             | Healthy shape               | Incident shape                                                         |
| -------------------------------------------------- | --------------------------- | ---------------------------------------------------------------------- |
| attempts ÷ logical calls                           | ~1.0, flat                  | climbs to `maxAttempts` and plateaus there                             |
| downstream attempts ÷ logical operations           | ~1.0                        | rises while success falls; direct amplification evidence               |
| retry budget rejections per second                 | policy-dependent            | compare rejection rate and useful outcomes with the admitted policy    |
| p99 of the logical call vs p99 of a single attempt | often close without retries | measure separately; percentiles cannot be multiplied or added          |
| duplicate business records per hour                | 0                           | possible after unsafe ambiguous replay; confirm intent/effect evidence |

Record raw counters and derive **attempts per logical call** over matching scopes/windows.
Keep absolute offered rate, outstanding attempts and unknown outcomes too; ratios alone can
hide low volume or traffic collapse. Latency sums apply to a particular sequential call's
attempts/delays, not to separate p99 values.
The local `maxAttempts` plateau assumes the same bounded cohort and no hidden attempts or
fan-out. Budget rejection can be intended admission behavior; alert when it signals a material
dependency or user-outcome problem, not merely because the counter is nonzero.

## Proving the policy before production

Choose checks for the changed policy or unresolved claim, reusing adequate existing evidence.
A narrow source/arithmetic explanation or supported no-change review need not create a proxy,
induce an outage or run every scenario. The following are validation options, not executed results.

- **Configuration test, no network.** Bound the sequential schedule with
  `Σ(attempt timeouts) + Σ(backoff) + cleanup/response reserve ≤ caller budget`,
  or verify that remaining-deadline admission/clipping enforces a smaller bound and refuses
  waits/attempts that cannot fit. Include proxy/SDK/transport layers, one budget owner and
  explicit hidden defaults; nominal maxima need not all run before the deadline stops them.
- **Fault injection.** A proxy in front of the dependency (Testcontainers with a latency or
  connection-cut toxic) driven to a fixed failure rate. Assert the dependency's observed
  request count stays within the budget multiplier — that is the amplification bound made
  falsifiable.
- **Duplicate detection.** Run the ambiguous path deliberately: inject a timeout _after_ the
  server has committed, then assert exactly one business record exists. This is the test that
  challenges the actual duplicate-prevention/reconciliation contract; a key's presence alone
  does not establish it.
- **Server guidance and cancellation.** Exercise valid/invalid `Retry-After`, a delay beyond
  remaining deadline, interruption during sleep, response streaming and breaker-open results.
  Include an ambiguous result with safe replay and valid advice: preserve the server minimum,
  and retain the unknown outcome when the wait cannot fit or admission rejects another attempt.
  Confirm expired/pre-interrupted entry starts zero attempts and physical work is still counted
  after caller timeout until it actually finishes. Validate unknown outcomes survive budget exhaustion.
- **Statistical jitter.** With a deterministic random source in unit tests verify range and
  saturation/overflow; at fleet scale inspect retry-arrival histograms for synchronization.
- **Request replay and response cleanup.** Repeat publication/attempts against a fresh stable
  source and an exhausted or changing source; compare the complete intended payload, not just
  the intent key. Exercise an error response whose body stalls or exceeds the drain limit;
  verify cleanup before backoff/new attempts without an unbounded read. Keep cancellation and
  actual-completion accounting separate.

## Troubleshooting path

```text
Dependency success falls
  ↓ compare logical calls with attempt ordinals at every hop
Attempt ratio rises?
  ├─ no → organic load/capacity or fan-out change
  └─ yes → identify owning and hidden retry layers
             ↓ classify outcomes and unknown writes
             ↓ inspect budget tokens, deadline exhaustion, jitter distribution
             ↓ disable/amend retries, shed load, validate recovery and duplicates
```
