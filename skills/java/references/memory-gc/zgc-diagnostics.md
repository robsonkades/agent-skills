# Separate ZGC pauses, cycles and allocation stalls

## Verify the generation model

Confirm the selected collector and release-specific mode on this JVM. Use the flag
policy for every migration. For JDK 21–22 a generational launch needs the additional
`-XX:+ZGenerational` selection. For JDK 23 check for an explicit legacy override.
On JDK 24+ `-XX:+UseZGC` selects the sole, generational implementation. Never add a
mode flag there. Interpret older logs in their original mode.

On a supported HotSpot 25 capture match the case-sensitive phase prefixes to actual
cycle summaries. Preserve GC ID, generation, clock and phase. These illustrative
values demonstrate the line shapes only.

```text
[10.012s][info][gc,phases] GC(42) Y: Pause Mark Start (Major) 0.011ms
[10.020s][info][gc,phases] GC(42) Y: Pause Mark End 0.008ms
[10.021s][info][gc,phases] GC(42) Y: Pause Relocate Start 0.005ms
[10.042s][info][gc,phases] GC(42) O: Pause Mark End 0.005ms
[10.043s][info][gc,phases] GC(42) O: Pause Relocate Start 0.006ms
[10.090s][info][gc,phases] GC(43) y: Pause Mark Start 0.004ms
[10.098s][info][gc,phases] GC(43) y: Pause Mark End 0.003ms
[10.099s][info][gc,phases] GC(43) y: Pause Relocate Start 0.002ms
```

- `y:` is young work in a minor collection. `Y:` and `O:` indicate young and old
  work in a major collection. Preserve both cases. Inspect `Minor Collection` and
  `Major Collection` summaries separately. Do not require an independent start
  pause for every generation or assume this example lists every event on another build.
- Measure complete `Pause` records once, including relocation starts. Compare phase
  and generation cohorts separately. Cycle time includes concurrent work. Overlapping
  work cannot be summed as stopped time or CPU. Verify raw counts and unmatched
  shapes before any percentile. If a cohort has no observed events report its
  exposure and leave the percentile undefined.
- An unchanged old occupancy can mask simultaneous promotion and reclaim. Compare
  cycle progress, actual allocation and free space. A young collection alone cannot
  establish old retention.

## Resolve a stall

For a bounded supported recording inspect the captured schema and interval.

```bash
jfr summary "$jfr_file"
jfr metadata --events jdk.ZAllocationStall "$jfr_file"
jfr print --events jdk.ZAllocationStall,jdk.GarbageCollection,jdk.GCPhasePause "$jfr_file"
LC_ALL=C grep -nE 'Allocation Stall|Minor Collection|Major Collection|Pause ' "$gc_log"
```

Separate a collection cause containing `Allocation Stall` from the actual waiting
threads. Record completed waits by thread, interval, duration and requested size
where available. Verify event enablement, thresholds, loss and boundary censoring.
A pending wait may not yet have emitted its event. Do not synthesize a GC ID that
is absent from the event. Align waits to request execution and allocator progress.
Report concurrent waiter count, per-thread time and affected request fraction.
Summed waiter time cannot establish a global pause.

For the failing interval, compare hard maximum, soft target, used, committed,
usable free pages, observed live set, allocation rate distribution, large requests,
cycle duration, reclaim timing, worker CPU, throttling and container headroom.
`SoftMaxHeapSize` is a target. The VM can exceed it up to the hard maximum.

Estimate bytes arriving before useful reclaim by integrating the measured rate
across that interval. For a stable rate use bytes/s times seconds as a first estimate.
Subtract only measured intervening capacity returns when estimating net pressure.
Include relocation needs and uncertainty. Validate against the observed free-space
trajectory and page sizes. Do not add a full cycle of gross allocation to the
live set by default.

| Observation                                     | Distinguishing check                                                 | Candidate experiment                                                                         |
| ----------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Burst overtakes otherwise healthy cycles        | Compare peak arrival and allocation with trough in usable free pages | Reduce the identified temporary allocation or test bounded admission including rejected work |
| Concurrent progress slows                       | Match cycle elongation to worker CPU and quota throttling            | Restore demonstrated CPU availability before adding workers                                  |
| Rising post-major floor                         | Normalize load and inspect retaining paths                           | Correct the proven owner before growing heap                                                 |
| Large request fails with aggregate free space   | Inspect size class, page availability, commitment and fragmentation  | Test allocation shape with matching payloads                                                 |
| Stable live state and repeated hard-cap deficit | Reconcile required headroom with RSS and all charge limits           | Test the smallest evidenced capacity correction only if it fits                              |

For idle footprint or post-idle stalls, correlate uncommit, recommit and faults with
the affected requests. Check the lower heap bound. Do not pin heap, reassert a default
or change proactive collection solely from a stall label.

Repeat normal and burst phases with matched throughput and quota. Compare completed
stall counts, duration tails, application p99, allocation rate, CPU per completion and
charged peak. Abort if the wait moves to admission, another generation or a later burst.

See the [GC ID printer](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/gc/z/zGCIdPrinter.cpp),
[cycle driver](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/gc/z/zDriver.cpp)
and [allocator wait path](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/gc/z/zPageAllocator.cpp).
