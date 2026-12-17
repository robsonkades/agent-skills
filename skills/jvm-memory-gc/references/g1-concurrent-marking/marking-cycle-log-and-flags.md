# The marking cycle, its log and its flags

## The cycle from trigger to mixed collection

```
Cycle initiation requested
  |  occupancy check exceeds the effective IHOP (initial value or adaptive prediction),
  |  or a humongous allocation requests a cycle (cause: G1 Humongous Allocation),
  |  or an explicit/other GC cause requests a cycle; see the cause and effective flags
  v
Pause Young (Concurrent Start)     STW, piggybacked on a young GC —
                                   marks roots, arms the SATB write barrier
Concurrent Mark Cycle              wrapper line; "Concurrent Undo Cycle" instead means
                                   policy no longer needs full marking (JDK 17+; see below)
Concurrent Scan Root Regions       concurrent — scans recorded root memory ranges above TAMS,
                                   including survivor and old regions
Concurrent Mark                    concurrent — contains:
  Concurrent Mark From Roots         walks the graph using the mark bitmap and TAMS;
                                     local SATB buffers flush into the global queue
  Concurrent Preclean                processes discovered references early
Pause Remark                       STW — drains the global SATB queue, finalises the
                                   bitmap, unloads classes
Concurrent Rebuild Remembered Sets
  and Scrub Regions                concurrent — builds RSets for the regions selected as
                                   collection candidates (JDK 20, JDK-8210708)
Pause Cleanup                      STW — finalises the candidate list
Concurrent Clear Claimed Marks     concurrent — bookkeeping
Concurrent Cleanup for Next Mark   concurrent — resets the bitmap for the next cycle
  |  only if marking candidates are available at Cleanup;
  |  otherwise resume young-only collections
  v
Pause Young (Prepare Mixed)        one more young GC
Pause Young (Mixed) × N            selects candidates using the bitmap's liveness data
```

`Pause Cleanup` duration depends on workload and environment. `Concurrent Cleanup for Next Mark`
is, by definition, not a pause; a report calling it a short STW pause is self-contradictory.
`Concurrent Cleanup` without a suffix is a pre-JDK-20 name.

On JDK 25, a humongous-triggered concurrent-start pause rechecks whether marking is still
needed after the pause. It can choose `Concurrent Undo Cycle`, for example after eager reclaim
reduces occupancy. Undo cleans up the prepared cycle without the normal tracing, Remark or
Cleanup sequence; its presence alone is not an aborted-marking failure. Inspect the trigger,
post-pause occupancy and subsequent headroom rather than assuming which objects were reclaimed.

A concurrent start is not proof of an IHOP crossing. On the pinned JDK 25 build,
`System.gc()` with `-XX:+ExplicitGCInvokesConcurrent` can request a concurrent cycle below
the threshold. Other cause-driven paths include configured periodic collection and code-cache
requests. Use `gc+ergo=debug` to distinguish `requested by GC cause` from an occupancy request;
`gc+ergo+ihop=debug` alone does not cover both paths. Investigate the initiating caller or
policy and its application impact before changing IHOP. Do not infer that every `System.gc()`
uses the concurrent path or disable explicit collection merely to hide its log entry.

## A complete-cycle excerpt, previously captured on JDK 25

Written with `-Xlog:gc*,gc+marking=debug:file=gc.log:uptime,level,tags` (`time` omitted
here for width). The marking phases sit under the `gc,marking` tag at `info`; `gc*` alone
already includes them.

```
[10.255s][info ][gc,start   ] GC(2625) Pause Young (Concurrent Start) (G1 Evacuation Pause)
[10.255s][info ][gc,heap    ] GC(2625) Old regions: 209->223
[10.255s][info ][gc         ] GC(2625) Pause Young (Concurrent Start) (G1 Evacuation Pause) 224M->224M(256M) 1.254ms
[10.255s][info ][gc         ] GC(2626) Concurrent Mark Cycle
[10.255s][info ][gc,marking ] GC(2626) Concurrent Scan Root Regions
[10.255s][info ][gc,marking ] GC(2626) Concurrent Scan Root Regions 0.045ms
[10.255s][info ][gc,marking ] GC(2626) Concurrent Mark
[10.255s][info ][gc,marking ] GC(2626) Concurrent Mark From Roots
[10.256s][info ][gc,marking ] GC(2626) Concurrent Mark From Roots 0.891ms
[10.256s][info ][gc,marking ] GC(2626) Concurrent Preclean
[10.256s][info ][gc,marking ] GC(2626) Concurrent Preclean 0.007ms
[10.256s][info ][gc,start   ] GC(2626) Pause Remark
[10.257s][info ][gc         ] GC(2626) Pause Remark 234M->166M(256M) 0.460ms
[10.257s][info ][gc,marking ] GC(2626) Concurrent Mark 1.470ms
[10.257s][info ][gc,marking ] GC(2626) Concurrent Rebuild Remembered Sets and Scrub Regions
[10.257s][info ][gc,marking ] GC(2626) Concurrent Rebuild Remembered Sets and Scrub Regions 0.369ms
[10.257s][info ][gc,start   ] GC(2626) Pause Cleanup
[10.257s][info ][gc         ] GC(2626) Pause Cleanup 166M->166M(256M) 0.026ms
[10.257s][info ][gc,marking ] GC(2626) Concurrent Clear Claimed Marks
[10.257s][info ][gc,marking ] GC(2626) Concurrent Clear Claimed Marks 0.008ms
[10.257s][info ][gc,marking ] GC(2626) Concurrent Cleanup for Next Mark
[10.258s][info ][gc,marking ] GC(2626) Concurrent Cleanup for Next Mark 0.061ms
[10.258s][info ][gc         ] GC(2626) Concurrent Mark Cycle 2.086ms
[10.258s][info ][gc         ] GC(2627) Pause Young (Prepare Mixed) (G1 Evacuation Pause) 139M->135M(256M) 1.359ms
[10.279s][info ][gc         ] GC(2628) Pause Young (Mixed) (G1 Evacuation Pause) 172M->170M(256M) 2.126ms
```

Three things to read off it:

- The cycle has its **own GC id** (`GC(2626)`), one higher than the concurrent-start pause.
  A parser that groups by id must not expect the marking lines under the pause's id.
- `Pause Remark 234M->166M` drops occupancy: cleanup around remark can reclaim eligible empty/
  humongous regions. Trend concurrent-start occupancy with effective threshold, current old
  capacity, old-allocation rate, cycle time and subsequent mixed reclaim; a rising series alone
  does not prove the predictor is behind.
- `-Xlog:gc+ergo+ihop=debug` logs qualifying above-threshold initiation checks, not every
  pause or every below-threshold decision:

```
[gc,ergo,ihop] GC(2625) Request concurrent cycle initiation (occupancy higher than threshold) occupancy: 234881024B allocation request: 0B threshold: 120795955B (45.00) source: end of GC
[gc,ergo,ihop] GC(2640) Do not request concurrent cycle initiation (still doing mixed collections) occupancy: ... threshold: ... source: end of GC
[gc,ergo,ihop] Request concurrent cycle initiation (occupancy higher than threshold) ... source: concurrent humongous allocation
```

Here the parenthesized percentage divides the effective threshold by current total heap capacity.
For predictor updates and `prediction active`, use `gc+ihop=debug`: its basic and adaptive rows
use different denominators (target occupancy versus internal target occupancy). Compare bytes,
the named denominator and predictor state; no ergo line is not proof that a cycle was unnecessary.

The occupancy fields also measure different things on this pinned build:

| Log field                                                  | Measured quantity                                                    | Use                                                                                      |
| ---------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `gc+ergo+ihop` `occupancy`                                 | Capacity of old and humongous regions: their count times region size | Add the logged pending `allocation request`; compare the sum with this check's threshold |
| `gc+ihop` basic `current occupancy` / adaptive `occupancy` | Total heap-used bytes, including young                               | Predictor context, not the numerator of the initiation check                             |
| Pause summary `before->after(capacity)`                    | Total heap-used bytes at the pause boundaries, and heap capacity     | Collection outcome, not the earlier initiation decision                                  |

An ordinary above-threshold check requests a later concurrent-start pause; the request and the
pause need not have identical occupancy or threshold. A humongous request can count an allocation
that has not happened yet. Correlate the request's source/time, pause cause and predictor update
order before concluding that a configured percentage was ignored. Without those rows, total
occupancy alone cannot establish either an IHOP violation or a healthy predictor.

## Completed marking without useful mixed reclaim

First distinguish a complete cycle from a log that merely ends before the next pause. Cleanup
can legitimately request young-only collections when there are no marking candidates. A completed
mark is liveness information, not a promise of reclaimable garbage or a fixed number of mixed GCs.

On the pinned JDK 25 build, ordinary marking candidates need live bytes strictly below the
region-size-scaled `G1MixedGCLiveThresholdPercent`, suitable remembered-set information and other
eligibility checks. Candidate pruning uses `G1HeapWastePercent` before grouping while preserving
minimum progress; mixed continuation then depends on remaining marking candidates. Do not import
an older release's per-pause waste-threshold stopping formula. `G1MixedGCCountTarget` spreads work;
it does not guarantee that many pauses. These are diagnostic mechanisms, not proposed flag values.

Alongside the base log, use `-Xlog:gc+ergo=debug,gc+ergo+cset=debug` for candidate creation,
pruning and policy decisions. For example, JDK 25 can report
`request young-only gcs (candidate old regions not available)` after successful marking.
Correlate those decisions with region liveness, old allocation and actual reclaimed space:

- No candidates with sufficient headroom and acceptable application outcomes supports no change.
- Little reclaim with sustained pressure requires distinguishing genuinely retained live data,
  expensive/ineligible candidates and allocations consuming reclaimed space. Earlier marking
  cannot reclaim objects that remain live; candidate admission changes can add copying work.

Pass the cycle, effective policy, candidate evidence, headroom and application budget to
[G1 tuning](../g1-tuning-for-slo/guide.md) if selecting an experiment is needed. If unavailable, report the supported
mechanism and next discriminating measurement without guessing replacement values.

## Humongous allocation in the log

There is no `Humongous allocation …` info line on JDK 25. A humongous allocation shows up
as the **cause** of a concurrent-start pause and, per region, at `gc+humongous=debug`:

```
[gc         ] GC(2633) Pause Young (Concurrent Start) (G1 Humongous Allocation) 180M->176M(256M) 1.1ms
[gc,humongous] GC(2634) Humongous region 221 (object size 3145744 @ 0x...) remset 0 code roots 0 marked 0 pinned count 0 reclaim candidate 1 type array 1
[gc,humongous] GC(2634) Reclaimed humongous region 221 (object size 3145744 @ 0x...)
```

`reclaim candidate 0` means ineligible in that pause, not necessarily until the next complete
cycle. Inspect all eligibility fields and subsequent pauses before attributing retained pressure.

## Logging flags

```bash
# base, needed for everything else to be interpretable
-Xlog:gc*:file=gc.log:time,uptime,level,tags:filecount=5,filesize=20m

# marking mechanics plus mark-stack expansion/allocation messages on plain gc
-Xlog:gc=debug,gc+marking=debug:file=gc_mark.log

# GC-cause requests, qualifying occupancy checks and predictor updates
-Xlog:gc+ergo=debug,gc+ergo+ihop=debug,gc+ihop=debug:file=gc_ihop.log

# humongous regions, per young pause
-Xlog:gc+humongous=debug:file=gc_hum.log

# remembered set, to correlate RSet cost with marking duration
-Xlog:gc+remset=trace:file=gc_remset.log
-XX:+UnlockDiagnosticVMOptions -XX:G1SummarizeRSetStatsPeriod=1
```

`-XX:+G1SummarizeConcMark` appears in runbooks written before 2017 and was removed by the
unified logging work (JEP 158, JDK 9). It has no replacement of the same shape;
`-Xlog:gc+marking=debug` covers the marking mechanics.

**`-XX:+G1SummarizeRSetStats` is gone too**, and it fails the loud way. Executed on Temurin 11,
17, 18, 19, 20, 21, 24 and 25 — every one of them answers:

```
Unrecognized VM option 'G1SummarizeRSetStats'
Did you mean 'G1SummarizeRSetStatsPeriod=<value>'?
Error: Could not create the Java Virtual Machine.
```

Those historical probes do not establish every vendor/update; check the target. The JVM names the survivor.
`-XX:G1SummarizeRSetStatsPeriod=<n>` (diagnostic, default `0` = off) prints the summary every
_n_ GCs. Paired with `gc+remset=trace` that covers RSet overhead.

**`-XX:+G1EagerReclaimHumongousObjects` was removed in JDK 20.** It is experimental with default
`true`, accepted on 11 through 19, and `Unrecognized VM option` from 20 — measured on each of
those releases. Its companion `G1EagerReclaimHumongousObjectsWithStaleRefs` has the same
lifetime. A tuning post written before 2023 will still recommend it, and it stops a modern JVM
from starting.

## Tuning and diagnostic flags

Defaults below were read with `-XX:+PrintFlagsFinal` on Temurin 25.0.3 (24 CPUs, 32 GB);
ergonomic values change with the machine.

| Flag                                                              | Default (JDK 25)                                | Controls                                                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `-XX:InitiatingHeapOccupancyPercent`                              | 45, product                                     | Initial marking threshold; the fixed threshold when adaptive IHOP is off                         |
| `-XX:+G1UseAdaptiveIHOP`                                          | `true`, product                                 | Enables adaptive prediction of the trigger point                                                 |
| `-XX:G1AdaptiveIHOPNumInitialSamples`                             | 3, experimental                                 | Observation count before the adaptive predictor can replace the initial value                    |
| `-XX:G1EagerReclaimRemSetThreshold`                               | experimental, ergonomic — 16 on 17–24, 32 on 25 | Remembered-set entry count above which a humongous region stops being eligible for eager reclaim |
| `-XX:ConcGCThreads`                                               | `(ParallelGCThreads + 2) / 4`, ergonomic        | Threads dedicated to concurrent marking; 5 with `ParallelGCThreads=18` here                      |
| `-XX:G1ConcMarkStepDurationMillis`                                | 10, product                                     | Target concurrent marking step duration in milliseconds; not a fixed safepoint polling interval  |
| `-XX:MarkStackSize` / `-XX:MarkStackSizeMax`                      | 4194304 / 536870912, ergonomic                  | Initial and maximum logical stack capacities; see the allocation-unit caveat below               |
| `-XX:G1SATBBufferSize` / `G1SATBBufferEnqueueingThresholdPercent` | 1024 entries / 60%, product                     | Buffer capacity and retained percentage after filtering that selects enqueue versus buffer reuse |
| `-XX:G1HeapRegionSize`                                            | ergonomic (heap/2048, clamped 1–32 MiB)         | Humongous threshold `> size/2`; explicit max: 64-bit 512 MiB (since JDK 18), 32-bit 32 MiB       |

```bash
java -XX:+PrintFlagsFinal -version | grep -E "InitiatingHeapOccupancyPercent|G1UseAdaptiveIHOP|ConcGCThreads|MarkStackSize"
java -XX:+UnlockExperimentalVMOptions -XX:+PrintFlagsFinal -version | grep -E "G1EagerReclaim|G1AdaptiveIHOP"
java -XX:+PrintFlagsFinal -version | grep -Ei 'InitiatingHeapOccupancyPercent|IHOP'
java -XX:+PrintFlagsFinal -version | grep SATB
```

The [JDK 27 release notes](https://www.oracle.com/java/technologies/javase/27-relnote-issues.html#JDK-8227106)
confirm that `-XX:InitiatingHeapOccupancyPercent` is a deprecated alias for `-XX:G1IHOP`.
The [JDK 27 GA flag table](https://github.com/openjdk/jdk/blob/jdk-27-ga/src/hotspot/share/runtime/arguments.cpp)
schedules obsolescence in 28 and expiration in 29; recheck the target release before relying on
that schedule. Keep the original name for the JDK 25 baseline. The explicit alternatives above find either name;
`grep -i ihop` alone does not match `InitiatingHeapOccupancyPercent`. These probes describe
their own invocation, so use the target executable and effective options when checking its configuration.

In the pinned JDK 25.0.3 G1 allocator, mark-stack capacities are measured in task-entry slots,
despite the shared flag help calling them bytes. Slots are grouped into chunks that include a
link, and capacity is aligned/rounded before native allocation. With Temurin 25.0.3+9 on Windows
x64, a 64 MiB heap, two active processors and `MarkStackSizeMax=131072`, startup probes using
16,384 and 65,536 configured slots produced 16 and 64 chunks with 128 KiB and 512 KiB
reserved/committed for their native backing. This corroborates that build's eight-byte slots,
not a universal multiplier or a resident-memory ceiling. The maximum is a growth limit, not
memory already allocated; account for rounding, chunk metadata and actual reserved/committed
memory before changing a native budget. See the pinned allocator and structure sources below.

For SATB, a full buffer is filtered before deciding whether to enqueue it or reuse its freed
slots. The 60% setting tests retained entries after filtering; it is not a trigger that flushes
every buffer when the mutator has merely filled it to 60%. Explicit flush paths also exist.

## How the adaptive predictor decides

With `G1UseAdaptiveIHOP=true`, `InitiatingHeapOccupancyPercent` is the initial threshold used until
the predictor has enough samples (`G1AdaptiveIHOPNumInitialSamples`). Once calibrated, G1
estimates the old generation's observed growth rate in bytes per second and the historical
mutator time from the end of concurrent-start GC to the first mixed collection (not just
`Mark From Roots`, and excluding intervening pauses),
then predicts a trigger intended to leave reclamation headroom — generally not at 45%.
This is a prediction, not a guarantee that old cannot fill. Young-space allowance and reserve/
waste margins also contribute; inspect the target's logged bytes and prediction state.

Consequences worth predicting correctly:

- A traffic peak that triples the promotion rate should make a well-calibrated predictor fire
  at a **lower** occupancy percentage, to keep the same time margin before old fills.
- If the peak is too fast for the predictor to accumulate samples covering the new regime, the
  opposite happens: it keeps applying the previous regime's model and fires too late.
- A fixed threshold is a candidate experiment only when repeated evidence shows prediction lag.
  It forfeits adaptation; neither better predictability nor worse average performance follows
  automatically. Compare reclamation headroom and application outcomes over representative bursts.

The exact prediction formula (moving average, percentile, safety margin) is not stable across
releases. Read the effective threshold and predictor state from `gc+ihop=debug`, with qualifying
initiation checks from `gc+ergo+ihop=debug`, on the runtime before
deciding to disable the predictor.

## JFR

```bash
jcmd <pid> JFR.start settings=profile duration=120s filename=g1.jfr

jfr print --events jdk.GarbageCollection g1.jfr
jfr print --events jdk.GCPhasePause g1.jfr
jfr print --events jdk.GCHeapSummary g1.jfr
```

Do not quote G1-specific region or marking event names without confirming their availability.
Use the target JDK's tool for runtime metadata; inspect the recording separately:

```bash
jfr metadata
jfr metadata g1.jfr
jfr summary g1.jfr | grep -i g1
```

Without a file, `metadata` describes the JDK containing that tool, not another running JVM.
`summary` reports recorded counts: zero events or no matching row does not establish that the
target lacks the event. Check metadata, recording settings/thresholds and whether the relevant
activity occurred during the recording before concluding that evidence is unavailable.

## HotSpot source paths

```
src/hotspot/share/gc/g1/
  g1CollectedHeap.cpp              main cycle, orchestration
  g1ConcurrentMark.cpp             concurrent marking, mark bitmap, TAMS, mark stack
  g1ConcurrentRebuildAndScrub.cpp  rebuild remembered sets and scrub (JDK 20, JDK-8210708)
  g1IHOPControl.cpp                static and adaptive IHOP
  g1HeapRegion.cpp                 region management (JDK 25 name)
  g1SATBMarkQueueSet.cpp           G1's specialisation of the SATB queue set

src/hotspot/share/gc/shared/
  satbMarkQueue.cpp                generic SATB queue infrastructure, shared with Shenandoah
```

`g1SATBMarkQueue.cpp` is cited in older material and does not match the post-JDK-9 repository
layout: the generic infrastructure lives under `gc/shared/`, the G1 specialisation under
`gc/g1/`.

Pinned checks for the consequential implementation details:

- [JDK 25.0.3 region-size flag bounds](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1_globals.hpp) —
  separate 32-bit and 64-bit explicit maxima.
- [JDK 25.0.3 mark-stack allocation](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1ConcurrentMark.cpp)
  and [chunk structure and growth policy](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1ConcurrentMark.hpp).
- [SATB filtering/enqueue paths](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/shared/satbMarkQueue.cpp).
- [Initiation checks and cycle timing](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1Policy.cpp)
  and [adaptive threshold and logging denominators](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1IHOPControl.cpp).
- [GC-cause routing](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1CollectedHeap.cpp)
  and [non-young region capacity](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1CollectedHeap.hpp).
- [Candidate admission and pruning](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1CollectionSetChooser.cpp)
  and [live-byte threshold](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1CollectionSetChooser.hpp).
- [Concurrent mark and undo paths](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1ConcurrentMarkThread.cpp)
  and [JDK 25 cycle overview](https://docs.oracle.com/en/java/javase/25/gctuning/garbage-first-g1-garbage-collector1.html).
- [JDK 25 jfr command](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jfr.html) — metadata provenance versus recording counts.
