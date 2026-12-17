# Choosing a profile

## From symptom to discriminating evidence

| Observed state              | Competing hypotheses                                                            | First evidence                                                      | Escalate when                                   |
| --------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------- |
| high CPU per completed work | application compute, GC, JIT, native/kernel, spin/instrumentation               | per-thread/process/cgroup CPU + CPU stacks + JFR runtime chronology | native/kernel/PMU/JIT detail remains ambiguous  |
| high latency, modest CPU    | queue/pool/downstream I/O, locks, pause/throttling, load skew, client timing    | service/trace/queue + JFR duration events + wall/off-CPU stacks     | kernel/network or logical owner is missing      |
| frequent/expensive GC       | high allocation, live set, humongous/reference/card work, heap/collector policy | GC logs/JFR + work-normalized allocation/occupancy                  | allocation site/lifetime/retention is needed    |
| RSS/native growth           | heap commitment, stacks, direct/native, mappings/page cache, leak               | cgroup/proc + NMT if enabled + JFR/memory evidence                  | native allocation/core/heap artifact required   |
| liveness/deadlock           | monitor/park/queue/dependency/scheduler/GC/safepoint                            | repeated thread/task dumps + lock/JFR/OS state                      | attach fails or native owner requires core/eBPF |
| startup/readiness           | class loading, JIT/AOT, cache/connection/data init, probes                      | JFR from start + readiness phase markers                            | compilation/class/I/O owners need targeted data |
| one pod/tenant/operation    | traffic/data/host/version/lifecycle skew                                        | segmented metrics/traces and compatible control                     | context-aware profile is safe and bounded       |

The table identifies potentially discriminating evidence, not a required bundle or a fix. Reuse
adequate supplied evidence and add a source only for a consequential unresolved hypothesis.

## Which clock or event?

### CPU/event sampling

Use when the decision concerns compute capacity or a CPU/PMU event. Confirm whether samples
include Java, native, JVM service, and kernel frames; whether selection is per CPU consumed or a
sampler policy; and whether throttling/loss exists. Normalize CPU cost per completed work where
appropriate.

### Wall/off-CPU sampling

Wall sampling locates where eligible threads reside during elapsed time, including CPU work.
Dedicated off-CPU profiling instead targets descheduled intervals; confirm the tool's mechanism
and state filters before treating either as a blocked-time measurement. Preempted runnable
threads and wakeup-to-run delay can contribute to scheduler-based off-CPU time. A CPU-heavy
stack there does not alone prove a hidden lock or a broken profiler; separate runnable delay
from resource waiting with scheduler evidence when that distinction changes the diagnosis.
Wall mixes healthy idleness and harmful waiting unless split by role/state/work. With many
threads, event volume and overhead can be large. It cannot by itself identify the resource owner
or request critical path.

### Duration events

Use JFR/app/trace events for typed start/duration/fields. Thresholds censor short events and
event coverage may omit async work or certain APIs. Summed durations across threads overlap.
Inspect event schema/settings and correlate with request/work identifiers carefully.

Timing an operation and publishing its event are separate steps. The JFR `Event` API writes on
`commit()`, not `begin()` or `end()`. In OpenJDK 25, `Unsafe_Park` commits the platform-thread
park event after the underlying park returns. A dump taken while that park remains in progress
can contain no event for it, even though the elapsed wait already exceeds the threshold. This is
a visibility limit, not evidence of no wait or a reason to lower the threshold.

Check the emission point for the actual event/JDK. For a live hang, use thread/task dumps or
appropriate wall/scheduler evidence within the recovery budget. If the operation later finishes
while recording remains active, a later artifact may capture its full duration. Do not force
completion, prolong an incident, or treat every event type as having identical lifecycle rules.

### Allocation events

Use when the question is creation rate/site. Determine whether weight is estimated bytes,
actual bytes, event count, TLAB event, or sampled object. Allocation is not retention. Compare
per work and verify whether GC/user outcome changes.

If post-GC growth makes retention the question, class counts and shallow-byte histograms can
locate growing populations, but a large array class does not identify the object keeping those
arrays alive. Reuse those statistics when the decision needs only population/growth evidence.
For owner, retaining-path or retained-size attribution, pass the existing heap graph, capture
population/GC context and suspected lifecycle to `jvm-memory-gc` (Heap dumps); expect reference-path
evidence, not attribution from the allocation stack. If that skill or a suitable graph is
unavailable, state the ownership gap and propose a capture only within the incident budget.

### Lock events

Use when contention is supported by monitor/park/thread evidence. Thresholded lock profiles
select only qualifying waits and may cover several mechanisms differently by tool/version.
Application queues, pool acquisition, I/O, condition waits, and lock ownership need separate
evidence.

## Event opportunity and zero results

For every expected event, estimate opportunity:

```text
eligible operations/threads/allocations during window
* fraction reaching the emission point (where completion is required)
* fraction above threshold or selected by sampler
* target/filter coverage
= expected recorded population before loss
```

When zero appears:

1. Was the target/load active during the exact recording time?
2. Does the event exist and support this platform/JDK/tool?
3. Was it enabled with the intended threshold/period/throttle/stack/filter?
4. Did the operation reach its commit/emission point before the dump or recording stopped?
5. Did the parser/view include the right event and schema?
6. Did buffers/rate/memory/disk lose or suppress it?
7. Does an applicable existing positive control validate coverage, or is a bounded new control needed?
8. Only then report no qualifying observed events, bounded to this window/configuration.

`jfr summary` validates actual file event counts; metadata validates schemas. Neither alone
proves the application had an opportunity to emit an event.

Concurrent JFR recordings can combine event settings and share recorded data. A recording's
disabled event or higher threshold is not a strict filter on its output file. Inspect other
recordings, active settings where available and actual events before diagnosing a mismatch.

## Adequacy model

For an unweighted random sample, expected count of a frame with share `p` is roughly `N*p`, but
real profilers introduce clustering, autocorrelation, weighting, batching, rate limits, and
selection bias. Use this only for planning.

Design adequacy by:

- minimum frame/event contribution relevant to the decision;
- expected total selected events/weight;
- independent recording repetitions/blocks;
- acceptable unknown/truncated/lost fraction;
- confidence/power needed for a comparison;
- overhead and incident duration.

A frame absent from 100 total samples could still be material. “About 100 samples on the frame”
is not a universal confidence rule. Follow [Latency statistics](../latency-statistics/guide.md) for inference and
[CI regressions](../performance-regression-ci/guide.md) for gates.

## Warm-up and lifecycle

For steady-state evidence, monitor:

- throughput/latency/error per stable work mix;
- compilation/deoptimization/code-cache activity;
- heap occupancy/allocation/GC cycles;
- connection/cache/data initialization;
- traffic ramp/autoscaling/readiness;
- background/scheduled work.

Declare the stability window and acceptable drift. For startup/warm-up incidents, retain all
these phases instead of waiting them away.

## Target population

Choose among:

- whole JVM including GC/JIT/native service threads;
- application platform-thread roles;
- logical virtual-thread/task population where tool supports it;
- one operation/workload cohort with bounded context;
- one affected instance and matched healthy control;
- host/cgroup/process family for interference.

Filtering after collection changes analysis but not always collection overhead. Thread-name or
frame filters can misclassify idle/reused/carrier threads. Record inclusion/exclusion and the
fraction of total weight retained.

## Complementary pairs

| Pair                                  | Why                                                               |
| ------------------------------------- | ----------------------------------------------------------------- |
| CPU stacks + GC/JIT JFR               | split application versus runtime CPU and phase chronology         |
| wall stacks + typed JFR waits + trace | location, mechanism, and critical-path ownership                  |
| allocation profile + GC log/JFR       | source plus collector consequence                                 |
| JFR + host/cgroup metrics             | JVM chronology plus scheduler/resource enforcement                |
| affected profile + matched control    | isolate cohort-specific mechanism, subject to experimental design |

Do not run complementary tools concurrently unless timestamps must align and combined overhead
is calibrated. Sequential captures can miss transients; decide the trade explicitly.

## Virtual threads

Java 21 and 25 differ materially, including synchronization pinning changes from JEP 491 in
Java 24 and newer JFR features. Record active runtime flags as well as the build: HotSpot JDK 25's
default lightweight locking avoids monitor-induced pinning, while its deprecated legacy
`-XX:LockingMode=1` retains that behavior. The mode changes the expected event opportunity and
positive control; changing it is a separate runtime decision. Check:

- target-JDK virtual-thread event types/settings and stock enablement;
- whether thread dumps include logical virtual threads and at what cost;
- whether profiler stacks reconstruct mounted logical frames or mainly carriers;
- unmounted/parked task visibility;
- context propagation and carrier-name misattribution;
- pool/bulkhead removal and downstream concurrency.

No pinned event can mean below threshold/disabled/post-JEP behavior, not proof that virtual
threads are healthy.

## Production decision table

| Constraint                                | Prefer                                                  | Caveat                                                          |
| ----------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------- |
| no new privilege/agent; JVM events enough | existing/native JFR                                     | attach/storage/config/event coverage still required             |
| precise targeted CPU/native stacks        | async-profiler                                          | engine/access/stack/version/overhead validation                 |
| history before alert                      | calibrated continuous JFR/profiler                      | permanent cost, retention, evidence-quality operations          |
| very short recovery budget                | preserve existing evidence                              | new capture may miss or worsen incident                         |
| restrictive container                     | JFR or supported timer engine                           | changed engine semantics; debug container/attach may still fail |
| sensitive multi-tenant system             | aggregate/minimal context and approved targeted capture | profiles can expose code/tenant information                     |

## Capture proposal template

```text
Question:
Selected event/tool and why:
Alternative not chosen and why:
Target population and workload/lifecycle window:
Weight/denominator and minimum observable contribution:
Duration/interval/threshold/stack/filter:
Expected count/weight and controls:
Overhead/storage/privilege/privacy bounds and abort:
Artifact validation and owning analysis skill:
```

## Sources for visibility and clock limits

- [Eclipse MAT shallow versus retained heap](https://help.eclipse.org/latest/topic/org.eclipse.mat.ui.help/concepts/shallowretainedheap.html)
  distinguishes an object's own bytes from the graph of objects retained through it.
- [JDK 25 `Event` API](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/Event.html)
  specifies begin/end versus commit and threshold behavior.
- [OpenJDK 25 `Unsafe_Park`](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/share/prims/unsafe.cpp)
  shows the platform-thread park event committed after the park returns; this is implementation
  evidence for that JDK, not a guarantee for every event or JVM.
- [OpenJDK 25 locking-mode defaults](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/share/runtime/globals.hpp)
  and [continuation freezing](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/share/runtime/continuationFreezeThaw.cpp)
  distinguish default lightweight locking from the retained legacy monitor-pinning path.
- [Linux scheduler documentation](https://docs.kernel.org/scheduler/sched-design-CFS.html)
  explains runnable tasks and preemption.
- [BCC `offcputime` implementation](https://github.com/iovisor/bcc/blob/master/tools/offcputime.py)
  demonstrates switch-out/switch-in timing and optional state filtering; inspect the deployed
  tool's version rather than assuming every off-CPU engine uses the same population.
