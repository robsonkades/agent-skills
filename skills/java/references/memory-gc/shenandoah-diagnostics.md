# Diagnose Shenandoah pacing and recovery

## Verify the actual policy

Check vendor, update, architecture, startup warnings, collector, mode and heuristic.
A binary can omit Shenandoah. If unsupported, report the capability gap. Never try
unrelated unlock flags. On upstream HotSpot 25 the default mode when Shenandoah is
selected is `satb`. Generational mode requires `-XX:ShenandoahGCMode=generational`
and uses the adaptive heuristic.
Verify the actual initialization lines. A requested heuristic can be overridden.
Do not transfer a result across modes, vendors or resource budgets.

For a bounded diagnostic window retain the common tagged GC and safepoint timeline.
Add only the required supported selectors to the capture plan.

| Missing fact              | Selector        | Inspect                                                                                |
| ------------------------- | --------------- | -------------------------------------------------------------------------------------- |
| Effective policy          | `gc+init=info`  | Mode, heuristic, worker counts and region size at startup                              |
| Why a cycle started       | `gc+ergo=info`  | Trigger reason, free threshold, allocation history and generation transfers            |
| Where time went           | `gc+stats=info` | Phase timing and accrued pacing by reporting interval                                  |
| Whether an allocation fit | `gc+free=info`  | Mutator available capacity, largest regular allocation and contiguous empty-region run |

For existing logs start with an untruncated interval and preserve neighboring records.

```bash
LC_ALL=C grep -nE 'Mode:|Heuristics:|Trigger:|Pacer for|[Pp]acing|Degenerated|Pause Full|[Pp]rogress|Free:' "$gc_log"
jfr summary "$jfr_file"
jfr print --events jdk.GarbageCollection,jdk.GCPhasePause,jdk.GCPhaseConcurrent "$jfr_file"
```

Verify each event exists and was enabled. A missing pacing event in a recording
cannot rule out pacing. Separate `Pacer for` policy records from `Pacing` time in
`gc,stats`. Retain any report beneath the allocation pacing header. Compare the
reported period and covered workers or application threads to the incident. Keep
young, old and global work separate when generational mode emits them. Match the
actual names on this build instead of translating ZGC prefixes.

## Separate three sources of latency

1. **Global stops.** Record pause type, duration, frequency and client overlap. Check
   safepoint entry and release. Distinguish ordinary coordination from degenerated and
   Full collections. Compare elapsed phase duration with worker CPU separately.
2. **Allocation pacing.** Short stops can coexist with delayed allocating threads.
   Compare pacing accrual, distribution, request progress, allocation rate and CPU
   throttling. Aggregate pacing across threads is not a single request delay.
   Corroborate with time-aligned thread observations before attributing p99.
3. **Concurrent work.** Separate application CPU, collector CPU and scheduling waits.
   If throughput drops without a matching pause or pacing signal, inspect evacuation
   work, live bytes selected and available workers. Route CPU attribution to
   the performance guide `references/performance.md`. An absent symbol cannot establish zero barrier cost.

## Reconstruct the first failure

Trace trigger, free capacity, allocation during the cycle, cancellation, fallback
point, progress, reclaimed capacity and next successful allocation. Verify whether
the collector returned enough usable space **in time** and whether the specific
allocation **fit**. Carry both hypotheses when the evidence cannot distinguish them.

| Signal                                          | Required check before selecting an intervention                                                                                                     |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repeated degenerated collections during marking | Compare time from trigger to failure with mark progress, burst rate, live graph and CPU availability. Check whether the trigger was still learning. |
| Failure during evacuation or update             | Inspect selected live bytes, destination reserves, pinning evidence, actual progress and worker scheduling. Check whether recovery restored space.  |
| Degeneration outside a cycle                    | Match failed request size to free-set evidence and previous cycle end. Distinguish delayed trigger, exhausted capacity and fragmentation.           |
| Degeneration upgraded to Full                   | Inspect progress, remaining free capacity and repeated recovery attempts. Never assume a fixed number of fallbacks before OOM.                      |
| Full without visible degeneration               | Check earlier rotations, explicit requests, diagnostic/passive mode and effective fallback policy.                                                  |
| Idle RSS oscillation                            | Correlate actual uncommit and recommit, page faults and first-request latency before pricing a higher minimum heap.                                 |

For large objects use the collector's own region predicate and aligned **individual**
size. On the checked JDK 25 path, objects larger than a region need contiguous
regions. A 16 MiB allocation with 4 MiB regions needs four consecutive eligible
regions. Compare the failed request with the same-time mutator free set. Exclude
collector reserves. A logged empty run is a snapshot. Allocations and recycling
can change it before the request. G1's half-region test does not apply here.

## Decide from the constraint

If the measured issue is allocation pressure, test the responsible site. For CPU
starvation restore measured scheduling capacity. For retained growth investigate
owners and the live-set budget. For a generational imbalance inspect transfer,
promotion and generation-specific progress before changing mode. Require measured
headroom before changing capacity. Earlier collection can consume more CPU.

**FORBIDDEN** to disable pacing, force aggressive heuristics, enable passive mode,
copy experimental thresholds or pin heap as a generic response to latency. A pacing
reduction that increases degeneration is a failed intervention. Compare repeated
steady, burst and recovery regimes at equal offered work. Record useful completions,
timeouts, p99, pacing distribution, fallback counts, throughput per CPU and charged
peak. Require recovery without a later Full GC regression.

Check [mode support](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/gc/shenandoah/shenandoah_globals.hpp),
[pacer reporting](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/gc/shenandoah/shenandoahPacer.cpp)
and [fallback transitions](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/gc/shenandoah/shenandoahControlThread.cpp).
