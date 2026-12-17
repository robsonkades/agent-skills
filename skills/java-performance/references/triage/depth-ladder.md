# Specialist map

This is a knowledge graph, not a maturity ladder. Load the smallest set that owns the current
questions; advanced internals may be the first relevant skill when evidence already identifies
the mechanism.

## Measurement and capacity

| Question                      | Owner                                                        | Related/deeper evidence                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| causal investigation protocol | [Experimental method](../performance-methodology/guide.md)   | [Incident evidence](../incident-evidence-capture/guide.md), [CI regressions](../performance-regression-ci/guide.md)                                                |
| percentile/tail statistics    | [Latency statistics](../latency-statistics/guide.md)         | [Coordinated omission](../coordinated-omission/guide.md), [Tail latency](../tail-latency-analysis/guide.md)                                                        |
| queue/capacity relationship   | [Little’s law](../littles-law-and-queueing/guide.md)         | [Queueing models](../queueing-models/guide.md), [Scalability law](../universal-scalability-law/guide.md), [Capacity planning](../capacity-planning/guide.md)       |
| load-test design              | [Load testing](../load-testing/guide.md)                     | [Advanced load testing](../load-testing-advanced/guide.md), [Coordinated omission](../coordinated-omission/guide.md)                                               |
| microbenchmark validity       | [JMH](../jmh-microbenchmarks/guide.md)                       | [Advanced JMH](../jmh-advanced/guide.md), [CI regressions](../performance-regression-ci/guide.md)                                                                  |
| profiler selection            | [JFR and async-profiler](../jfr-and-async-profiler/guide.md) | [Advanced JFR](../jfr-advanced/guide.md), [Advanced async-profiler](../async-profiler-advanced/guide.md), [Continuous profiling](../continuous-profiling/guide.md) |
| flame graph interpretation    | [Flame graphs](../flame-graph-analysis/guide.md)             | event-specific owner, [Latency statistics](../latency-statistics/guide.md) for comparisons                                                                         |

## Memory and GC

| Question                      | Owner                                       | Related skills                                             |
| ----------------------------- | ------------------------------------------- | ---------------------------------------------------------- |
| region/budget identity        | `jvm-memory-gc` (JVM memory regions)        | Object layout, Off-heap memory                             |
| allocation source             | `jvm-memory-gc` (Allocation profiling)      | `jvm-execution` (Inlining and allocation), Escape analysis |
| retention/leak                | `jvm-memory-gc` (Heap dumps)                | References and leaks, JHSDB and core dumps                 |
| metaspace/class-loader growth | `jvm-memory-gc` (Metaspace)                 | `jvm-execution` (Class loading)                            |
| native/off-heap ownership     | `jvm-memory-gc` (Off-heap memory)           | `jvm-execution` (JNI and FFM), NMT/core evidence           |
| GC concepts/cost              | `jvm-memory-gc` (GC fundamentals)           | collector-specific internals                               |
| GC incident/log               | `jvm-memory-gc` (GC logs)                   | Pause attribution, Collector and heap sizing               |
| collector/tuning decision     | `jvm-memory-gc` (Collector and heap sizing) | G1 tuning, ZGC and Shenandoah                              |
| G1 mechanics                  | `jvm-memory-gc` (G1 regions)                | G1 marking, G1 tuning                                      |
| ZGC/Shenandoah                | `jvm-memory-gc` (ZGC and Shenandoah)        | Generational ZGC, Epsilon and Shenandoah                   |
| safepoint/TTSP                | `jvm-memory-gc` (Safepoints)                | Pause attribution                                          |

## Execution and compilation

| Question                    | Owner                                           | Related skills                                               |
| --------------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| warm-up/tiering/compilation | `jvm-execution` (JIT compilation)               | Compilation logs, C2 graph                                   |
| inlining/escape surface     | `jvm-execution` (Inlining and allocation)       | Escape analysis, Assembly                                    |
| deoptimization              | `jvm-execution` (Deoptimization)                | compilation logs/JFR/assembly                                |
| code-cache segment          | `jvm-execution` (Code cache)                    | JIT compilation                                              |
| bytecode input              | `jvm-execution` (Bytecode)                      | class loading/reflection/method handles                      |
| machine code/vectorization  | `jvm-execution` (Assembly), SIMD and Vector API | JMH and CPU/PMU evidence                                     |
| alternative compiler/AOT    | `jvm-execution` (Graal JIT), Native Image       | startup/compatibility owners                                 |
| startup/CDS/CRaC/Leyden     | `jvm-execution` (Startup and snapshots)         | class loading, JIT, container lifecycle                      |
| JDK migration               | `jvm-execution` (JDK upgrades)                  | [JVM performance review](../jvm-performance-review/guide.md) |

## Concurrency and I/O

| Question                         | Owner                                        | Related skills                                                |
| -------------------------------- | -------------------------------------------- | ------------------------------------------------------------- |
| model/construct selection        | `java-concurrency` (Concurrency triage)      | reactive/virtual-thread selection                             |
| JMM correctness                  | `java-concurrency` (Java Memory Model)       | VarHandle, lock-free patterns                                 |
| thread/virtual-thread sizing     | `java-concurrency` (Thread sizing)           | Virtual thread migration, Virtual thread internals            |
| executor/task lifecycle          | `java-concurrency` (Executor lifecycle)      | CompletableFuture/structured concurrency/cancellation         |
| lock/deadlock/liveness diagnosis | `java-concurrency` (Concurrency diagnostics) | Monitor inflation, Concurrency tests                          |
| concurrency admission/bounds     | `java-concurrency` (Bulkheads)               | reactive backpressure, deadlines                              |
| blocking/nonblocking I/O         | `java-concurrency` (I/O models)              | `jvm-platform` (io_uring and zero-copy) after kernel evidence |
| hardware scaling/NUMA            | `jvm-platform` (CPU caches)                  | `java-concurrency` (False sharing), NUMA and affinity         |

## Platform and distributed/data boundaries

| Question                              | Owner                                                | Related skills                                                       |
| ------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------- |
| Linux/process/container resource view | `jvm-platform` (Linux diagnostics), Container limits | [eBPF](../ebpf-for-jvm/guide.md) for targeted kernel instrumentation |
| TCP/network behavior                  | `jvm-platform` (TCP)                                 | distributed timeout/retry/load balancing owners                      |
| one SQL/plan/index                    | `database-performance` (SQL query performance)       | DB-vendor docs and production plan evidence                          |
| ORM fetch/batching/N+1                | `database-performance` (ORM fetching and batching)   | repository/data architecture boundary                                |
| connection capacity                   | `database-performance` (Connection pools)            | DB concurrency and service admission control                         |
| cache decision                        | `distributed-systems` (Caching strategies)           | sharding/replication/hot partition owners                            |
| serialization                         | `jvm-platform` (Serialization)                       | RPC/schema/byte movement owners                                      |
| distributed latency/failure           | `distributed-systems`                                | timeout/retry/bulkhead/circuit/idempotency owner                     |

## Cross-skill paths

Common evidence chains:

```text
client tail regression
  -> Latency statistics / Coordinated omission
  -> Tail latency
  -> JFR/profile/trace/queue/kernel owner
  -> Experimental method validation

RSS growth, flat heap
  -> jvm-memory-gc / JVM memory regions
  -> jvm-memory-gc / Off-heap memory
  -> NMT/proc/native allocation evidence
  -> JNI/FFM/library owner

throughput collapse at concurrency
  -> Load testing validity
  -> queueing/capacity + resource saturation
  -> lock/GC/CPU-cache/database/downstream discriminator
  -> specialist experiment

post-JDK regression
  -> jvm-execution / JDK upgrades
  -> effective runtime/config epoch diff
  -> GC/JIT/agent/library/platform owner
  -> CI regressions guardrail
```

Do not duplicate mechanics in the router. Cross-reference the owner and carry the shared
evidence contract forward.
