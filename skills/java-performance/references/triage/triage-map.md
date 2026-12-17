# Triage map

Each symptom admits several causes. The tables identify separating evidence, not deterministic
routes. Collect only what is safe and available; [Incident evidence](../incident-evidence-capture/guide.md) overrides ordinary
diagnostic convenience during live recovery pressure.

## “It became slow after a deploy”

| Candidate                         | Separating evidence                                                             | Owner if supported                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| warm-up/JIT/cache priming         | effect tracks process age/compilation/cache hit, recovers repeatably            | `jvm-execution` (JIT compilation), startup/cache owner                                                           |
| code/config/dependency regression | persists after matched warm state; diff and profile/trace identify changed path | [Experimental method](../performance-methodology/guide.md) + mechanism owner                                     |
| rollout capacity/traffic skew     | only draining/new/particular zones; queue/utilization/replica state changed     | [Capacity planning](../capacity-planning/guide.md), `distributed-systems` (Load balancing)                       |
| GC/allocation/live-set shift      | aligned allocation/occupancy/GC phase/pause evidence and work-normalized change | `jvm-memory-gc` (Allocation profiling), GC logs, Collector and heap sizing                                       |
| connection/downstream cold state  | reconnect/DNS/TLS/pool/cache metrics and dependency latency                     | I/O/distributed/pool owner                                                                                       |
| observability overhead/config     | agent/event/cardinality/export cost changed with deploy                         | [OpenTelemetry](../opentelemetry-performance/guide.md), [Continuous profiling](../continuous-profiling/guide.md) |
| measurement epoch                 | dashboard/query/client/load generator changed                                   | [Latency statistics](../latency-statistics/guide.md), [Experimental method](../performance-methodology/guide.md) |

“Recovers after minutes” suggests lifecycle state, not specifically JIT. “Persists until
restart” suggests accumulated/reset state, not specifically code-cache exhaustion.

## “CPU is high”

First compare CPU demand per completed work, offered/accepted work, errors/retries, consumed
user/system CPU, and target versus host/cgroup scope. Establish what 100% means in the metric.
In a hypothetical measurement, a cgroup's usage reported as 12.5% of a 16-logical-CPU host is two
CPU-seconds per wall-clock second: the full average bandwidth of its two-CPU quota. If 12.5% is
already relative to that quota, it means 0.25 CPU-seconds per second. These need different
saturation hypotheses; neither percentage alone proves the cause of latency.

Keep consumed CPU separate from throttling and host steal time. In Linux CFS bandwidth
accounting, `nr_throttled` and `nr_periods` count throttling occurrences and enforcement intervals;
their ratio is not the fraction of CPU capacity lost. Quota limits CPU time per period, and an
exhausted parent quota can also throttle a child. Average usage alone does not exclude brief
quota exhaustion. Hand aligned usage/throttling deltas, quota/period, hierarchy and target
kernel/cgroup version to `jvm-platform` (Container limits) or Linux diagnostics when this distinction can
change the route; do not prescribe more threads from a low host-normalized percentage.

Before calling a stack change a cost increase, establish the event, eligible thread/process
population, window, sampling interval/selection, aggregation weight and loss. Counts, weighted
values and percentages are different quantities; dividing raw samples by operations does not
repair incompatible capture settings. In a synthetic comparison, path weight `20` out of total
`100` is 20%; the same path weight out of total `50` is 40%. Its share doubled while its selected
weight stayed constant. Cost comparison still requires compatible sampling, scope and work;
these numbers alone establish neither a regression nor its absence. Hand the raw totals and
capture settings to [Flame graphs](../flame-graph-analysis/guide.md) before selecting a code optimization.

| Evidence                                                       | Candidate/route                                                                  |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| application CPU stack materially changed under same work       | [Flame graphs](../flame-graph-analysis/guide.md), then code/mechanism owner      |
| GC worker/concurrent phase CPU and allocation/live set changed | `jvm-memory-gc` (GC logs), Allocation profiling, collector owner                 |
| compiler/deopt/code-cache evidence aligns with lifecycle       | `jvm-execution` (JIT compilation), Deoptimization, Code cache                    |
| system CPU/syscalls/faults/network/kernel stacks dominate      | `jvm-platform` (Linux diagnostics), [eBPF](../ebpf-for-jvm/guide.md) when needed |
| CPU rises because throughput/retries/background work rose      | demand/distributed/workload owner; may be expected                               |
| quota throttling or noisy host despite modest usage metric     | `jvm-platform` (Container limits), Linux diagnostics                             |
| instrumentation/export/label cost changed                      | [OpenTelemetry](../opentelemetry-performance/guide.md), profiling/metrics owner  |

Do not infer code-cache/deoptimization merely because load appears unchanged. Verify workload
mix, completed work, profiles, and runtime compilation evidence.

## “Latency is high”

Compare the full distribution, timeout/cancellation/error treatment, client/server timing,
offered/completed load, queue depth/wait, utilization, and fanout.

| Evidence                                                   | Candidate/route                                                                     |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| CPU per work rises and comparable CPU profiles localize it | CPU/code/GC/runtime owner                                                           |
| queue/pool wait and utilization approach a bound           | [Little’s law](../littles-law-and-queueing/guide.md), pool/bulkhead owner           |
| off-CPU/socket/trace dependency duration dominates         | distributed/I/O/timeout owner                                                       |
| monitor/park contention with ownership                     | `java-concurrency` (Concurrency diagnostics), lock owner                            |
| GC/safepoint/OS scheduling pause aligns                    | `jvm-memory-gc` (Pause attribution), Safepoints, `jvm-platform` (Linux diagnostics) |
| only client sees delay                                     | network/LB/client queue/timing; distributed tracing and packet/host evidence        |
| low load and low resource demand                           | verify whether service is actually slow versus idle/sparse-sample artifact          |

High latency plus low average CPU does not prove a queue, although all waiting systems involve
some queue/state. Locate where elapsed time resides and who owns the limit.

## “Memory keeps growing”

Split heap committed/used/live-after-collection, metaspace/class loaders, code cache, thread
stacks, direct buffers, native allocations, mappings/page cache/shared memory, and cgroup RSS/
working set.

| Evidence                                                                 | Candidate/route                                                                                |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| live heap floor/retained set grows under comparable work/cycles          | `jvm-memory-gc` (Heap dumps), References and leaks                                             |
| allocation rate rises but live floor stable                              | `jvm-memory-gc` (Allocation profiling), GC/capacity cost—not necessarily leak                  |
| class loader/metaspace grows with redeploy/dynamic generation            | `jvm-memory-gc` (Metaspace), `jvm-execution` (Class loading)                                   |
| direct/native category grows with heap flat                              | `jvm-memory-gc` (Off-heap memory), `jvm-execution` (JNI and FFM) where calls own it            |
| RSS differs due to committed/touched pages, code, stacks, mappings/cache | `jvm-memory-gc` (JVM memory regions), `jvm-platform` (Linux diagnostics)                       |
| cgroup OOM/exit 137                                                      | verify events/limits first; `jvm-platform` (Container limits), Linux diagnostics, memory owner |

HotSpot NMT must be enabled at startup; it cannot be started on the already running JVM.
Do not restart a failing process merely to enable it before preserving existing evidence.
Even enabled NMT is not a complete process/RSS ledger: third-party native allocations and
some library/CDS memory are outside its coverage. Flat NMT therefore does not rule out native
growth; compare OS mappings/residency and library ownership with the memory specialist.
See [JDK 25 NMT scope and lifecycle](https://docs.oracle.com/en/java/javase/25/vm/native-memory-tracking.html).

## “Throughput does not scale with concurrency”

Build a curve across enough concurrency/load points and retain latency/errors/queue/resource per
point.

| Shape/evidence                                                       | Candidate/route                                                                                      |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| plateau at one saturated resource/service center                     | [Little’s law](../littles-law-and-queueing/guide.md), [Queueing models](../queueing-models/guide.md) |
| decline with lock/pool contention                                    | `java-concurrency` (Concurrency diagnostics), `database-performance` (Connection pools)              |
| decline with GC/allocation/working-set expansion                     | allocation/GC/memory owners                                                                          |
| decline with context switching/oversubscription/quota                | thread sizing/container/Linux owners                                                                 |
| poor scaling without locks and hardware counters/topology support it | `jvm-platform` (CPU caches), `java-concurrency` (False sharing)                                      |
| downstream/DB/partition limit                                        | data-access/distributed owner                                                                        |
| load generator saturates or closed-loop masks demand                 | [Load testing](../load-testing/guide.md), [Coordinated omission](../coordinated-omission/guide.md)   |

Two thread counts and one “scaling efficiency” number rarely distinguish these mechanisms.

## “Only some instances are slow”

Match instances on service/JDK/image/config, uptime/warm-up, traffic and connection mix,
operation/data/partition ownership, zone/node/hardware, cgroup limits, sidecars, and dependency
path.

Candidates include load-balancer skew, hot shard/tenant, node contention/NUMA, throttling,
partial rollout, cold instance, leak/accumulated state, DNS/network path, and failing sidecar.
Use per-instance comparison to establish the next bounded question. When the differentiator
is still missing, name the surviving explanations and the smallest comparison that can separate
them, then route to the owner able to obtain or interpret it. Do not present an untested
candidate as the cause.

Restarting the slow instance destroys whether the cause followed the workload/shard or the
instance; preserve evidence and, when safe, observe reassignment.

## “Worse after virtual threads”

| Separating evidence                                                            | Route                                                                         |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| removed executor was the only concurrency bound; downstream/pool now saturated | `java-concurrency` (Virtual thread migration), Bulkheads                      |
| carrier pinning/compensation/task-submit evidence on target JDK                | `java-concurrency` (Virtual thread internals), Thread sizing                  |
| ThreadLocal/context/resource multiplication                                    | `java-concurrency` (Virtual thread migration), Scoped values where applicable |
| CPU-bound work exceeds effective processors                                    | concurrency bound/parallelism, not more virtual threads                       |
| synchronized/native/library behavior differs by JDK/version                    | JDK/library owner with JFR/thread evidence                                    |
| observability labels/thread assumptions break                                  | profiling/tracing/context owner                                               |

JFR event availability/default thresholds differ across Java 21/25 and builds. No event does
not prove no pinning or scheduling issue; inspect effective metadata/configuration.

## “Slower after a JDK upgrade”

Treat the JDK as a multi-factor epoch:

- JVM defaults/ergonomics and removed/ignored flags;
- GC/JIT/runtime implementation;
- CPU/container detection and security providers/TLS;
- JFR/agent/instrumentation compatibility;
- library/framework behavior under the new JDK;
- class-data/AOT caches and rebuild validity;
- container image/kernel/CA/locale/time-zone changes bundled with it.

Use `jvm-execution` (JDK upgrades) and compare effective flags/logs/profiles under matched artifacts/
workload. A default collector change must be observed, not assumed.

## “The measurement looks wrong”

Check:

- metric semantics, aggregation and percentile estimator/window;
- success/error/timeout/cancellation inclusion;
- client versus server clock and coordinated omission;
- offered versus completed load and generator saturation;
- sampling/label cardinality/drop and histogram bounds;
- warm-up/steady-state/memory accumulation and test duration;
- benchmark dead-code/constant-folding/fork artifacts;
- dashboard query/filter/time-zone and rollout cohort.

Route to [Latency statistics](../latency-statistics/guide.md), [Coordinated omission](../coordinated-omission/guide.md), [Load testing](../load-testing/guide.md),
[JMH](../jmh-microbenchmarks/guide.md), [Metrics](../metrics-and-cardinality/guide.md), or [Experimental method](../performance-methodology/guide.md) before tuning.

## Minimal discriminating plan

When several branches survive, write a table:

| Hypothesis | Predicts | Existing evidence | Cheapest safe discriminator | Result |
| ---------- | -------- | ----------------- | --------------------------- | ------ |

Rank by information gained per risk/cost in the current environment. Several existing signals
can be read in parallel; intrusive collection remains serialized and budgeted. Choose the next
discriminator that can change the route or decision, rather than collecting for every imaginable
branch. Hand off once the question and evidence are sufficient for a specialist to advance it;
confirmation of the whole mechanism can remain that owner's work. If available evidence already
supports the goal, record no change and a condition for reopening the investigation.

## CPU and profile comparison references

- [Linux 6.6 CFS bandwidth: quota, throttling counters and hierarchy](https://kernel.org/doc/html/v6.6/scheduler/sched-bwc.html)
- [Linux 6.6 cgroup v2 CPU interface: usage, quota and throttling units](https://www.kernel.org/doc/html/v6.6/admin-guide/cgroup-v2.html#cpu)
  — use the interface and documentation matching the target kernel and cgroup version.

- [Flame Graphs: profile population and frame width](https://www.brendangregg.com/flamegraphs.html)
- [async-profiler options: event-dependent intervals, samples and total weight](https://github.com/async-profiler/async-profiler/blob/master/docs/ProfilerOptions.md)
  — check the documentation matching the producing version; this is evidence interpretation,
  not a prescription to collect another profile.
