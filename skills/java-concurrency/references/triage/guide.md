# Java concurrency

## Purpose

Translate requirements and evidence into the concurrency model with the clearest ownership,
lifetime, cancellation, bounds, and failure semantics. Syntax does not create capacity: every
in-flight operation consumes CPU, memory, connections, queue slots, downstream capacity, or
recovery budget.

This category stops at one JVM. Cross-process retries, leases, ordering, and partial failure belong
to distributed-system skills.

## Classification contract

Start with the actual compiler release/toolchain, resolved framework versions, runtime image
and preview policy. This router uses Java 21–25 as its reference range; the target project may
be older. Neither adopting a construct nor reading a Java 25 source authorizes a JDK upgrade,
new dependency or preview flag. Mark missing measurements as unknown and keep performance
recommendations conditional rather than inventing a thread count.

Reuse established requirements, ownership and matching incident/test evidence. Fill only the
classification gaps that can change the current decision; do not repeat another specialist's
intake. An adequate existing model can be retained. During an incident, preserve the recovery
deadline and already authorized mitigation scope while routing unresolved causes.

```text
unit of work and semantic result:
arrival shape: request/value/stream/scheduled/background
lifetime owner: lexical request/service/application
CPU demand, blocking/wait mechanisms and variability:
shared state, ordering and consistency requirements:
scarce resources and capacity per resource:
concurrency/admission/queue bounds and overload policy:
deadline, cancellation propagation and cleanup:
failure aggregation, retry/partial result policy:
context propagation and observability identity:
required execution thread and inline/reentrant callback constraints:
JDK/API status and framework constraints:
```

## Route by dominant decision

| Decision                                                      | Guide or companion                                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| executor ownership, queue, rejection, shutdown                | [Executor lifecycle](../executors-and-task-lifecycle/guide.md)                        |
| platform-thread sizing and virtual-thread concurrency         | [Thread sizing](../thread-sizing-and-virtual-threads/guide.md)                        |
| virtual-thread scheduler, mounting/pinning                    | [Virtual thread internals](../virtual-threads-internals/guide.md)                     |
| blocking calls, pollers and event loops                       | [I/O models](../blocking-and-nonblocking-io/guide.md)                                 |
| migrating an existing service                                 | [Virtual thread migration](../virtual-thread-migration/guide.md)                      |
| lexical fan-out/join/cancel/failure                           | [Structured concurrency](../structured-concurrency/guide.md)                          |
| immutable dynamic context                                     | [Scoped values](../scoped-values/guide.md)                                            |
| callback/stage graph                                          | [CompletableFuture](../completablefuture-composition/guide.md)                        |
| CPU-decomposable work/work stealing                           | [ForkJoinPool](../forkjoinpool-and-work-stealing/guide.md)                            |
| demand-controlled stream                                      | [Backpressure](../reactive-backpressure/guide.md)                                     |
| reactive versus thread-per-task                               | [Reactive or virtual threads](../reactive-and-virtual-thread-selection/guide.md)      |
| cancellation/interruption/cleanup                             | [Cancellation](../cancellation-and-interruption/guide.md)                             |
| admission/concurrency isolation                               | [Bulkheads](../concurrency-limiting-and-bulkheads/guide.md)                           |
| caller-visible concurrent-use and compound-operation contract | [Thread safety](../java-thread-safety-contracts/guide.md)                             |
| JMM/publication/visibility/atomicity                          | [Java Memory Model](../java-memory-model/guide.md)                                    |
| access modes, release/acquire and fences                      | [VarHandle](../varhandles-and-memory-ordering/guide.md)                               |
| collections/synchronizers                                     | [Collections and synchronizers](../concurrent-collections-and-synchronizers/guide.md) |
| CAS/nonblocking algorithm                                     | [Lock-free algorithms](../lock-free-patterns/guide.md)                                |
| monitor transitions and contention events                     | [Monitor inflation](../lock-inflation/guide.md)                                       |
| cache-line interference across independent fields             | [False sharing](../false-sharing-and-contended/guide.md)                              |
| deadlock/starvation/contention/dumps                          | [Concurrency diagnostics](../concurrency-diagnostics/guide.md)                        |
| correctness/stress/model tests                                | [Concurrency tests](../concurrency-testing/guide.md)                                  |
| quantitative queue/capacity model                             | `java-performance` (Little’s law)                                                     |

## Selection principles

- **Concurrency and parallelism are independent quantities.** Concurrency is overlapping work;
  parallelism is simultaneous execution. CPU throughput can also be limited by quota, memory
  bandwidth, locks, cache coherence, I/O completion, vectorization, or another device—not only a
  physical core count.
- **Classify phases, not an entire service.** One request can parse on CPU, block on a socket,
  contend on a pool, then execute CPU work. Choose boundaries and limits per phase.
- **Cheap waiting does not create downstream capacity.** Virtual threads can make a synchronous
  blocking style scalable when blockers cooperate, but connections, memory, APIs and quotas remain
  bounded.
- **Lexical lifetime favors structured ownership**, when a supported API/framework fits. Long-lived
  consumers, schedulers and supervisors need an explicit service lifecycle.
- **A future is a value handle; reactive streams are a demand protocol.** Do not select either only
  to avoid blocking syntax. Demand counts items; assess retained bytes and outstanding downstream
  work separately before claiming that resources are bounded.
- **State ownership precedes primitive choice.** Prefer immutable snapshots/confinement when they
  match semantics; otherwise define atomic invariants and happens-before before locks/atomics.
- **Execution placement is a contract.** Identify thread-affine resources and whether callbacks
  may run inline or reenter the caller. An `Executor` need not move work to another thread, even
  when passed to a `CompletableFuture` `Async` method. Propagating context does not transfer ownership or make a
  thread-confined resource safe on another worker.
- **Overload behavior is part of correctness.** Bound, reject, queue, shed, degrade, or backpressure
  deliberately; an unbounded queue transfers the bound to latency and heap.
  A semaphore or connection pool bounds active resource users, not the number of tasks waiting
  to acquire it. Also bound admission/waiters, acquisition time and retained request state.
- **Cancellation is cooperative.** Define propagation, interrupt behavior, noninterruptible calls,
  resource cleanup, partial side effects, and what happens after the caller leaves.

## Evidence before “more threads”

Reuse aligned evidence first. When a missing measurement could change the decision, select the
relevant views below; a routing question does not require every capture or a new load test:

```text
arrival/completion/error/drop rate and in-flight work
queue depth/wait/service time per scarce resource
CPU by cgroup/process/thread and throttling
wall/off-CPU state and dependency/pool/lock duration
allocation/retained memory per in-flight operation
deadline/cancellation outcome and abandoned work
```

Low CPU plus high latency does not prove a queue, nor that adding concurrency helps. The system may
be idle because of admission, timers, external wait, serial dependency, lost work, measurement scope,
or traffic changes. Locate the wait and its owner. If all workers in a bounded executor wait for
children queued to that same executor, investigate dependency starvation before changing its size;
pass the worker stacks, queued task identities and submission/wait graph to
[Concurrency diagnostics](../concurrency-diagnostics/guide.md) and [Executor lifecycle](../executors-and-task-lifecycle/guide.md).

## Decision tree

```text
one request/task with sequential blocking calls?
  -> synchronous style; consider virtual threads if concurrency and blocker support justify it
lexical fan-out whose subtasks must join/cancel together?
  -> structured concurrency if target API status is acceptable; otherwise explicit task-group ownership
callback-only or dependency graph of values?
  -> CompletableFuture/stage abstraction with explicit executor and cancellation bridge
unbounded/time-shaped stream with consumer demand?
  -> Reactive Streams or bounded queue/channel with protocol-level backpressure
CPU-decomposable finite computation?
  -> bounded parallel decomposition/ForkJoin after granularity and interference analysis
long-lived scheduled/consumer work?
  -> managed executor/supervisor with shutdown, retry and health semantics
```

These branches can coexist at explicit boundaries. Do not hide blocking work inside an event loop or
CPU pool; do not wrap synchronous work in futures without defining the execution resource.

## Version discipline

Virtual threads are final in Java 21; later JDKs change implementation details such as monitor
pinning. Scoped values and structured concurrency have evolved through preview/incubator stages.
In Java 25, `ScopedValue` is final while `StructuredTaskScope` is still preview; do not infer
one API's status from the other. Scoped bindings do not make a mutable bound object immutable,
and arbitrary executor submissions do not automatically inherit them.
Before emitting source, verify the exact target JDK's JEP/API status, preview flags, binary/source
compatibility, and framework/tooling support. Do not encode a moving API from memory.

## Deliverable

Identify the dominant decision and use its local guide. When evidence supports selection,
name the selected or retained model, its task owner/resource bound and a material alternative
if one needs comparison. Otherwise give the unresolved contract or hypothesis and the smallest
discriminating check, without inventing a model or capacity estimate. For an incident, separate
observed waits from suspected causes. Carry known facts, constraints, recovery authority and
remaining obligations into the next step. Continue authorized work without restarting intake.
Report proposed checks separately from executed results, and do not expand
a routing answer into implementation of every listed construct.
If an optional companion is unavailable, retain the established classification and provide the bounded
next check or handoff requirements; do not invent API behavior to bypass an unresolved contract.

## Review checklist

Apply relevant checks to the affected model and lifecycle; existing bounds and evidence may
already satisfy them. These are contracts to assess, not a demand to add every mechanism or test.

- [ ] Every task has an owner, terminal state, applicable deadline/cancel path, and cleanup.
- [ ] Every executor/scope/subscription has bounded admission and shutdown behavior.
- [ ] Scarce-resource bounds sit at the resource and are tested under saturation.
- [ ] Context cannot leak tenant/security state across reused threads/tasks.
- [ ] Blocking calls are known and do not occupy forbidden event-loop/CPU workers.
- [ ] Shared state has a stated JMM/thread-safety contract and compound invariants.
- [ ] Errors, partial success, retries and cancellation races preserve business semantics.
- [ ] Queue/in-flight/active/completion/rejection/cancellation metrics use bounded cardinality.
- [ ] Load, failure, shutdown and concurrency correctness tests cover the chosen model.

## Anti-patterns

| Anti-pattern                          | Failure                                  | Better approach                                    | Narrow exception                      |
| ------------------------------------- | ---------------------------------------- | -------------------------------------------------- | ------------------------------------- |
| “I/O-bound => virtual threads”        | blocker/protocol/resource bounds ignored | classify calls, target support, concurrency budget | controlled blocking service           |
| Bigger pool for latency               | queues/saturation amplify                | locate wait and size/admit from capacity           | measured underutilized local executor |
| Async means faster                    | scheduling/context/error cost added      | choose for ownership/composition semantics         | callback adaptation                   |
| Reactive because blocking is obsolete | complexity without stream demand need    | virtual-thread/synchronous style or bounded queue  | genuine demand-driven pipeline        |
| Pool as downstream limiter            | limiter disappears on migration          | explicit resource-local admission control          | executor is the resource itself       |
| Fire-and-forget                       | orphan failure/work/leak                 | owned lifecycle and result policy                  | bounded best-effort telemetry         |

## References

- [Choosing a construct](choosing-a-construct.md) — read when two models fit or
  when crossing executor, future, stream or task-group boundaries.
- [Concurrency versus parallelism](concurrency-vs-parallelism.md) — read when a
  throughput/latency claim or proposed concurrency increase needs a measurement plan.
- [Java 25 ScopedValue](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/ScopedValue.html)
- [Java 25 StructuredTaskScope](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.html)
- [Java concurrency API](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/package-summary.html)
- [JLS 25, chapter 17: Threads and locks](https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html)
- [JEP 444: Virtual Threads](https://openjdk.org/jeps/444)
- [JEP index](https://openjdk.org/jeps/0)
