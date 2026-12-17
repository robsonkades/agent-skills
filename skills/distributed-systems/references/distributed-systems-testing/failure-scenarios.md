# Failure scenarios every distributed component should answer for

Use this as a coverage audit: for each scenario, either point at the test or record the
decision not to have one. Each entry gives what to **inject**, the **invariant** to assert,
and the **wrong assertion** that makes the test pass without proving anything.

## 1. Dependency down

- **Inject** — use a closed port for refusal and a controlled packet DROP for a blackhole.
  Stopping a container alone does not establish which network failure the client observes.
- **Invariant** — the caller returns the contracted outcome within its budget, including a
  fallback only where required. Assert permitted durable/pending state and recovery separately:
  loss of a response need not mean non-application. Observe remaining work and its cleanup bound.
  When the transaction contract requires atomic rollback, assert that strict state invariant at
  its authority; a timeout alone neither proves nor relaxes it.
- **Wrong assertion** — `assertThrows(Exception.class, …)`. It passes whether the caller
  waited 50 ms or 50 s, and says nothing about the state left behind.

## 2. Dependency slow

- **Inject** — latency above the configured timeout on the exercised dependency path. Keep the
  dependency alive when testing a stalled response; verify that the client observes the intended
  delay. A stopped container exercises whichever refusal, reset or detection delay actually occurs.
- **Invariant** — caller latency meets the applicable deadline. Track client cleanup and actual
  protected work separately through their declared bounds; do not release a work permit merely
  because the caller stopped waiting. If a breaker is configured, assert the outcome recording
  required by its predicate and decorator order, not an assumed slow-call event.
- **Wrong assertion** — asserting only that the call eventually returned. Assert the elapsed
  time against the bound and observe release at the resource's actual lifetime boundary.

## 3. Dependency failing intermittently

- **Inject** — controlled per-operation sequences: retryable failure then success, retryable
  then permanent failure, and retryable failures through exhaustion. A seeded failure-rate
  workload can supplement these cases; retain its input and trace.
- **Invariant** — attempts per logical call stay within the retry budget; non-retryable
  failures were not retried at all; the downstream received no more than the multiplier
  allows. Correlate each operation's attempts and outcomes; verify its configured backoff and
  deadline as described in `fault-injection.md`.
- **Wrong assertion** — only overall success rate or aggregate request count. A legal total
  can hide extra attempts on one operation offset by fewer on another ([Retries and backoff](../retries-and-backoff/guide.md)).

## 4. Duplicate delivery

- **Inject** — deliver the same message or request twice: sequentially, and then two copies
  concurrently released by a barrier.
- **Invariant** — exactly one side effect, and both callers receive the documented duplicate
  response (replayed success or an explicit in-progress/conflict result, as the contract permits).
  Delivery is at-least-once; the application is what makes the outcome
  effectively-once ([Idempotency](../idempotency/guide.md), [Delivery semantics](../delivery-semantics/guide.md)).
- **Wrong assertion** — only the sequential case. It passes against `if (exists) return;`
  followed by an insert, which is precisely the shape that duplicates under concurrency.

## 5. Out-of-order delivery

- **Inject** — shuffle the messages within the set whose relative order the design does not
  guarantee, over many seeds.
- **Invariant** — the final state is identical across orders, or is one of an enumerated set
  of legal states. Where a version or timestamp guard exists, assert that a stale update is
  rejected rather than silently applied.
- **Wrong assertion** — testing only the intended order. Derive ordering scope from the actual
  protocol; partitioned brokers often order within a partition, while retries, consumer execution
  and other systems have different guarantees ([Message ordering](../message-ordering-and-partitioning/guide.md)).

## 6. Crash mid-operation

- **Inject** — kill the process or container between the side effect and the acknowledgement,
  and separately between the write and the commit. Prove each boundary was reached and held;
  then kill and restart. Follow the [controlled crash fixture](fault-injection.md#death-mid-flight).
- **Invariant** — within the recovery budget, accepted work and protected effects satisfy the
  declared delivery/commit contract, with no unintended duplicate or lost accepted effect.
  Pending state, locks and leases reach their specified terminal or recoverable condition;
  a crash before commit need not leave a business record ([Failure models](../failure-models/guide.md)).
- **Wrong assertion** — that the service restarts cleanly, or that one row remains when no
  redelivery occurred. Check the interrupted protocol and its protected effects.

## 7. Lease expiry under a stall

- **Inject** — pause the holder's process or container (not kill it) for longer than the lease
  duration, let a second holder acquire, then resume the first.
- **Invariant** — the protected resource preserves the stated business invariant despite a
  stale holder. For fencing, wait until the successor's claim is accepted by the resource, then
  release the stale action and assert rejection. A resource-local conditional transition or an
  explicitly repeat-safe effect may satisfy the contract without a fencing token; assert that
  mechanism's invariant ([Locks and leases](../distributed-locks-and-leases/guide.md)).
- **Wrong assertion** — only that the second holder acquired the lock. That observes a grant,
  not what the first holder is still able to do at the protected resource.

## 8. Rolling deploy with mixed versions

- **Inject** — exercise reader/writer and application/store pairs reachable during the actual
  rollout, rollback and retained-history replay. Include both directions when both can occur;
  a staged rollout can deliberately exclude a pair if that exclusion is verified.
- **Invariant** — required data, effect and response semantics survive each reachable pair,
  including deliberate rejection where the contract requires it. Do not mandate ignoring unknown
  fields or enums. Use [Schema evolution](../schema-evolution-and-compatibility/guide.md) for serialized wire pairs and
  [RPC and API contracts](../rpc-and-api-contracts/guide.md) for API behavior; relational DDL and application/backfill/cutover safety
  require engine behavior and the project's migration conventions/tests as separate evidence.
- **Wrong assertion** — a contract test against the new version alone. It proves the current
  pair agrees, not that the mixed window survives.

## 9. Overload and rejection

- **Inject** — offered load above the configured concurrency limit or queue bound.
- **Invariant** — rejection follows the actual response contract, is counted, and useful work
  stays within the declared degraded-load objective. A flat goodput curve is not universal. Nothing is queued
  without bound ([Admission and shedding](../rate-limiting-and-load-shedding/guide.md), `java-concurrency` (Bulkheads)).
- **Wrong assertion** — that all requests eventually succeeded without observing arrival,
  queue age/size and completion bounds. Eventual success alone does not establish bounded load handling.

## 10. Client-visible consistency during a partition

- **Inject** — partition relevant paths while clients record reads/writes, then heal and observe
  recovery. Include a response lost after an applied write; preserve its indeterminate outcome.
- **Invariant** — the recorded history satisfies the promised consistency model and operation
  scope, with progress checked against the separate availability/recovery contract. For a
  linearizable register with no intervening write, a read invoked after a successful write
  completes cannot return the previous value. An eventual-consistency contract may permit that
  stale read; use its actual convergence/session requirements instead.
- **Wrong assertion** — replicas agree after healing, therefore every earlier read was legal.
  Final state cannot expose every transient violation. Use the history-checking guidance in
  [techniques.md](techniques.md#checking-client-visible-histories), and report missing history or
  inconclusive analysis rather than claiming the consistency guarantee passed.

## Auditing coverage

For each component, fill this in; a blank cell is a decision, not an oversight.

```text
Scenario                    Test?   If not, why the risk is accepted
dependency down
dependency slow
intermittent failure
duplicate delivery
out-of-order delivery
crash mid-operation
lease expiry under a stall
mixed versions
overload
client-visible consistency under partition
```

Two closing rules. **A scenario with no invariant does not need a test yet** — it needs the
invariant written down first, otherwise the test will assert whatever the code currently does.
And **make each test fail once on purpose** — remove the idempotency guard, disable the
fencing check in an isolated test variant — to confirm detection. Never disable production
safeguards merely to validate a test oracle.
