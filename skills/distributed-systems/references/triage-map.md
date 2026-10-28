# Triage map

Each entry is a pair of symptoms that look alike and route to different owners, the question that
separates them, and the cheapest evidence that answers it. Use this when candidates compete or
the routing table has no direct match. These are discriminators, not an exhaustive failure catalogue.

## Duplicates appeared

**Separating question:** did the _same_ logical operation happen twice, or did two different
operations both happen?

| Evidence                                             | Route to                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------- |
| Same request id or message id, two side effects      | `idempotency` — verify identity scope and the protected-effect contract   |
| Two different ids, apparently same business intent   | `idempotency` — establish whether the contract treats these as one intent |
| Duplicates cluster at a deploy or a consumer restart | `delivery-semantics`; Kafka confirmed → `kafka-consumers-in-java`         |
| Duplicates cluster at a timeout in the caller's log  | `retries-and-backoff` — inspect attempt history and retry decisions       |
| Duplicates on a queue after slow processing          | `task-queues-and-competing-consumers` — inspect ack/redelivery            |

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
known queued work routes to `task-queues-and-competing-consumers` (or `kafka-consumers-in-java`
for Kafka); an unclear completion contract routes to `rpc-and-api-contracts`. A missing effect
log leaves completion unknown unless its coverage can establish absence.

- Old everywhere, converges later → test replication lag, cached snapshots and delayed
  invalidation; route to `consistency-models` or `caching-strategies` based on the serving path.
- Different per replica or per instance, does not converge → `cache-sharding-and-replication` if a
  cache is involved, otherwise `consistency-models` for the model actually in force.
- The writer cannot read its confirmed completed write → read-your-writes: `consistency-models`.
- Correct stored value overwritten by an older one → inspect the original read/version,
  update path and enforced write precondition. Replayed or reordered messages route to
  `message-ordering-and-partitioning`; stale client read/edit/save across transactions routes
  to `offline-concurrency-control`. A missing version guard does not establish a broker fault.
  [HTTP conditional writes](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1) are one
  example of enforcing the client's original precondition.

## Something is slow

**Separating question:** is the service _working harder_ or _waiting_?

- Low process CPU does not prove “waiting”: inspect off-CPU time, throttling, run queue,
  downstream latency and queue age. Use `littles-law-and-queueing` for queue arithmetic and
  `timeouts-and-deadlines` for unbounded remote waits.
- High CPU in one process → first route to `java-performance`; then determine whether skew,
  retries or serialization from distributed traffic created the load.
- Slow only for some keys or tenants → compare work/input size, query plans and placement;
  demonstrated partition skew routes to `hot-partitions-and-rebalancing`.
- Slow only on fan-out requests, fine on simple ones → `scatter-gather` (max-of-N).
- Slow and spreading across services, error rate rising with it → `cascading-failures`. Time-critical.

## A streaming pipeline falls behind

**Separating question:** which stage owns the delayed progress: source capture, a plain
consumer, or a stateful stream runtime?

Follow a representative change through source commit, capture position, broker record,
consumer/engine progress and sink effect. Compare the same window without treating source
LSNs, broker offsets and checkpoints as interchangeable progress or units.

- WAL/binlog retention, interrupted snapshots or inability to resume a source connector →
  `change-data-capture-operations`; carry the source log range, connector identity and durable
  source progress. An empty broker topic does not establish a consumer fault.
- Source events already present in Kafka, with delayed processing/commits in a plain Java
  consumer → `kafka-consumers-in-java`; carry assignment, poll/handler timing and commit evidence.
- Kafka Streams/Flink checkpoint, state restoration, operator throughput or backpressure →
  `stream-processing-runtime-performance`; carry the engine/version, job graph, state and
  progress evidence. Stage semantics, watermarks and join/window rules still belong to
  `streaming-pipeline-topologies`.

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
`concurrency-limiting-and-bulkheads`; an ingress shedding decision also involves
`rate-limiting-and-load-shedding`. If work and payload sizes remain bounded but retained memory
keeps growing, route to `java-performance` for attribution. An executor's class name, or a
semaphore alone, proves neither overload nor a leak. Missing occupancy data warrants that
capture before prescribing a replacement executor.

## A background job misbehaved

**Separating question:** did it run too many times, not at all, or too late?

- Ran once per replica → verify whether work was intended once fleet-wide or once per replica;
  required role ownership routes to `leader-election`, repeated effects to `idempotency`.
- Did not run and nothing alerted → `slo-and-alerting` for an established freshness-signal gap;
  use `distributed-failure-catalogue` only when the failure mechanism still needs recognition.
- Ran on stale input, or did work nobody wanted any more → separate stale input from expired
  useful work: `consistency-models` owns the read contract, `timeouts-and-deadlines` the useful-work
  deadline. Use `distributed-failure-catalogue` only if the owner remains unclear.
- Two instances did conflicting work → `distributed-locks-and-leases`; distinguish the grant,
  resource claim and protected effect. Check actual resource-side enforcement: possession of a
  fencing token alone proves neither a current grant nor rejection of stale effects.

## A dependency is failing

**Separating question:** is it _down_, _slow_, or _rejecting_?

- Down (fast, definite errors) → `retries-and-backoff` for the policy, `circuit-breakers` if the
  failures are sustained and correlated.
- Slow (timeouts, threads held) → inspect elapsed budgets and actual work lifetime;
  `timeouts-and-deadlines` owns ineffective bounds/cancellation, while
  `concurrency-limiting-and-bulkheads` owns local capacity isolation. A slow response does not
  prove the timeout was missing; breaker choice depends on failure samples and the caller's
  fast-failure contract. A successful fallback is optional; a defined typed error can suffice.
- Rejecting with 429 → inspect the named quota/scope and `Retry-After`; it may be valid
  admission control, quota misconfiguration or unexpected workload. Route to
  `retries-and-backoff` and `rate-limiting-and-load-shedding`.
- Health checks pass but useful work fails → `failure-models`; compare client-visible
  outcomes by endpoint and path before naming a gray-failure mechanism. Route to
  `load-balancing-and-routing` for ejection only when the detector can observe the relevant
  failures and usable alternatives have enough capacity. Successful protocol responses can
  conceal wrong results; ejection does not repair a shared cause. See the detection inputs
  and ejection limits in [Envoy 1.35.3](https://www.envoyproxy.io/docs/envoy/v1.35.3/intro/arch_overview/upstream/outlier).

## Ordering looks broken

**Separating question:** across what scope was ordering ever promised?

Global ordering requires a named serialization mechanism such as one log/partition, sequencer
or consensus order, and it trades availability/throughput. Establish the promised scope first —
`message-ordering-and-partitioning`. If it was per-key and the key was right, inspect parallel
handlers, retries/redrive, producer epochs and gaps before calling the broker unordered.

## Distinguishing mechanisms that can coexist

- "Rate limit or load shed?" — identify quota/fairness policy versus overload protection;
  one or both may be needed, and they are different mechanisms.
  `rate-limiting-and-load-shedding` separates them.
- "Circuit breaker or bulkhead?" — a breaker stops calling a failing dependency; a bulkhead stops
  one dependency consuming all your capacity. Route to `circuit-breakers` and
  `concurrency-limiting-and-bulkheads` respectively. Under a slow dependency, a bulkhead often protects caller capacity while
  a breaker may reduce futile calls; select from measured saturation and the fast-failure contract.
- "Saga or outbox?" — an outbox atomically records a database change and publication intent;
  relay publication can repeat. A saga tracks local transactions, compensation and forward
  recovery; it may use an outbox and can expose intermediate state. `distributed-transactions-and-sagas` decides, and
  `delivery-semantics` owns the outbox itself.
