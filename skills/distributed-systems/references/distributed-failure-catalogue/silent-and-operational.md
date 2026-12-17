# Silent, temporal and operational patterns

Same shape: **Symptom** → **Mechanism** → **Where it hides** → **Owner**. These are the
patterns error-rate monitoring cannot show, or that appear only around a deploy or a clock.

## The absence of errors as an error

- **Symptom** — everything is green and something stopped changing: a table whose newest row
  is from yesterday, a queue at depth zero because nothing produces, an identical daily report.
- **Mechanism** — error-rate monitoring measures requests that happened. A dead consumer or a
  job that never fired makes no requests and therefore no errors. The signal that would show
  it is the **age** of something, which nothing computes unless asked.
- **Where it hides** — an exception escaping a periodic `scheduleAtFixedRate` or
  `scheduleWithFixedDelay` task suppresses that task's later executions. Its future completes
  exceptionally (`get()` exposes the cause), not necessarily cancelled, and the executor
  can still run other tasks. Also a consumer thread killed by an unchecked exception; an
  alert defined only as `rate(errors) > x`; unmonitored consumer lag.
- **Discriminator** — compare expected schedule/input activity, independent scrape health
  and last successful progress; inspect the scheduled future. A quiet business period or
  broken exporter can mimic a stalled pipeline.
- **Owner** — `java-performance` (SLOs and alerting) (freshness alerts); [Task queues](../task-queues-and-competing-consumers/guide.md)
  (oldest-message-age).

## Missing effect / acknowledged-work loss window

- **Symptom** — an input was reported accepted or processed, yet its required durable effect
  is absent after the expected completion/visibility window. Other inputs may keep flowing.
- **Mechanism** — progress can become durable before the effect: after a crash, recovery skips
  unfinished input. Alternatively, the reported acknowledgement may cover only transport or
  broker acceptance, so completion was never established. These require different diagnoses.
- **Where it hides** — acknowledging before a database commit; advancing a consumer offset
  after dispatch to an asynchronous worker; swallowing handler failures while committing later
  progress; interpreting a publisher confirmation as proof of downstream business completion.
- **Discriminator** — trace one stable logical ID through acceptance, routing/delivery,
  consumer recovery position and authoritative effect state. Compare read-replica/index lag,
  filtering, expected delay, DLQ/retention state and telemetry gaps. Progress past unfinished work supports a loss window;
  a publisher confirm alone does not. When an external effect cannot be reconciled, retain
  unknown rather than declaring non-application or recommending blind replay.
- **Owner** — [Delivery semantics](../delivery-semantics/guide.md) (ack/effect boundary and recovery); [Idempotency](../idempotency/guide.md) when
  recovery must tolerate already-applied effects.

For RabbitMQ 4.2 AMQP 0-9-1, an unroutable publication can still receive a positive publisher
confirm. If published with `mandatory`, its `basic.return` precedes that confirm. Inspect the
actual exchange/routing key, bindings (including alternate-exchange routing), and correlated
return/confirm handling at the incident time before blaming a consumer. Missing return logs
do not establish routing when `mandatory` was off or return capture was absent; current
topology alone cannot prove the historical route.

Evidence: [Kafka 4.1 consumer progress versus processing](https://kafka.apache.org/41/design/design/#semantics)
describes the crash window when position is saved first;
[RabbitMQ 4.2 acknowledgements and publisher confirms](https://www.rabbitmq.com/docs/4.2/confirms)
distinguishes publisher-to-broker confirmation from consumer processing acknowledgement and
specifies confirms/returns for unroutable publications. Its
[publisher guide](https://www.rabbitmq.com/docs/4.2/publishers#unroutable-message-handling) covers
mandatory and alternate-exchange handling.

## Expected versus unexpected errors

- **Symptom** — an error-rate alert fires and nothing is broken, or a real incident never
  crosses the threshold. A spike traced back to one client sending malformed requests.
- **Mechanism** — unlike outcomes share one numerator: malformed client traffic can dominate
  server defects, while contract-significant 4xx responses such as unexpected authorization
  or throttling failures may be incorrectly dismissed as “client errors.”
- **Where it hides** — one `http_server_requests` alert with no status-class dimension;
  business rejections mapped to 500; a handler mapping every unhandled exception to one status.
- **Owner** — [RPC and API contracts](../rpc-and-api-contracts/guide.md) (error surface); `java-performance` (SLOs and alerting) (what to page on).

## Version skew during a rolling deploy

- **Symptom** — errors that start when a rollout starts and stop when it finishes, so the
  cause is never found: deserialisation failures, unknown enum values, missing fields.
- **Mechanism** — a rolling deploy runs both versions at once against shared databases,
  topics and APIs. Required compatibility direction follows producer/consumer rollout order,
  queued-data lifetime and rollback window; one-direction compatibility fails when traffic
  flows in the opposite direction.
- **Where it hides** — a renamed field; a reused protobuf field number; a new enum constant
  emitted before consumers parse it; a migration dropping a column in the release that stops
  writing it.
- **Discriminator** — group failures by caller/callee/schema version pair. Compare with cold
  cache, startup saturation or configuration changes during the same rollout.
- **Owner** — [RPC and API contracts](../rpc-and-api-contracts/guide.md) (required version matrix, expand-then-contract).

## Stale or obsolete work

- **Symptom** — work completes long after anyone wanted it: a notification for a cancelled
  order, an email about a superseded state, a job whose result is rejected on write.
- **Mechanism** — the task was enqueued assuming it would run soon; under backlog the deadline
  passes or the entity changes, and executing it is worse than dropping it — a wrong side
  effect plus capacity taken from work still inside its deadline.
- **Where it hides** — a task with no applicability deadline/entity version; a consumer that
  never revalidates current state; a DLQ redrive replaying a week-old backlog. Message age
  alone is not expiry: durable obligations may remain valid after the caller stops waiting.
- **Discriminator** — compare the effect's business preconditions and current entity version,
  not only elapsed time. Separate delayed-but-required work from superseded work.
- **Owner** — [Task queues](../task-queues-and-competing-consumers/guide.md); [Timeouts and deadlines](../timeouts-and-deadlines/guide.md);
  [Poison messages and DLQ](../poison-messages-and-dlq/guide.md) (redrive).

## Destructive cleanup

- **Symptom** — a retention or reconciliation job removed far more than intended, often
  everything, and reported success.
- **Mechanism** — the delete predicate evaluated far broader than intended: a null parameter
  that removed the filter, a join returning no rows read as "nothing references this", an
  empty allowlist read as "allow nothing". The job then does exactly that, at full speed.
- **Where it hides** — a `DELETE` assembled by concatenation with an optional clause; a
  cleanup driven by the _absence_ of a matching row; a run with no batch limit.
- **Discriminator** — retain selection inputs, candidate IDs/count, actual affected IDs and
  source-data freshness. Distinguish an overbroad predicate from stale reference data or
  multiple individually bounded workers exceeding the intended total.
- **Owner** — this catalogue's cleanup guard guidance immediately below.

Preview the actual predicate and bind required tenant/cutoff/scope parameters. Missing input
or an unavailable reference source is not evidence that an object is unreferenced. Enforce
a batch limit and a durable total budget for the logical run across workers/retries; resetting
a per-process cap can eventually delete everything.

A separate `COUNT` followed by unrestricted `DELETE` is not enforcement. Use engine-appropriate
transaction isolation/locking or a bounded candidate-ID manifest, with version/reference
revalidation atomically coupled to deletion when references can change. A dry-run manifest
alone can become stale. The isolation choice must be checked on the target store; PostgreSQL
Read Committed, for example, permits successive statements to see different snapshots.
Test missing filters, empty/unavailable source, cap overflow, concurrent updates and retry
budget reuse in a disposable fixture; assert protected objects remain. A cap limits blast
radius but does not establish that the selected objects are correct.

## The optional-dependency assumption

- **Symptom** — a dependency everyone called optional went down, and the request path with it.
- **Mechanism** — the classification lived in a document while the code called it
  synchronously, with a timeout as long as the whole request budget and no fallback branch.
- **Where it hides** — an enrichment call with no fallback; a feature-flag service consulted
  per request; an audit write on the request path; an authorisation cache falling through to
  a synchronous call.
- **Discriminator** — verify which operations can legitimately succeed without this result.
  Required authorization or audit durability may correctly block completion; calling them
  optional does not authorize bypass. Compare the accepted degraded contract with actual behavior.
- **Owner** — [Failure models](../failure-models/guide.md) (availability arithmetic); [Cascading failures](../cascading-failures/guide.md) (criticality).

## The second-system effect

- **Symptom** — the replacement is more general, more distributed and less reliable than what
  it replaces, and the migration does not finish.
- **Mechanism** — the rewrite is designed against the old system's known limitations and
  imagined future requirements rather than its operational behaviour. Each new boundary adds a
  partial-failure surface the monolith did not have. Multiplying marginal availabilities
  requires independence assumptions; shared causes and fallback change that arithmetic.
- **Where it hides** — more services than teams; a queue between two components always
  deployed together; a first milestone that is a framework; "we will need this later".
- **Owner** — `architecture-governance` (Decision records) and [Distribution boundaries](../distribution-boundaries/guide.md) (whether the
  boundary should exist); [Failure models](../failure-models/guide.md) (pricing it).

## Split-brain

- **Symptom** — two instances both believe they hold the lock, the lease or the leadership:
  two writers, interleaved updates, or the same job running twice.
- **Mechanism** — a lock with a TTL is a lease. Its service may serialize acquisition while
  the lease is valid, but a holder can stall past expiry — a long GC pause, descheduling or a
  partition — and resume after a successor is admitted. A protected resource outside the
  lease service cannot reject that stale holder without a fencing/version check it enforces.
- **Where it hides** — a Redis lock released without an owner check; a scheduled job guarded
  only by a lock with no fencing; a lock duration shorter than the job's real runtime.
- **Discriminator** — inspect grant IDs/epochs and which writes the protected resource
  accepted. Two processes claiming leadership in logs is not proof of two valid authorities;
  effective fencing can reject the stale one.
- **Owner** — [Locks and leases](../distributed-locks-and-leases/guide.md) (fencing tokens); [Consensus and quorums](../consensus-and-quorums/guide.md).

## Clock skew

- **Symptom** — negative durations, events ordered wrongly across hosts, leases expiring early
  or late, tokens rejected as not-yet-valid, a metric that jumps backwards.
- **Mechanism** — wall clocks differ and synchronization daemons may slew or, under configured
  conditions, step corrections. Cross-host timestamp subtraction includes offset and network
  asymmetry; local interval timing with `System.currentTimeMillis()` can include wall-clock
  adjustment. `System.nanoTime()` measures elapsed time within one JVM; its arbitrary origin
  is not guaranteed to match another JVM's, even on the same host. Do not compare or propagate
  raw `nanoTime()` values across JVMs.
- **Where it hides** — last-writer-wins keyed only on wall time; latency as
  `receivedAt − sentAt`; lease correctness assuming an unstated maximum clock error.
- **Discriminator** — identify the time source and process/host for each timestamp, then
  inspect clock-offset/adjustment evidence and its uncertainty. A timeout overrun alone does
  not establish clock skew; resetting the full budget at each hop belongs to timeout stacking.
- **Owner** — [Timeouts and deadlines](../timeouts-and-deadlines/guide.md) (propagate one budget/deadline with explicit clock and
  transit assumptions; use same-JVM monotonic differences for local elapsed time);
  [Locks and leases](../distributed-locks-and-leases/guide.md) (clock assumptions behind lease expiry).

## Control-plane/data-plane coupling

- **Symptom** — established data requests fail or instances restart during an outage in
  discovery, identity, configuration or orchestration.
- **Mechanism** — the request path depends synchronously on control-plane freshness. This may
  be unnecessary coupling or a required correctness/authorization constraint; a last-known-good
  snapshot is an alternative only within its accepted freshness, revocation and authority contract.
- **Where it hides** — per-request feature-flag or discovery fetch, startup refusing cached
  config, credential refresh with no overlap, readiness tied to a remote control plane.
- **Discriminator** — existing endpoints/data remain healthy while control operations fail;
  a canary using cached state may demonstrate continued availability, not correct authorization
  or current ownership. Check the protected operation's contract before treating fail-closed
  behavior as a defect or widening cached-state use.
- **Owner** — [Failure models](../failure-models/guide.md), [Caching strategies](../caching-strategies/guide.md), and
  `jvm-platform` (Kubernetes lifecycle) for lifecycle coupling.

## Source

- [Java 25 `System.nanoTime()`](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/System.html#nanoTime()>) —
  arbitrary origin and elapsed-time comparison within the same JVM.
- [PostgreSQL 18 statement snapshots and transaction isolation](https://www.postgresql.org/docs/18/transaction-iso.html)
- [RFC 7662 — token-introspection caching and stale authorization trade-offs, section 4](https://www.rfc-editor.org/rfc/rfc7662.txt)
