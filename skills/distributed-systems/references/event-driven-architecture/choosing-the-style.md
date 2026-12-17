# Choosing the interaction style

## Event, command, or request/response

| Shape                          | Selecting condition                                                                                                               | Name form                                 | Where failure surfaces                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Event** (fact)               | Records an immutable occurrence; consumers react independently and publisher completion does not require their immediate outcomes | Usually past tense, producer's vocabulary | Publish durability can fail immediately; consumer outcome appears later as lag/DLQ/drift              |
| **Command** (addressed, async) | One known recipient; the producer must not block; the outcome is either not needed or reported back later                         | Imperative, recipient's vocabulary        | At the recipient — and the rejection needs a defined route back                                       |
| **Request/response**           | The caller cannot continue without the result, or must show it to a user now                                                      | Verb plus resource                        | At the caller, including partial failure ([RPC and API contracts](../rpc-and-api-contracts/guide.md)) |

One useful test: **would the statement still be true if nobody were listening?** `OrderPlaced`
remains a fact; `ShipOrder` requires a recipient. Tense is not a proof—`OrderRequested` can
still be a command disguised as a noun—so inspect ownership, rejection and required outcome.

A command over a broker is legitimate, and common: deferred work, back-pressure absorption, a
retry surface the caller need not own. Calling it a fact can hide recipient/outcome ownership;
document those contracts regardless of topic or queue transport. Conversely, a fact may
currently have one consumer without becoming a command. Work distribution to interchangeable workers is
[Task queues](../task-queues-and-competing-consumers/guide.md).

## Acceptance, completion and read visibility

For a representative operation, follow the entry point, command handler and local transaction
through the selected publisher/relay and subscriber to the store used by the caller's next
query. Inspect actual route/wiring configuration, including read replicas and caches; a nearby
handler or a class named `OrderRepository` does not establish that path. Bound the review to
the affected interaction and identify any unresolved hop.

A committed business change with an outbox row establishes local state and publication intent.
A publication acknowledgement establishes only the configured broker boundary. For example,
[Kafka 4.1's producer future](https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/producer/KafkaProducer.html)
reports the send request's outcome, not subscriber completion; with `acks=0` it does not even
wait for a broker acknowledgement. Neither proves that an asynchronous query projection has
applied the change. Even a business-completion status may precede that projection; name what
the status actually observes. [Delivery semantics](../delivery-semantics/guide.md) owns the acknowledgement mechanics.

Choose the caller's contract from the required observation:

- **The command's committed result is enough:** return that result when available, without
  waiting for independent reactions. Keep a valid authoritative read path; separate read and
  write models do not inherently require separate stores or asynchronous replication.
- **The next query must include this change:** read the appropriate authoritative state, or
  wait for the specific read model to reach a defined comparable revision/checkpoint within
  a bounded budget. Establish what that checkpoint covers and the timeout behavior; an
  arbitrary sleep, wall-clock timestamp or unrelated consumer's progress is not that proof.
- **Completion can be deferred:** expose pending/failed/completed state through an owned
  status or callback contract. HTTP `202 Accepted` communicates acceptance without completed
  processing; its representation should explain current status and how to monitor it.
  Changing the status code alone does not make a stale query current, and a completed local
  resource creation need not become `202` merely because independent reactions are pending.

These choices apply to ordinary integration events as well as event-sourced systems; do not
introduce an event store, an orchestrator or a new broker just to fix a visibility mismatch.
The HTTP distinction is specified by [RFC 9110 section 15.3.3](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3);
[the CQRS pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs) distinguishes
shared-store models from asynchronously updated read stores and their stale-read risk.

For a confirming case, hold the projection consumer before applying a change while publication
can succeed. Query through the real caller route and assert its declared pending/freshness
behavior; resume processing and check recovery. If that route already reads the committed
authoritative state, preserve it and verify that delayed independent reactions do not block
the promised result. Broker acknowledgements or a handler unit test alone do not exercise
this observation boundary.

## Map logical subscribers before scaling workers

Decide whether each event must reach **each independent reaction**, or whether interchangeable
workers should share one reaction's work. These are different topologies, even when all
handlers subscribe to the same event type.

For example, `InvoiceIssued` may feed an accounting projection and a customer notification.
Those are two logical subscribers with separate progress and recovery ownership. Three
replicas of the notification handler are capacity for one subscriber, not three independently
required notifications. In Kafka's consumer-group subscription model, the independent
reactions use distinct groups; replicas of one reaction share its group. Placing both reactions
in one group distributes records between them rather than delivering each record to both.
For a RabbitMQ fanout exchange, separate bound queues receive copies; consumers sharing one
queue compete for its deliveries. Routing filters must still match the intended event set.

Name subscription/group identity, owner, starting position, offline recovery window and
retirement policy. Live-only notifications may accept missed events while disconnected;
business projections needing catch-up require an appropriate retained/durable subscription
and replay boundary. An exchange alone is not a historical log, and creating a subscription
after publication does not necessarily make prior events available. Inspect the deployed
broker's queue lifetime, persistence, retention and acknowledgement settings before claiming
offline delivery. Fan-out topology alone proves neither durability nor exactly-once effects.

Validate the distinction using stable event identities: each required reaction must observe
the intended event set, while adding interchangeable replicas must not create extra logical
effects. Stop and resume one subscriber across its supported offline window, then check its
coverage independently of the other's progress. Use the actual broker configuration for this
test; an in-memory listener list does not exercise consumer groups, routing or retention.

For worker ownership/acknowledgement mechanics, hand off to [Task queues](../task-queues-and-competing-consumers/guide.md)
and [Delivery semantics](../delivery-semantics/guide.md) with the topology, broker/client version, progress store and recovery
requirements. If unavailable, retain the architectural choice and mark those delivery claims
unverified. Required key/order scope goes to [Message ordering](../message-ordering-and-partitioning/guide.md); a separate
subscription does not establish side-effect order.

Sources: [Kafka 4.1 consumer groups and topic subscriptions](https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html),
[RabbitMQ 4.2 exchanges](https://www.rabbitmq.com/docs/4.2/exchanges), and
[RabbitMQ 4.2 queue lifetime and durability](https://www.rabbitmq.com/docs/4.2/queues).

## Choreography versus orchestration

| Dimension              | Choreography                                                                              | Orchestration                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Where the flow lives   | Distributed across event contracts/subscriptions; may have a derived process view         | Explicit coordinator/state machine                                        |
| Adding a step          | Independent reaction may only need a subscriber; sequencing can change existing contracts | Edit coordinator; participant contracts may also change                   |
| Answering "where is X" | Query a durable derived process view, with logs/traces for diagnosis                      | Query the instance's state                                                |
| Coupling               | Producers ignorant of consumers; consumers bound to schemas                               | Participants bound to the coordinator's command contract                  |
| Failure handling       | Participants own retries and recovery; cross-step compensation needs an explicit protocol | Timeouts and compensating steps are explicit states                       |
| Availability           | Broker, stores and shared dependencies can still halt progress                            | Coordinator outage delays new decisions; already-issued work may continue |
| Practical fit          | Independent reactions or a small stable dependency graph                                  | Explicit branching, deadlines, compensation and recovery ownership        |

```text
Choose choreography when:
- reactions are independently valuable and do not form one hidden sequential command chain
- each participant's failure is locally recoverable — retry or DLQ, with no cross-service undo
- the steps are genuine independent reactions to a fact, not a sequence with a business owner
Choose orchestration when:
- business sequencing/branching or compensation needs one explicit state machine
- a per-step timeout is required ("no shipment confirmation within 24 h" is a state, not a
  missing message)
- somebody has to answer "where is order 4711 now" from a system rather than from logs
- the flow itself changes on a business schedule and needs one place to change it
```

Status queryability alone does not require orchestration: choreography can maintain a durable
process view. Prefer an explicit coordinator when that view must also own sequencing,
deadlines or cross-step recovery; retain an adequate derived view for independent reactions.

Two things that are true of both, and are usually what actually hurts:

- **Identity fields have distinct jobs.** Event/message ID supports deduplication, causation ID
  links a derived message to its trigger, trace context follows one execution, and business
  correlation groups a long-lived flow. Do not overload one ID or place unbounded IDs in metric
  labels.
- **A coordinator is a state machine, and it will be restarted mid-flow.** Its state must be
  durable, its steps re-issuable, and the participants' handlers repeat-safe ([Idempotency](../idempotency/guide.md)).
  A coordinator holding progress in memory is a saga that loses flows on deploy. Persisted
  intent or a timeout does not establish whether a remote effect happened. Use stable step
  identity and the participant's status/idempotency/compensation contract to reconcile or safely
  retry ambiguous effects; timeout alone is not rejection. [Transactions and sagas](../distributed-transactions-and-sagas/guide.md)
  owns that recovery protocol.

The common right answer is a hybrid: orchestrate the part that needs compensation and a
deadline, and let purely reactive consequences — notifications, projections, analytics —
choreograph off the facts the flow emits.

## FaaS versus a long-lived consumer

This is where the consumer runs, chosen after the interaction style, never instead of it.

| Condition              | Managed function/event-source runtime                     | Long-lived consumer                                |
| ---------------------- | --------------------------------------------------------- | -------------------------------------------------- |
| Traffic shape          | Elastic burst within provider scaling/poller limits       | Explicit capacity and autoscaling control          |
| Latency budget         | Includes cold/provisioned-start and batching behavior     | Includes JVM warm-up and deployment scale-out      |
| Downstream connections | Reused per warm environment but multiplied by concurrency | Pool lifetime/control explicit per process         |
| Ordering requirement   | Event-source-specific; some preserve partition/key order  | Consumer protocol/configuration under your control |
| Write pattern          | Provider-specific batch and partial-failure contract      | Custom batching, pause, commit and backpressure    |
| Cost/operations        | Invocation/provisioned/poller pricing and platform limits | Idle/headroom cost plus runtime ownership          |

What FaaS costs a **Java** consumer specifically:

- **Cold/warm lifecycle.** New on-demand environments can add JVM startup, class loading and
  warm-up to scale-out tails; provisioned concurrency, snapshots and provider reuse change the
  frequency and shape. Measure the chosen runtime/event source under burst scale-out.
  `jvm-execution` (Startup and snapshots) owns the mitigations (AppCDS, AOT caching, CRaC, native image) and
  what each actually removes.
- **Connection multiplicity.** Warm execution environments can reuse static clients/pools,
  while scale-out creates many environments. Bound platform concurrency and size aggregate
  database connections (`database-performance` (Connection pools)); a proxy changes connection management, not
  database capacity.
- **Managed ordering.** Some event-source mappings own long-lived pollers and process a Kafka
  partition sequentially even though function invocations are ephemeral. Verify provider
  behavior for retries, partial batches, parallelization and rebalances rather than assuming
  ordering is absent or guaranteed.
- **Verify the event-source retry contract**, including acknowledgement timing, attempt/age
  limits and terminal handling. Many sources can redeliver; repeat-safe handlers alone do not
  establish no-loss delivery ([Delivery semantics](../delivery-semantics/guide.md), [Idempotency](../idempotency/guide.md)).

Prefer a long-lived consumer when protocol control, predictable warm latency, custom
backpressure/commit behavior or connection limits dominate. Prefer managed functions when its
scaling, failure and ordering contract fits and reduced runtime ownership outweighs platform
constraints. When measurement is needed, cover backlog catch-up and failure paths, not only
one warm invocation; reuse representative existing evidence before adding a benchmark.
