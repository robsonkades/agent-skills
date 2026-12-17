# Incident triage and observability

## Minimum evidence

Start with the symptom and existing time-aligned evidence. Record exact JDK/vendor/build and
CPU/container limits; select lifecycle/resource metrics, scheduler state, repeated thread views or
JFR/profiles that distinguish the plausible causes. A narrow configuration or feasibility question
may not need every capture. Thread and stack artifacts can contain sensitive paths/context; secure
their storage and retention.

Use:

```bash
# Platform threads, locks and platform deadlock detection.
jcmd <pid> Thread.print -l

# Tracked platform and virtual threads/containers on Java 21+.
jcmd <pid> Thread.dump_to_file -format=json threads.json
```

The second is not a globally simultaneous snapshot and the Java 25 `HotSpotDiagnosticMXBean.dumpThreads`
contract permits only some virtual threads depending on tracking/runtime support. Traditional
output excludes virtual threads.
See [Concurrency diagnostics](../concurrency-diagnostics/guide.md) for exact interpretation.

## Scheduler evidence (Java 24+)

`VirtualThreadSchedulerMXBean` exposes pool size, estimated mounted/queued counts and target
parallelism. Correlate:

| Scheduler/CPU shape                                                  | Candidate interpretation                                         |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| queued rises, CPU saturated/throttled, CPU-heavy VT stacks           | CPU demand exceeds effective capacity                            |
| pool grows above target during identified compensatable JDK blocking | carrier capture with compensation; confirm operation/build       |
| pin events plus queued rise/latency                                  | pinning may constrain carriers; inspect native/foreign/VM reason |
| many parked VTs, scheduler queue low                                 | cheap waiting; inspect protected resource/queue age instead      |
| live/retained VTs rise after caller timeout                          | residual task lifetime; check cancellation and admission policy  |

Pool, mounted and queued counts may return `-1` when unknown; parallelism is a target, not
another live count. Pool size includes idle carriers, so a value above target alone does not prove
current blocking or pinning; inspect recent target changes and time-aligned stacks/progress.
Mounted is not identical to consuming CPU and queued is not all live or parked requests. Use trends
with application progress; residual work can be intentional or still terminating, so a single
post-timeout observation does not prove a leak.

Compensation for JDK-recognized blocking differs from pinning. Operations explicitly marked through
OpenJDK 25 GA's internal `Blocker` path can request spare carriers; arbitrary native/foreign calls do
not gain that integration merely by blocking. `jdk.virtualThreadScheduler.maxPoolSize` bounds
supported compensation; it does not enable automatic replacement for pinned carriers. Identify the
actual API, runtime build and blocking path before changing scheduler limits, and keep task/resource
admission bounds separate. Route deeper mechanism analysis to [Virtual thread internals](../virtual-threads-internals/guide.md).

## JFR event selection

Potential signals include virtual-thread pin/submit-failure/start/end, monitor enter/wait, park,
socket/file I/O and thread sleep. Inspect the active recording configuration: event availability,
enablement and thresholds vary. Short filtered events and unfinished duration events may be
absent; absence is not proof that blocking or pinning did not occur.

JEP 491 removes monitor-only pinning on JDK 24+ with default locking. Check effective locking mode
before ruling this cause out: HotSpot 24 GA retains it with deprecated `LockingMode=1`, unlike the
default `LockingMode=2`; it was also observed on Temurin 25.0.3 with legacy mode. Establish why a
nondefault mode was selected and compare the supported default in an isolated test before proposing
a configuration change or lock rewrite. A `jdk.JavaMonitorEnter` contention event is
still relevant for latency even though it is not a pin. Inspect remaining pin reasons/operations and
stacks, including native/foreign callbacks and residual VM frames such as class initialization on
HotSpot 25. Do not infer application JNI merely from a VM-frame pin. Confirm impact with scheduler
queue and completion latency; route version-specific mechanisms to [Virtual thread internals](../virtual-threads-internals/guide.md).

## Profile choice

CPU profile answers where scheduled CPU went. Wall-clock profile can expose elapsed time in locks,
I/O and other waits when the profiler supports the target/runtime. Compare both over the same load
window. Low CPU does not mean no bottleneck; high CPU does not distinguish useful computation from
spin/contention.

## Symptom trees

### Workers wait while ready children remain queued

Trace each parent's awaited Future to its executor and resource needs. If all worker slots are
held by parents whose children need those slots, investigate task dependency starvation before
interpreting low CPU as spare capacity. Repeat the check for permits/connections held across child
waits, including with virtual threads. Use the dependency test in
[Sizing and adoption experiments](sizing-and-adoption.md) before changing pool size.

### Latency rose after virtual-thread migration

```text
Did useful CPU saturate/throttle?
  yes -> profile CPU; bound/isolate CPU-heavy phases
  no  -> did dependency/resource in-flight or wait rise?
          yes -> restore resource-local admission/deadline
          no  -> did retained thread/task/context state rise?
                  yes -> inspect ThreadLocal/captured state and queueing
                  no  -> compare provider/JFR wall evidence and deployment changes
```

### Scheduler queue grows

```text
CPU-ready virtual threads dominate?
  yes -> CPU capacity/parallelism problem
  no  -> pin/native/foreign/VM or carrier-capturing operation visible?
          yes -> update/isolate operation; validate impact
          no  -> check CPU quota, scheduler configuration, submit failures and runtime defects
```

### Shutdown hangs

```text
Which owner accepted each remaining task?
  -> was interruption/cancellation delivered?
  -> did the task observe it?
  -> does provider cancellation release the resource?
  -> is executor close waiting orderly without a bounded external grace policy?
```

## Avoid evidence destruction

Do not first raise scheduler parallelism, expand connection/thread pools, add retries or rewrite
`synchronized`. Those changes alter queueing and wait evidence. Capture the baseline, state a predicted
signal change, make one reversible intervention, and validate useful progress plus resource recovery.

## References

- [Java 25 virtual threads](https://docs.oracle.com/en/java/javase/25/core/virtual-threads.html)
- [Java 25 `VirtualThreadSchedulerMXBean`](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.management/jdk/management/VirtualThreadSchedulerMXBean.html)
- [JEP 444: executing virtual threads and pinning](https://openjdk.org/jeps/444) — distinguishes
  compensated carrier capture from pinning; apply the JEP 491 boundary below for monitor behavior.
- [OpenJDK 25 GA `Blocker`](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/jdk/internal/misc/Blocker.java) —
  explicit internal integration for compensatable blocking, not an application API.
- [Java 25 `HotSpotDiagnosticMXBean`](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.management/com/sun/management/HotSpotDiagnosticMXBean.html)
- [JEP 491](https://openjdk.org/jeps/491)
- [HotSpot 24 GA locking modes and default](https://github.com/openjdk/jdk/blob/jdk-24-ga/src/hotspot/share/runtime/globals.hpp)
- [HotSpot 24 GA legacy monitor pinning guard](https://github.com/openjdk/jdk/blob/jdk-24-ga/src/hotspot/share/runtime/continuationFreezeThaw.cpp)
- [OpenJDK class-initialization preemption change](https://github.com/openjdk/jdk/pull/27802) —
  explains VM-frame pinning paths; check the deployed build rather than assuming later changes apply.
