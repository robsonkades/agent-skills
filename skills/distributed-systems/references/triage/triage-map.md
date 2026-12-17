# Triage map

Each entry is a pair of symptoms that look alike and route to different owners, the question that
separates them, and the cheapest evidence that answers it. Use this when candidates compete or
the routing table has no direct match. These are discriminators, not an exhaustive failure catalogue.

## Duplicates appeared

**Separating question:** did the _same_ logical operation happen twice, or did two different
operations both happen?

| Evidence                                             | Route to                                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Same request id or message id, two side effects      | [Idempotency](../idempotency/guide.md) — verify identity scope and the protected-effect contract                               |
| Two different ids, apparently same business intent   | [Idempotency](../idempotency/guide.md) — establish whether the contract treats these as one intent                             |
| Duplicates cluster at a deploy or a consumer restart | [Delivery semantics](../delivery-semantics/guide.md); Kafka confirmed → [Kafka consumers](../kafka-consumers-in-java/guide.md) |
| Duplicates cluster at a timeout in the caller's log  | [Retries and backoff](../retries-and-backoff/guide.md) — inspect attempt history and retry decisions                           |
| Duplicates on a queue after slow processing          | [Task queues](../task-queues-and-competing-consumers/guide.md) — inspect ack/redelivery                                        |

Start with a duplicate's business identity, durable effects, attempt IDs and ack/progress
history across the full retry/lease window. Timestamps alone do not establish one intent or
causal ordering across hosts; log duplication can also mimic duplicate business effects.
Lease expiry is a candidate only where the queue uses that model; slow processing alone does
not establish it.

## The data is wrong or stale

**Separating question:** has the relevant write completed, is an old value being served,
do readers disagree, or did a stale write replace the authoritative value?

Read the response/acknowledgement contract and correlate the operation's progress or durable
effect with the serving path. [HTTP 202](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3)
establishes acceptance, not completed processing. Likewise,
[RabbitMQ 4.2 publisher confirms](https://www.rabbitmq.com/docs/4.2/confirms#are-publisher-confirms-related-to-consumer-delivery-acknowledgements)
do not establish consumer processing. Neither alone proves the business value was written.
If only acceptance is established, inspect application progress before diagnosing stale reads:
known queued work routes to [Task queues](../task-queues-and-competing-consumers/guide.md) (or [Kafka consumers](../kafka-consumers-in-java/guide.md)
for Kafka); an unclear completion contract routes to [RPC and API contracts](../rpc-and-api-contracts/guide.md). A missing effect
log leaves completion unknown unless its coverage can establish absence.

- Old everywhere, converges later → test replication lag, cached snapshots and delayed
  invalidation; route to [Consistency models](../consistency-models/guide.md) or [Caching strategies](../caching-strategies/guide.md) based on the serving path.
- Different per replica or per instance, does not converge → [Cache topology](../cache-sharding-and-replication/guide.md) if a
  cache is involved, otherwise [Consistency models](../consistency-models/guide.md) for the model actually in force.
- The writer cannot read its confirmed completed write → read-your-writes: [Consistency models](../consistency-models/guide.md).
- Correct stored value overwritten by an older one → inspect the original read/version,
  update path and enforced write precondition. Replayed or reordered messages route to
  [Message ordering](../message-ordering-and-partitioning/guide.md); stale client read/edit/save across transactions routes
  to `enterprise-application-architecture` (Offline concurrency). A missing version guard does not establish a broker fault.
  [HTTP conditional writes](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1) are one
  example of enforcing the client's original precondition.

## Something is slow

**Separating question:** is the service _working harder_ or _waiting_?

- Low process CPU does not prove “waiting”: inspect off-CPU time, throttling, run queue,
  downstream latency and queue age. Use `java-performance` (Little’s law) for queue arithmetic and
  [Timeouts and deadlines](../timeouts-and-deadlines/guide.md) for unbounded remote waits.
- High CPU in one process → first route to `java-performance`; then determine whether skew,
  retries or serialization from distributed traffic created the load.
- Slow only for some keys or tenants → compare work/input size, query plans and placement;
  demonstrated partition skew routes to [Hot partitions](../hot-partitions-and-rebalancing/guide.md).
- Slow only on fan-out requests, fine on simple ones → [Scatter-gather](../scatter-gather/guide.md) (max-of-N).
- Slow and spreading across services, error rate rising with it → [Cascading failures](../cascading-failures/guide.md). Time-critical.

## A streaming pipeline falls behind

**Separating question:** which stage owns the delayed progress: source capture, a plain
consumer, or a stateful stream runtime?

Follow a representative change through source commit, capture position, broker record,
consumer/engine progress and sink effect. Compare the same window without treating source
LSNs, broker offsets and checkpoints as interchangeable progress or units.

- WAL/binlog retention, interrupted snapshots or inability to resume a source connector →
  `database-performance` (Change data capture); carry the source log range, connector identity and durable
  source progress. An empty broker topic does not establish a consumer fault.
- Source events already present in Kafka, with delayed processing/commits in a plain Java
  consumer → [Kafka consumers](../kafka-consumers-in-java/guide.md); carry assignment, poll/handler timing and commit evidence.
- Kafka Streams/Flink checkpoint, state restoration, operator throughput or backpressure →
  [Stream performance](../stream-processing-runtime-performance/guide.md); carry the engine/version, job graph, state and
  progress evidence. Stage semantics, watermarks and join/window rules still belong to
  [Stream topologies](../streaming-pipeline-topologies/guide.md).

Identify who stores and restores progress before proposing a reset. For example,
[Debezium 3.3 storage](https://debezium.io/documentation/reference/3.3/configuration/storage.html)
depends on its hosting runtime, while [Flink 2.0 checkpoints](https://nightlies.apache.org/flink/flink-docs-release-2.0/docs/ops/state/checkpoints/)
recover state with corresponding stream positions. Kafka transport alone does not make either
a plain consumer-offset problem. For embedded CDC, carry both source-history coverage and
engine checkpoint ownership; preserve that recovery state while the responsible specialists
resolve the boundary. Missing stage evidence warrants a provisional route and targeted capture.

## Memory grows with admitted work

**Separating question:** is live work accumulating, or is memory retained after that work ends?

Compare accepted/completed work, pending futures/queue age and retained bytes over the same window.
Unbounded waiting or fan-out despite bounded active calls routes to
`java-concurrency` (Bulkheads); an ingress shedding decision also involves
[Admission and shedding](../rate-limiting-and-load-shedding/guide.md). If work and payload sizes remain bounded but retained memory
keeps growing, route to `java-performance` for attribution. An executor's class name, or a
semaphore alone, proves neither overload nor a leak. Missing occupancy data warrants that
capture before prescribing a replacement executor.

## A background job misbehaved

**Separating question:** did it run too many times, not at all, or too late?

- Ran once per replica → verify whether work was intended once fleet-wide or once per replica;
  required role ownership routes to [Leader election](../leader-election/guide.md), repeated effects to [Idempotency](../idempotency/guide.md).
- Did not run and nothing alerted → `java-performance` (SLOs and alerting) for an established freshness-signal gap;
  use [Failure catalogue](../distributed-failure-catalogue/guide.md) only when the failure mechanism still needs recognition.
- Ran on stale input, or did work nobody wanted any more → separate stale input from expired
  useful work: [Consistency models](../consistency-models/guide.md) owns the read contract, [Timeouts and deadlines](../timeouts-and-deadlines/guide.md) the useful-work
  deadline. Use [Failure catalogue](../distributed-failure-catalogue/guide.md) only if the owner remains unclear.
- Two instances did conflicting work → [Locks and leases](../distributed-locks-and-leases/guide.md); distinguish the grant,
  resource claim and protected effect. Check actual resource-side enforcement: possession of a
  fencing token alone proves neither a current grant nor rejection of stale effects.

## A dependency is failing

**Separating question:** is it _down_, _slow_, or _rejecting_?

- Down (fast, definite errors) → [Retries and backoff](../retries-and-backoff/guide.md) for the policy, [Circuit breakers](../circuit-breakers/guide.md) if the
  failures are sustained and correlated.
- Slow (timeouts, threads held) → inspect elapsed budgets and actual work lifetime;
  [Timeouts and deadlines](../timeouts-and-deadlines/guide.md) owns ineffective bounds/cancellation, while
  `java-concurrency` (Bulkheads) owns local capacity isolation. A slow response does not
  prove the timeout was missing; breaker choice depends on failure samples and the caller's
  fast-failure contract. A successful fallback is optional; a defined typed error can suffice.
- Rejecting with 429 → inspect the named quota/scope and `Retry-After`; it may be valid
  admission control, quota misconfiguration or unexpected workload. Route to
  [Retries and backoff](../retries-and-backoff/guide.md) and [Admission and shedding](../rate-limiting-and-load-shedding/guide.md).
- Health checks pass but useful work fails → [Failure models](../failure-models/guide.md); compare client-visible
  outcomes by endpoint and path before naming a gray-failure mechanism. Route to
  [Load balancing](../load-balancing-and-routing/guide.md) for ejection only when the detector can observe the relevant
  failures and usable alternatives have enough capacity. Successful protocol responses can
  conceal wrong results; ejection does not repair a shared cause. See the detection inputs
  and ejection limits in [Envoy 1.35.3](https://www.envoyproxy.io/docs/envoy/v1.35.3/intro/arch_overview/upstream/outlier).

## Ordering looks broken

**Separating question:** across what scope was ordering ever promised?

Global ordering requires a named serialization mechanism such as one log/partition, sequencer
or consensus order, and it trades availability/throughput. Establish the promised scope first —
[Message ordering](../message-ordering-and-partitioning/guide.md). If it was per-key and the key was right, inspect parallel
handlers, retries/redrive, producer epochs and gaps before calling the broker unordered.

## Distinguishing mechanisms that can coexist

- "Rate limit or load shed?" — identify quota/fairness policy versus overload protection;
  one or both may be needed, and they are different mechanisms.
  [Admission and shedding](../rate-limiting-and-load-shedding/guide.md) separates them.
- "Circuit breaker or bulkhead?" — a breaker stops calling a failing dependency; a bulkhead stops
  one dependency consuming all your capacity. Route to [Circuit breakers](../circuit-breakers/guide.md) and
  `java-concurrency` (Bulkheads) respectively. Under a slow dependency, a bulkhead often protects caller capacity while
  a breaker may reduce futile calls; select from measured saturation and the fast-failure contract.
- "Saga or outbox?" — an outbox atomically records a database change and publication intent;
  relay publication can repeat. A saga tracks local transactions, compensation and forward
  recovery; it may use an outbox and can expose intermediate state. [Transactions and sagas](../distributed-transactions-and-sagas/guide.md) decides, and
  [Delivery semantics](../delivery-semantics/guide.md) owns the outbox itself.
