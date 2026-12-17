# Design review

The questions to ask of any component that crosses a process boundary, in an order that makes
each one answerable by the time it is asked. Each routes to the skill that owns the decision.
Select the sections relevant to this component and record answers, unknowns and justified
non-applicability. A missing answer limits the associated guarantee; it need not block
independent review or incident mitigation.

## 1. The boundary and the fault model

- Which boundaries does this cross — process, host, AZ, region, organisation?
- Which fault classes do we tolerate? Is this crash-stop or crash-recovery? → [Failure models](../failure-models/guide.md)
- For every remote call: what happens on the **unknown** outcome, where the request may have been
  applied and we cannot tell? "Retry and hope" is an answer only if the next question is answered.

## 2. Repeat-safety, before anything about retries

- Is each operation naturally idempotent, guarded by state, or does it need a key and a dedup
  store? → [Idempotency](../idempotency/guide.md)
- If a key: what is its source, its scope, and its retention? What does a duplicate return?
- Establish repeat-safety or evidence that the previous attempt could not have applied,
  then decide what is retryable, with what backoff and what budget → [Retries and backoff](../retries-and-backoff/guide.md).
  A response timeout alone does not establish non-application; for HTTP, see
  [RFC 9110 retry semantics](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2).

## 3. Time

- What is the deadline for the whole operation, and how is it propagated to each hop?
  → [Timeouts and deadlines](../timeouts-and-deadlines/guide.md)
- Does every remote call have a bound? Does cancellation actually reach the callee, or does the
  caller just stop waiting?
- Does a configured upper bound on attempts, waits and cleanup fit the caller's deadline?
  Compute known bounds and mark unbounded/unknown work; a latency percentile is not a worst-case guarantee.

## 4. The contract

- What is promised: the operation, the error surface, and which errors are retryable?
  → [RPC and API contracts](../rpc-and-api-contracts/guide.md)
- At which milestone is success acknowledged: acceptance, durable business effect, or visibility
  to the intended reader? Match the producer's acknowledgement point to the consumer's expectation;
  identify evidence of each required milestone before treating an old read as a consistency fault.
  → [RPC and API contracts](../rpc-and-api-contracts/guide.md), [Delivery semantics](../delivery-semantics/guide.md), [Consistency models](../consistency-models/guide.md)
- Which old/new producer-consumer combinations occur during rollout, rollback and retained
  message replay? Record that compatibility matrix and evolution horizon.
- Is the guarantee stated with a scope — at-least-once, per-partition ordering, a named
  consistency model? → [Delivery semantics](../delivery-semantics/guide.md), [Consistency models](../consistency-models/guide.md)

## 5. State and scale

- What in-process state exists, and what breaks at two replicas? → [Stateless services](../stateless-service-design/guide.md)
- Is partitioning actually needed, or is this a cache or a read replica?
  → [Sharding and partitioning](../sharding-and-partitioning/guide.md) (its decision block should be able to say no)
- If partitioned: what is the key, how uniform is it _by traffic_, and what query does it forbid?
- What happens during split/merge/rebalance: who owns writes, how are stale owners fenced, and
  how are copied ranges verified?
- Is there singleton work? Can it be partitioned instead of elected? → [Leader election](../leader-election/guide.md)

## 6. Overload

- What happens at twice the expected load? At ten times?
  → [Admission and shedding](../rate-limiting-and-load-shedding/guide.md)
- Where are active work, waiting tasks and retained bytes bounded? Name the effective admission
  or producer bound, its scope, ownership interval and overload behavior. An unbounded container
  can have bounded occupancy through an enforced external limit; a bounded worker pool alone
  does not bound its backlog. → `java-concurrency` (Bulkheads)
- Where is admission controlled, which work is shed first, and can retries/recovery traffic
  bypass the same budget?
- Which dependencies are required and which are optional, and what is the defined degraded
  behaviour of each optional one? → [Cascading failures](../cascading-failures/guide.md)
- Does a failing dependency stop being called, and is the caller's fast-failure behaviour defined
  and honest? A typed error can protect resources without a successful fallback. → [Circuit breakers](../circuit-breakers/guide.md)

For example, a Java 21+ virtual-thread-per-task executor with demonstrated admission/resource
bounds need not be replaced with a fixed thread pool. Check that waiting requests, fan-out,
retries and retained payloads are covered; a semaphore around active I/O alone does not bound
its waiters. Preserve an adequate arrangement and route missing bounds to their owner. This
follows the [JDK virtual-thread adoption guidance](https://docs.oracle.com/en/java/javase/25/core/virtual-threads.html),
which separates resource limits from thread pooling; it is not authorization to upgrade Java.

## 7. Lifecycle

- If deployed on Kubernetes, which startup/readiness/liveness probes are configured, what
  does each test, and does liveness depend on anything outside the pod?
  → `jvm-platform` (Kubernetes lifecycle)
- On SIGTERM: what drains, in what order, and does the grace period cover it? Include the
  non-HTTP work — consumers, schedulers, executors, leases.
- What does a rolling deploy do to in-flight work and to the leader?
- What is the rollback point after a schema or message change, and which old binaries remain
  capable of reading new durable state?

## 8. Recovery, integrity and trust

- What are RPO and RTO for each state class, and has restore—not only backup—been exercised?
- Which failures are correlated across replicas, zones, credentials, DNS and control planes?
  → [Failure models](../failure-models/guide.md)
- How is silent divergence/corruption detected and reconciled? Name authoritative source,
  invariant/checksum and repair ownership.
- Where are authentication, authorization and tenant boundaries enforced, including async
  consumers and internal service calls? What happens when identity/keys cannot refresh?
  → `java-language` (application security basics)
- Which payload/trace/log fields carry sensitive data, and what retention/deletion obligations
  survive replication, queues, DLQs and backups?

## 9. Observability

- Can one request be followed end to end? → `java-performance` (Distributed tracing), Structured logs
- What is the SLI, measured where the user crosses the boundary? → `java-performance` (SLOs and alerting)
- Is there a signal for **absence** — a consumer that stopped, a job that has not run?
  Route freshness/completion objectives and missing-data behavior to `java-performance` (SLOs and alerting);
  an error rate alone does not establish progress. For example, [batch-job monitoring](https://prometheus.io/docs/practices/instrumentation/#batch-jobs)
  tracks the last successful completion. Use [Failure catalogue](../distributed-failure-catalogue/guide.md) only when the
  underlying failure mechanism remains unclear.
- Has anyone computed the cardinality budget of the new metrics? → `java-performance` (Metrics)

## 10. Proof

- Which of these answers has a test? → [Distributed tests](../distributed-systems-testing/guide.md)
- Select applicable cases from: duplicate delivery, out-of-order delivery, dependency slow, dependency down, crash
  mid-operation, asymmetric network failure, restore/recovery, overload, and a rolling deploy
  with two versions live.
- For each failure test, what invariant is asserted? "No exception" is not an invariant.
- State fixture isolation, stop conditions and recovery checks; mark unexecuted cases explicitly.

## Red flags requiring an owner and evidence before accepting the affected design

- A guarantee asserted without available fault assumptions; reuse established evidence rather
  than requiring a new document solely for this review.
- "Exactly-once" claimed with no boundary named.
- A retry policy with neither established repeat-safety nor evidence of non-application.
- A distributed lock protecting a resource that cannot enforce ownership and whose duplicate
  effect is not survivable.
- Work, backlog or retained bytes can grow without an enforced bound, or a timeout of zero
  means infinite on a path that needs a deadline. Inspect effective behavior, not names alone.
- Sharding proposed with no measured growth curve.
- A liveness probe coupled to an external dependency without evidence that restarting the
  process can repair the condition.
- Backups with no restore drill or unmeasured RPO/RTO.
