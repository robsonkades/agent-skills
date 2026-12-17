# Rates from the log, and the line shapes they depend on

The original log examples below were captured on Temurin 25.0.3 with
`-Xlog:gc*:file=gc.log:time,uptime,level,tags:filecount=5,filesize=20m`. The shapes are
G1's. Transfer the method only after mapping the other collector's event and accounting
semantics; identical-looking generation numbers need not represent the same lifecycle.

## Anatomy of a line

```
[2026-09-02T02:38:18.646-0300][10.239s][info ][gc,heap       ] GC(2620) Old regions: 136->166
 ^ time decorator              ^ uptime  ^ level  ^ tags (padded)  ^ GC id   ^ message
```

- `uptime` is seconds with an `s` suffix; strip it before arithmetic.
- The tag column is padded with spaces to a fixed width — match `gc,heap`, never
  `[gc,heap]`.
- Correlate collection lines by `GC(n)` within one process. Concurrent cycles have their own IDs;
  do not infer relationships from arithmetic adjacency or reuse IDs across restarts.

The lines the rates come from, per young pause:

```
[gc,heap] GC(42) Eden regions: 9->0(29)          # before->after(target for next cycle)
[gc,heap] GC(42) Survivor regions: 3->2(2)
[gc,heap] GC(42) Old regions: 151->161            # no third number — a regex demanding one matches nothing
[gc,heap] GC(42) Humongous regions: 4->0
[gc      ] GC(42) Pause Young (Normal) (G1 Evacuation Pause) 166M->162M(256M) 1.235ms
[gc,cpu  ] GC(42) User=0.00s Sys=0.00s Real=0.00s
```

The young pause types are `Normal`, `Concurrent Start`, `Prepare Mixed` and `Mixed`; the
full sub-phase block is in [G1 regions](../g1-internals/guide.md). Region size is in the `gc,init` block of the
**oldest** file — `Heap Region Size: 1M` — or from `jcmd <pid> GC.heap_info`.

## The arithmetic

```
Eden refill rate ≈ Σ(n=2..N) Eden_before(n) × region_size / (t_N − t_1)
old-growth rate  ≈ Σ(n=2..N) max(0, Old_after(n) − Old_before(n)) × region_size / (t_N − t_1)
survivor-to-Eden =  Survivor_after(n) / Eden_before(n)                 per pause
STW pause share  =  Σ pause_ms inside window / (window_seconds × 1000)
```

Caveats that change the number:

- Eden refill is only an allocation proxy: the first observation belongs partly outside
  the window, allocation can occur during/around events, and humongous objects bypass
  Eden. Add separately estimated humongous allocation only with lifecycle-aware deltas;
  a positive occupancy delta is not total churn when objects are also reclaimed.
- A positive `Old` region delta is **old-region growth**, not a direct byte ledger of
  promoted objects. Region reclassification, mixed reclamation and partially occupied
  regions introduce error; signed deltas can hide simultaneous promotion and reclamation.
- `Survivor_after / Eden_before` excludes objects promoted directly to old and includes
  region-capacity rounding. It is not the total object survival ratio. Use age tables/JFR
  when that distinction drives a decision.
- The pause formula measures logged stop-the-world share, not concurrent collector CPU,
  barrier cost or application slowdown.
- For these rates, use matching first/last completed young events and exclude the first event's
  deltas from both numerators. Pauses/reclamation and missing events still limit the proxy.
  A log starting at 600 s may be rotated, enabled late or excerpted; inspect continuity rather
  than inferring the cause. Never concatenate multiple JVM lifetimes or overlapping rotations.

## The recipe

The shipped [POSIX awk helper](../../scripts/g1-rates.awk) targets one chronological G1 process
log with seconds-uptime decorators, integer-M region size known before the first event and complete Eden/Old lines before each
young-pause completion. It joins by GC ID, excludes the first event from both numerators and
rejects malformed, duplicate or incomplete records in that population. Establish capture
continuity separately: no parser can recover an entirely missing event from these rows, and
concurrent-cycle IDs mean an ID gap alone is not proof of loss. Check drop notices and selected
tags before treating the window as covered. Split around Full GCs for this narrow recipe.
Neither output is an exact allocation or promotion byte counter.

Resolve the helper relative to this guide's installed directory; the commands below assume
that directory is the working directory. Use an absolute input path and `LC_ALL=C`. An
existing POSIX awk implementation is required (Windows may need an existing Unix tool
environment); Node.js is needed only for the optional checks below. Inspect the helper
before invoking it. It reads the supplied log and writes only to stdout/stderr; no JVM
attachment, network access or source-log modification occurs.

```bash
LC_ALL=C awk -f scripts/g1-rates.awk /path/to/gc.log
# Only when target evidence establishes 4 MiB regions and the gc,init block is absent:
LC_ALL=C awk -v region_mb=4 -f scripts/g1-rates.awk /path/to/gc.log
```

Check the command's exit status and stderr before using stdout. Validation failure exits
non-zero with the first offending file/line and reason, or a window-level explanation;
no rate is printed. A tool/I/O failure also makes the result unusable. Do not silently
drop, sort or repair offending rows to obtain a number: first establish the process and
chronology, then select a valid window from a preserved copy. The helper ignores optional
per-NUMA-node detail after the validated Eden counts; it does not validate that detail or infer JVM identity.
The record shape follows [OpenJDK 25.0.3 G1 heap transitions](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/gc/g1/g1HeapTransition.cpp).

Distinct events can have equal `uptime` timestamps: the seconds decorator has millisecond
precision, so a busy JVM can complete multiple young collections within one displayed tick.
Keep those events in their established log order; ties are not duplicates or evidence of time
running backwards. The recipe still rejects decreasing time and a zero overall span. Widen
the window when endpoint precision is material to the rate, or adapt the parser to a captured
higher-resolution uptime decorator; do not invent sub-millisecond timestamps. See the
[Java 25 decorator contract](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html#decorations).

### Check the helper on a known window

The [synthetic fixture](../../assets/g1-rate-window.txt) contains three completed young pauses,
including two with the same displayed uptime. With 1 MiB regions, exclude the first event's
99 Eden regions and 89-region old delta: the remaining 30 Eden regions and 5 positive old
regions over 0.200 s give **150.0 MiB/s Eden refill** and **25.0 MiB/s old growth**. These
are deliberately constructed arithmetic inputs, not a production capture or exact allocation
counters. Changing only the second completion to 9.999 s must instead reject the window;
equal precision ticks and decreasing time require different decisions.

```bash
LC_ALL=C awk -f scripts/g1-rates.awk assets/g1-rate-window.txt
node scripts/check-g1-rates.mjs /path/to/awk
node --test scripts/check-g1-rates.test.mjs
```

The optional [local checks](../../scripts/check-g1-rates.mjs) require Node.js 22.18+ and a
selected awk executable (default `awk` on `PATH`). Extra arguments after that executable
are passed to awk; for GNU awk, append `--posix` to check without its extensions. The
checks feed synthetic inputs through stdin, write no files and cover the paired time case,
numerators, CRLF, units, duplicates, missing records and Full-GC boundaries. They exercise
the parser, not an agent using the skill or every awk/JDK combination. Recheck changed
log formats before extending the supported population.

The [test-runner entrypoint](../../scripts/check-g1-rates.test.mjs) registers those same cases
for `node --test` discovery. Set `GC_LOG_AWK` to one executable path to select an interpreter;
otherwise it uses an existing Git for Windows awk under `ProgramFiles` on Windows, or
`awk` on `PATH`. Missing or failing awk makes the suite fail, rather than skip or pass with
no parser coverage. Use the direct checker command above when additional awk arguments
such as `--posix` are needed. Check that the repository test run discovers
`scripts/check-g1-rates.test.mjs` before claiming global coverage.

Cross-checks when the number looks wrong: sample `jstat -gc <pid> 1000` and account for
Eden resets across young collections rather than treating one `EU` delta as a rate. JFR
`jdk.ThreadAllocationStatistics.allocated` is an approximate cumulative byte count since
thread start. For successive samples of the same recorded thread identity in one JVM,
estimate its interval rate as `(allocated_2 - allocated_1) / (time_2 - time_1)` with a positive
time span. Do not sum snapshots or join by thread name; a decreasing counter needs investigation,
not clamping to zero. Missing boundary samples and threads that start and exit between samples
limit coverage, so these deltas do not establish an exact process-wide total. Use
[Allocation profiling](../allocation-profiling/guide.md) for attribution and thread-accounting limits, including virtual threads.

See the [OpenJDK 25 event metadata](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/metadata/metadata.xml#L808)
and [periodic emitter](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/periodic/jfrPeriodic.cpp#L462)
for the counter meaning and sampled thread population. Sampled allocation events answer which
sites contributed; they are a different measurement from this cumulative counter.

## Symptom to cause

| Symptom in the log                                              | Possible causes                                                                             | How to distinguish                                                                                                         | What to measure                                                               | Likely remediation                                                                                                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frequent short young pauses, each within budget                 | Allocation rate; ergonomic young sizing                                                     | Compare allocation proxy, Eden target and ergonomic predictions; a small target is not its own explanation                 | Allocation proxy, pause share and throughput                                  | Adjust only the evidenced allocation or sizing mechanism                                                                                                    |
| Young pauses growing with unchanged frequency                   | More surviving data: in-flight requests, cache warm-up; root-scanning work                  | Old-growth/survivor proxies and phase timings; separate copying from root merge/scan work                                  | Occupancy proxies, phase work and downstream latency                          | Confirm the retention or root-processing mechanism with [G1 regions](../g1-internals/guide.md) before changing it                                           |
| Comparable post-reclamation floor rising across complete cycles | Retention, changed load/concurrency, delayed reclamation, cache growth, humongous occupancy | Compare the same collector phase and traffic regime; correlate class/humongous counts and live-object evidence             | Equivalent-cycle floor over hours                                             | Heap dump ([Heap dumps](../heap-dump-analysis/guide.md)) if retention remains the hypothesis; profile allocation separately                                 |
| `Pause Full (G1 Compaction Pause)`                              | Marking too late; evacuation failures; humongous fragmentation; explicit collection         | Read preceding cause/failure lines and the initiating actor before assigning mechanism                                     | Occupancy at starts, to-space failures, humongous topology, explicit-GC count | [G1 marking](../g1-concurrent-marking/guide.md) or [G1 regions](../g1-internals/guide.md); remove/redirect explicit GC only after establishing its contract |
| `(Evacuation Failure: Allocation)` suffix on young pauses       | Copy allocation unavailable: survival/promotion spike or heap pressure                      | Failure detail, region transitions and humongous occupancy; not proof of zero total free bytes                             | Evacuation demand, available destination capacity and recovery                | Diagnose with [G1 regions](../g1-internals/guide.md) before changing reserve or heap                                                                        |
| `(Evacuation Failure: Pinned)`                                  | Pinned regions prevented evacuation; JNI critical access is one source                      | Correlate pinning/native evidence; do not assume every pin has the same caller                                             | Pin duration/count, free regions and allocation pressure                      | Shorten/avoid critical access where causal; also restore evacuation headroom                                                                                |
| Many `Pause Young (Concurrent Start) (G1 Humongous Allocation)` | Humongous allocation triggering policy checks/cycles                                        | Correlate cause/undo-cycle frequency, per-region debug evidence and allocation data; region rows are not allocation events | Trigger frequency, object sizes and lifecycle-aware occupancy                 | Attribute allocations; consider region-size trade-offs with [G1 marking](../g1-concurrent-marking/guide.md) if pressure is harmful                          |
| `Metadata GC Threshold` recurring                               | Class loading churn, metaspace policy or loader retention                                   | Correlate metaspace, loaded/unloaded classes and loader reachability                                                       | Class/metaspace trends                                                        | jvm-execution (Class loading); do not treat heap sizing as a direct fix for the trigger                                                                     |
| `gc,cpu` wall time high relative to aggregate CPU               | Scheduling delay, serial phases, worker imbalance or waits                                  | Compare phase worker times and CPU quotas; dividing by nominal workers assumes full parallel use                           | Throttling, runnable time and phase balance                                   | jvm-platform (Container limits), Linux diagnostics; act on the confirmed bottleneck                                                                         |
| `gc,cpu` system CPU unusually high for the comparable phase     | Fault handling, memory management or other kernel work; not identified by the ratio alone   | Compare aggregate User/Sys with elapsed Real and worker activity; correlate host evidence                                  | Minor/major faults, reclaim/throttling and phase timing                       | jvm-platform (Linux diagnostics); pre-touch or THP changes only for an evidenced mechanism and startup/memory budget                                        |
| Logged pause small, client latency large                        | Time-to-safepoint, other JVM stalls, request queueing or external delay                     | Match safepoint and request intervals; compare reaching, cleanup and operation time without double-counting                | Time mapping and interval overlap, then the missing layer                     | safepoints, [Pause attribution](../pause-attribution/guide.md)                                                                                              |
| Log starts at uptime well above zero                            | Rotation, late enabling, truncation or excerpt                                              | Inspect process identity, timestamps, rotation continuity and startup evidence                                             | Capture coverage and gaps                                                     | Reconstruct the available window; obtain region size from target evidence                                                                                   |
