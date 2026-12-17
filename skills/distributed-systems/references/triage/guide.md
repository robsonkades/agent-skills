# Distributed Systems

## Purpose

Classify a cross-process design question or symptom when its owner is unclear. Use the available
evidence and only the questions that separate the candidates, then follow the guide that
owns the decision. An already established question can go directly to its owner.

Use the local guides for distributed behavior. External skills are optional for adjacent decisions.

The failure this prevents is the answer given at the wrong altitude — debating retry policy for
an operation nobody has established is idempotent, tuning a consumer whose real problem is that
the partition key was wrong, or adding a distributed lock to a system that needed a conditional
write. In a distributed system the expensive mistakes are made at design time and discovered at
3am, so the routing matters more here than the depth.

## Workflow

This router has no Java language minimum. Before a specialist implementation, inspect the
project runtime/toolchain, resolved clients/frameworks and deployed broker/store versions;
the specialist's compatibility contract applies. Routing does not authorize upgrades.

Reuse the request, repository, incident packet and prior decisions before asking for context.
Ask only unresolved questions that change the route, evidence collection or recovery decision.
During an incident, preserve the existing action authority and recovery deadline; do not delay
already authorized mitigation to complete intake or a design checklist.

1. **Say which boundary is crossed.** Process, host, availability zone, region, or an
   organisational boundary. The answer changes the fault model, the latency budget and who can be
   trusted. Missing details permit a provisional route, not an unsupported guarantee.
   When completion or write visibility is disputed, follow one operation through its acknowledgement,
   durable business effect and consumer read path using the contract, handler and available
   operation evidence. An earlier success does not establish every later milestone.
2. **Record the known fault assumptions and gaps.** Use [Failure models](../failure-models/guide.md) when choosing a
   guarantee or when unknown outcomes are central. During an incident, do not delay a clear
   specialist handoff until a complete fault model has been written.
3. **Route from the table below.** If candidates compete or the symptom has no direct match,
   use `references/triage/triage-map.md` for a separating question. Keep the route provisional if
   the available evidence cannot distinguish owners; do not force a familiar diagnosis.
4. **For a design or review rather than an incident**, select relevant sections from
   `references/triage/design-review.md`; use their order where later decisions depend on earlier ones.
5. **Follow the selected guide.** Carry the evidence into its workflow and checks.
6. **During an incident, use the catalogue only if the owner remains unclear.** Treat names
   from [Failure catalogue](../distributed-failure-catalogue/guide.md) as hypotheses requiring discriminating evidence;
   otherwise go directly to the owner with the observed symptoms and uncertainty.

## The routing table

| Question or symptom                                     | Guide or external skill                                                      |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Which faults do we tolerate? What does a timeout mean?  | [Failure models](../failure-models/guide.md)                                 |
| Will duplicates arrive, and where do they come from?    | [Delivery semantics](../delivery-semantics/guide.md)                         |
| Is this operation safe to apply twice?                  | [Idempotency](../idempotency/guide.md)                                       |
| What may a reader observe after a write?                | [Consistency models](../consistency-models/guide.md)                         |
| How long may this call take, and who cancels it?        | [Timeouts and deadlines](../timeouts-and-deadlines/guide.md)                 |
| Should this failure be retried, and how many times?     | [Retries and backoff](../retries-and-backoff/guide.md)                       |
| What do we promise callers, and how does it change?     | [RPC and API contracts](../rpc-and-api-contracts/guide.md)                   |
| Wire schemas for event/CDC rollout and replay?          | [Schema evolution](../schema-evolution-and-compatibility/guide.md)           |
| Probes, graceful shutdown, 502s during a deploy         | `jvm-platform` (Kubernetes lifecycle)                                        |
| Add a capability to a container I cannot modify         | `jvm-platform` (Sidecars)                                                    |
| Mediate outbound calls, split traffic, route by shard   | `jvm-platform` (Ambassador)                                                  |
| Normalise the logs, metrics or health a service emits   | `jvm-platform` (Adapter sidecar)                                             |
| Can this service be replicated at all?                  | [Stateless services](../stateless-service-design/guide.md)                   |
| How does a request reach a replica?                     | [Load balancing](../load-balancing-and-routing/guide.md)                     |
| Too much traffic, or more than we can serve             | [Admission and shedding](../rate-limiting-and-load-shedding/guide.md)        |
| One dependency exhausts a JVM's shared capacity         | `java-concurrency` (Bulkheads)                                               |
| Should this data be split across owners?                | [Sharding and partitioning](../sharding-and-partitioning/guide.md)           |
| Which key belongs to which node?                        | [Consistent hashing](../consistent-hashing/guide.md)                         |
| One shard is hot while the rest are idle                | [Hot partitions](../hot-partitions-and-rebalancing/guide.md)                 |
| Sharding or replicating a cache                         | [Cache topology](../cache-sharding-and-replication/guide.md)                 |
| One request must fan out to many workers                | [Scatter-gather](../scatter-gather/guide.md)                                 |
| Publish facts, or call the service directly?            | [Event-driven architecture](../event-driven-architecture/guide.md)           |
| Is a process boundary justified at all?                 | [Distribution boundaries](../distribution-boundaries/guide.md)               |
| Should state be cached, and who owns freshness?         | [Caching strategies](../caching-strategies/guide.md)                         |
| Persist current state or an event history?              | [Event sourcing](../event-sourcing/guide.md)                                 |
| Where should session state live?                        | [Session state](../session-state-strategies/guide.md)                        |
| Does order matter, and over what scope?                 | [Message ordering](../message-ordering-and-partitioning/guide.md)            |
| Distribute work to a pool of interchangeable workers    | [Task queues](../task-queues-and-competing-consumers/guide.md)               |
| A message that can never succeed                        | [Poison messages and DLQ](../poison-messages-and-dlq/guide.md)               |
| CDC snapshots, source offsets, WAL/binlog retention     | `database-performance` (Change data capture)                                 |
| Plain Kafka consumer offsets, rebalances, lag           | [Kafka consumers](../kafka-consumers-in-java/guide.md)                       |
| Kafka Streams/Flink checkpoints, state, backpressure    | [Stream performance](../stream-processing-runtime-performance/guide.md)      |
| Compose pipeline stages — filter, split, shard, merge   | [Stream topologies](../streaming-pipeline-topologies/guide.md)               |
| Atomicity or recovery across transactional owners       | [Transactions and sagas](../distributed-transactions-and-sagas/guide.md)     |
| Combine results computed across many workers            | [Aggregation and barriers](../distributed-aggregation-and-barriers/guide.md) |
| Agreement, quorum sizing, etcd or ZooKeeper             | [Consensus and quorums](../consensus-and-quorums/guide.md)                   |
| Only one process may do this at a time                  | [Locks and leases](../distributed-locks-and-leases/guide.md)                 |
| One instance must own a role — the job ran N times      | [Leader election](../leader-election/guide.md)                               |
| What should this service log?                           | `java-performance` (Structured logs)                                         |
| What should it measure, and what must not be a label?   | `java-performance` (Metrics)                                                 |
| What deserves a span, and how do async hops link?       | `java-performance` (Distributed tracing)                                     |
| What should wake someone at 3am?                        | `java-performance` (SLOs and alerting)                                       |
| Authentication, authorization or tenant isolation       | `java-language` (application security basics)                                |
| RPO/RTO, restore and correlated failure domains         | [Failure models](../failure-models/guide.md)                                 |
| Error rate and latency climbing across several services | [Cascading failures](../cascading-failures/guide.md)                         |
| Stop calling a dependency that is failing               | [Circuit breakers](../circuit-breakers/guide.md)                             |
| Name this symptom — is it a known pattern?              | [Failure catalogue](../distributed-failure-catalogue/guide.md)               |
| Prove it still works when the network or a node fails   | [Distributed tests](../distributed-systems-testing/guide.md)                 |

For relational schema rollout, `database-performance` routes engine-specific DDL mechanics.
Compatibility across application/rollback versions, backfill and cutover also needs the project's
migration conventions and tests. The wire-schema owner applies separately when serialized event
or CDC contracts change; it does not establish the relational rollout contract.

## Rules

- Route the **decision**, not the technology. "We are adding Kafka" is not a question; "these two
  services must not be deployed together" and "this work must survive a consumer restart" are,
  and they route differently.
- Before enabling retries, establish repeat-safety or evidence that the previous attempt
  could not have applied. Unknown repeat-safety means duplication risk; route the missing
  contract to [Idempotency](../idempotency/guide.md)/[Failure models](../failure-models/guide.md) without asserting corruption already occurred.
- **Three questions are asked at the wrong altitude more than any others.** "Should we shard?" is
  usually "should we cache or add a replica?" ([Sharding and partitioning](../sharding-and-partitioning/guide.md) says so). "We need a
  distributed lock" is often a conditional write or a partitioned owner
  ([Locks and leases](../distributed-locks-and-leases/guide.md)). "We need exactly-once" must name the observable effect and
  boundary: it may reduce to at-least-once plus deduplication, or to one transaction containing
  progress and effect ([Delivery semantics](../delivery-semantics/guide.md), [Idempotency](../idempotency/guide.md)).
- Never accept "ordered", "exactly-once", "consistent" or "guaranteed" without a named scope. If
  the scope cannot be named, the claim is not yet a design.
- During an incident, route from evidence without requiring a catalogue detour. More replicas, longer
  timeouts or more retries can deepen a cascade under specific saturation/recovery conditions;
  require evidence and a rollback trigger before changing them.
- Once the owning skill is known and available, use it rather than repeating this intake.
  If it is unavailable, report that limitation, retain the provisional owner and perform only
  authorized evidence gathering supported here. Return the next discriminating check and the
  unresolved specialist decision; do not invent a protocol, guarantee or installation requirement.
- Two neighbouring families own what this one does not: JVM latency, GC, allocation and profiling
  are `java-performance` and the skills below it; in-process concurrency mechanics — executors,
  cancellation, structured concurrency, bulkheads — belong to the Java concurrency family, and a
  distributed skill that needs them names the owner rather than restating it.
- Keep in-process and cross-process semantics separate: a Java `synchronized` block cannot
  order another JVM, cancellation of a `CompletableFuture` need not cancel remote work, and
  virtual threads increase local concurrency capacity but do not create distributed
  backpressure.

Return the primary owner, the separating evidence, any conditional secondary owner, and the
next concrete question/check. Carry the boundary, effect, timestamps/IDs and unknowns into the
handoff, including prior checks and their limits so intake is not repeated. Naming a skill is
not evidence that the cause has been established. If existing behavior already meets the goal,
state the evidence for no change and what would reopen that decision.

## References

- [Google SRE: Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/)
- [Amazon Builders' Library: Timeouts, retries and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)

- [Triage map](triage-map.md) — the separating question for each pair of symptoms that
  routes to different owners, and the cheapest evidence that resolves it. Read when candidates
  compete or a symptom, such as growing retained work, needs classification before routing.
- [Design review](design-review.md) — the questions to ask of a distributed design, in
  the order that makes each answerable, each routed to its owning skill. Read when reviewing or
  designing a component rather than diagnosing one.
