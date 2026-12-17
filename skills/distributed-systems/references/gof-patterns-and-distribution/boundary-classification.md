# Boundary classification

All twenty-three, by where their guarantees hold, with contracts to reassess at a boundary.
Choose additions from the actual effect, lifetime and recovery requirements; these are not an
automatic migration plan.

## Process-local — the guarantee stops at the JVM

| Pattern       | What is local                  | What people wrongly assume          | The distributed answer                                       |
| ------------- | ------------------------------ | ----------------------------------- | ------------------------------------------------------------ |
| **Singleton** | One instance per class loader  | One instance per cluster            | Resource-enforced authority or invariant-preserving overlap  |
| **Flyweight** | Shared references              | A shared cache across nodes         | Local interning or a justified remote content/cache contract |
| **Iterator**  | Traversal state                | A stable view of a changing source  | Cursor/keyset/offset chosen for access and consistency needs |
| **Memento**   | Encapsulated restoration state | Arbitrary persistence is compatible | Snapshot format, consistency and unknown-version policy      |

**Singleton** can hide a scope mismatch. A process-local rate limiter, connection pool,
sequence generator or cache warmer becomes N
of them the day a second replica starts:

```text
maxPoolSize 20 × 8 replicas = 160     possible app pool capacity; DB limit assumed 100
rate limit 100/s × 8        = 800/s   aggregate configured allowance, not measured traffic
"run once at startup" × 8   = 8       runs; concurrent only if lifetimes overlap
```

The examples assume eight active replicas and one pool/limiter/job each. Model rollout overlap,
sidecars and other clients; actual use may be lower and one replica can also exhaust resources.
Write assumptions beside each bound (`gof-design-patterns` (Singleton), `database-performance` (Connection pools)).

**Flyweight**'s shared heap reference does not cross the boundary. A codec can preserve aliases
within a decoded graph, and RMI can transfer an exported remote object's stub; neither makes two
JVMs share the same local object. Logical IDs/content addresses can identify the same value.
Keep per-node interning when adequate. Remote content/cache reuse adds lookup, capacity and
recovery costs; immutable content identities may need no freshness invalidation, while mutable
keys do. Authorization/revocation remains separate ([Caching strategies](../caching-strategies/guide.md)).

**Singleton**'s distributed safety is about every protected effect, not local leader belief.
Two distinct idempotent writes can conflict: an old owner can set status back to OPEN after the
successor set CLOSED. Deduplicating each operation once does not reject that stale intent; use
resource-enforced authority/version predicates unless overlap preserves the full invariant
([Locks and leases](../distributed-locks-and-leases/guide.md), [Idempotency](../idempotency/guide.md)).

**Memento** can also be persisted, but opacity does not establish format compatibility, snapshot
consistency or recovery. Define schema identity (field or envelope), migration and unsupported-version
behavior. Tolerating an unknown value is not always safe for restoration (`gof-design-patterns` (Memento)).
A remote restore handle may instead expire with its owning session; persistence is needed only
when the accepted recovery contract requires it. Keep opacity, ownership and restore-conflict rules.

## Boundary — the pattern manages a seam

| Pattern     | Its job at the seam                                | The hazard                                             |
| ----------- | -------------------------------------------------- | ------------------------------------------------------ |
| **Adapter** | Where a foreign model, vocabulary and failure stop | Forwarding the vendor's exception; missing timeouts    |
| **Proxy**   | Standing in for the subject                        | Hiding remote latency, failure or call count           |
| **Facade**  | Simplifying use of a subsystem                     | Fan-out with no deadline and no partial-failure result |
| **Bridge**  | Backends behind one contract                       | An interface designed against the in-memory backend    |

**Adapter** maps foreign failure/schema semantics and enforces the remaining deadline from the
owning call context. Retry safety depends on operation effects, not merely transient/permanent
exception labels. Unknown enum behavior belongs to the accepted boundary contract (`gof-design-patterns` (Adapter)).

Deadline representation is part of that seam: Java's
[`System.nanoTime()`](<https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/lang/System.html#nanoTime()>)
has a JVM-local origin, so do not serialize its absolute value for another JVM to compare.
Prefer the transport's existing deadline propagation after checking its target-version contract;
[gRPC](https://grpc.io/docs/guides/deadlines/) propagates a remaining timeout after deducting elapsed
time. A receiver can enforce that budget with its own local clock; restarting the full timeout at
each hop or retry extends the caller's budget. A remaining duration alone cannot account for
unknown transit delay before receipt: retain the caller's original deadline and cancellation,
and inspect queueing/propagation behavior. Absolute wall-clock deadlines instead need an explicit
clock-skew policy. Check exhausted budgets and delayed hops ([Timeouts and deadlines](../timeouts-and-deadlines/guide.md)).

**Proxy** is the pattern most able to hide a boundary, and the failure is architectural rather than
local:

```text
for (Order o : orders) enrich(o, directory.byId(o.customerId()));
    → 2 000 sequential HTTP calls from a loop that reads like field access
```

Consider bulk contract changes or justified batching/caching in the client. `byIds(Set, Deadline)`
still needs maximum batch/response sizes, missing-key semantics and bounded parallelism; a method
name alone does not bound cost (`gof-design-patterns` (Proxy), [RPC and API contracts](../rpc-and-api-contracts/guide.md)).

**Bridge** needs a contract every supported backend can honor. Separate exists/read/write calls
can race locally too. Inspect atomicity, conditional writes and measured call granularity; introduce
bulk operations when workload evidence needs them rather than speculating about every backend
(`gof-design-patterns` (Bridge)).

**Facade**'s remote form makes three decisions that must be explicit: sequential or concurrent
(ideal serial latency sums service times; concurrent latency also includes scheduling, queues and
concurrency limits), what a partial failure returns, and how one deadline is shared
across several calls ([Scatter-gather](../scatter-gather/guide.md), `java-concurrency` (Structured concurrency)).
A local wrapper alone does not reduce downstream round trips; the operation placement, batching or
other actual access change must do that. Preserve required capabilities and failure semantics.

## Authority across a boundary

Read this when a Proxy, Adapter, Command or other collaborator forwards caller context or executes
a protected effect remotely. A process boundary need not introduce a new trust domain; retain an
existing adequate mechanism after checking its scope. Identify the authenticated producer, any
represented user, the executing service, and the allowed operation, resource and tenant. Transport
authentication of a peer does not establish that it may request arbitrary effects for other users.

Do not treat a serialized principal, tenant ID, remote handle or trace field as proof by itself.
For example, [OpenTelemetry Baggage](https://opentelemetry.io/docs/concepts/signals/baggage/#baggage-security-considerations)
has no built-in integrity checks and may propagate to unintended recipients. Derive trusted claims
from the established authentication/delegation mechanism; do not copy credentials into message or
trace metadata merely to preserve local call context. The
[confused-deputy problem](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html)
illustrates how a privileged intermediary can otherwise perform an unauthorized caller's action.

For delayed commands, permission timing is part of the contract, distinct from message freshness:

- If the policy requires permission when the queued operation executes, a validly submitted job
  may need rejection after revocation. Define that terminal result and its effect on retries.
- If acceptance establishes a durable obligation and policy makes later caller revocation apply
  only to new requests, retain the accepted operation under the service's scoped authority.
  Preserve trustworthy evidence of the accepted intent and its scope; apply the specified
  cancellation/revocation rules instead of silently substituting a new policy.

Thus the same queue delay and identity payload can require different outcomes. Inspect existing
decisions before asking which policy applies; keep the uncertain effect conditional and continue
independent boundary analysis. Permission to publish/consume a queue and duplicate suppression
do not, by themselves, authorize its requested business effect.

Verification should include an authenticated caller substituting another tenant's resource and
a queued operation whose permissions change before execution. Assert the policy's allowed effect
or denial, not merely successful deserialization or message acknowledgement. These are adversarial
contract cases, not claims that a particular deployed service has been tested.

When enforcement is unclear, pass the operation, subject/service identities, trust boundaries and
delayed-execution policy to the project's security owner; use `java-language` (application security basics)
for Java operation guards within its scope. Request the enforcement point and negative cases,
not a new authentication stack. If that help is unavailable, record the missing authority evidence
and dependent recommendation without inventing a policy, changing the Java baseline or bypassing
an existing guard.

## Interaction — the pattern shapes who talks to whom

| Pattern      | Distributed form  | Must be added                                                                   |
| ------------ | ----------------- | ------------------------------------------------------------------------------- |
| **Command**  | A message         | Schema identity, staleness, delivery/effect policy and terminal outcome         |
| **Observer** | Publish/subscribe | Delivery/ordering scope, failure handling and any required transactional bridge |
| **Mediator** | Orchestrator      | Persistence when required, deadlines, semantic undo where needed, availability  |
| **Chain**    | Workflow          | Per-step failure, redelivery semantics, partial-effect handling                 |

**Command** crossing a boundary becomes a versioned contract with a future version of your own
code. Define wire/schema identity (a field or envelope), compatibility and unknown-value behavior,
effect deduplication where required, and a staleness rule (a command released from a queue after a six-hour outage may no
longer be appropriate); and a terminal path for permanent failures, or one poison message blocks a
partition forever (`gof-design-patterns` (Command), [Poison messages and DLQ](../poison-messages-and-dlq/guide.md)).

**Observer** changes six properties at once, which is why moving a listener to a broker is a
redesign and not a refactor:

```text
                In-process              Over a broker
thread          API/executor-defined    the consumer's execution context
transaction     API/context-defined     usually separate; needs an explicit bridge
ordering        implementation-defined broker/protocol/topology-specific
delivery        in memory               configured broker semantics
failure         policy-defined          acknowledgement/retry/terminal policy
schema          a Java type             a versioned contract
```

When committed changes must reliably publish, an outbox is one bridge: write the event in the same
transaction as state and let a relay forward it, allowing redelivery. Event sourcing or supported
transactional integration may meet other contracts; complete reconciliation can meet an accepted
recovery target without preserving each notification. Publishing to a non-enlisted broker inside a transaction that then rolls back — or
after it commits, from a process that dies — is a dual write, and it loses or invents events
(`gof-design-patterns` (Observer), [Event-driven architecture](../event-driven-architecture/guide.md)).

**Mediator** can implement orchestration. If progress must survive restart, persist it and define
delivery/recovery. Calls can time out after taking effect; compensation is semantic undo where
needed, not automatic rollback. Dependent progress may wait for orchestrator recovery. Choreography
distributes protocol state and still needs explicit cancellation and observability; broker/storage
can remain shared dependencies. Choose by protocol requirements (`gof-design-patterns` (Mediator)).

**Chain** across services needs workflow contracts. Replay starts at the acknowledged/checkpointed
unit, not necessarily stage one; inspect which effects can repeat. Atomically couple progress with
local effects or use deduplication/idempotency for ambiguous outcomes. Propagate request budgets;
detached durable workflows instead need their own deadline/cancellation contract
(`java-concurrency` (Cancellation)).

## Algorithm — largely unaffected, with four exceptions

| Pattern             | Unaffected              | The exception                                                                |
| ------------------- | ----------------------- | ---------------------------------------------------------------------------- |
| **Strategy**        | Its structure           | The _choice_ of partitioner, serialiser or retry policy is system-wide       |
| **State**           | The transition function | Persistence where required; only exposed state names become public contracts |
| **Template Method** | The skeleton            | Coordinate remaining budget/outcome policy with the transport adapter        |
| **Visitor**         | The dispatch            | The element set becomes a versioned contract; unknown types must be decided  |

**Strategy**'s exception matters more than it looks. Several of the most consequential choices in a
distributed system are strategies chosen by configuration:

```text
partitioning strategy   determines ordering guarantees
serialisation strategy  determines forward/backward compatibility
retry policy            determines amplification under failure
load-balancing strategy determines tail latency
```

Changing a shared mapping or wire meaning may require a migration and coexistence window.
Repartitioning a topic can change which events share an ordering scope; preserve consumers' required
sequence through the transition ([Message ordering](../message-ordering-and-partitioning/guide.md)). A local retry-jitter change
may instead need a bounded operational rollout and load checks, without a schema migration.

**Visitor**'s exception: a fold over a structure received from another service will meet a node type
it does not know. "Skip it" is rarely safe — a filter that ignores an unknown node matches more than
it should, and a pricing fold drops a charge. Reject, or model an explicit `Unknown` variant so
every operation must state what it does about it (`gof-design-patterns` (Visitor)).

## Other local roles

The remaining seven patterns mostly retain their local roles; remote participation adds contracts:

| Pattern          | Primary class | Boundary consideration                                                            |
| ---------------- | ------------- | --------------------------------------------------------------------------------- |
| Abstract Factory | Process-local | Family compatibility and versioned backend capabilities                           |
| Factory Method   | Process-local | Creator remains local; created client needs remote lifecycle/failure contracts    |
| Builder          | Process-local | Local assembly does not make remote validation or effects atomic                  |
| Prototype        | Process-local | Copy format, identity and aliasing; no shared references across processes         |
| Decorator        | Boundary      | Retry safety, deadline/context propagation and observable composition order       |
| Composite        | Interaction   | Remote traversal may fan out; bound depth, calls, concurrency and partial results |
| Interpreter      | Algorithm     | Versioned expression semantics, validation and resource bounds before evaluation  |

## The escalation ladder

```text
A class                 → a design pattern applies
A package/module        → component design; the pattern is inside it
A release unit          → versioning and compatibility appear
A process               → serialisation, latency, partial failure
Several processes       → required ordering, repeat safety and authority scopes
Several regions         → partition/latency model and regional recovery requirements
```

Each broader scope adds contracts to check; renaming a class supplies none of them. Retain relevant
local correctness checks and add the operational analysis ([Distribution boundaries](../distribution-boundaries/guide.md)).

Sources: [Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html),
[Saga coordination and limitations](https://microservices.io/patterns/data/saga.html), and
[Java 17 Flow contracts](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/Flow.html).
The reference/identity distinction is specified in the
[Java 17 RMI object model](https://docs.oracle.com/en/java/javase/17/docs/specs/rmi/objmodel.html).
[HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html) distinguishes repeated identical
requests (section 9.2.2) from conditional resource changes (section 13.1.1); these are separate guarantees.
