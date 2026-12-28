# Attribute pauses and throughput loss

## Build one timeline

1. Identify the process lifetime, collector, mode, release, selected tags, decorators
   and logging level. Split by configuration changes. Reconstruct rotations by uptime
   and file continuity. A numbered suffix can wrap. Preserve original order for tied
   times. Reject overlapping copies and mixed lifetimes.
2. Choose explicit start and end times. Include the preceding cycle and recovery when
   diagnosing a fallback. Align wall time with uptime at both ends. Account for clock
   steps and timestamp precision before matching affected and unaffected requests.
3. Separate completions from starts, concurrent durations, worker timings, phase
   subtotals and safepoints. Join by lifetime, GC ID, type and generation as applicable.
   One concurrent cycle can have several distinct pauses. Preserve the raw cause and any
   failure suffix. Reconcile selected counts against the source and drop notices.
4. Form intervals using observed start/end records or completion minus duration with
   precision stated. Attribute the stopped fraction using the union of GC stops
   clipped to the window divided by elapsed time. Exclude overlapping subordinate
   phases. Measure concurrent CPU separately. Keep complete durations for quantiles.
5. Report count, exposure, events/s, total stopped time, max, p50 and p99 by type and
   regime. Use the service estimator for comparisons. For nearest rank use the sorted
   value at one-based `ceil(p × n)`. With fewer than 100 observations p99 is the
   maximum. Zero completed events have no percentile. Incomplete coverage limits
   absence claims even when some records parse.

For G1, distinguish `Pause Young (Normal)`, `(Concurrent Start)`, `(Prepare Mixed)`,
`(Mixed)`, Remark, Cleanup and Full. Preserve nested cause parentheses. The following
read-only inspection includes padded and unpadded summary tags. Review **all** matches
and unsupported shapes before aggregation. Check exit status separately for no matches
and tool failure.

```bash
LC_ALL=C grep -nE '\[gc *\].*GC\([0-9]+\) Pause (Young|Full|Remark|Cleanup) ' "$gc_log"
LC_ALL=C grep -nE 'Evacuation Failure|To-space exhausted|Humongous regions|Reference Processing' "$gc_log"
```

For JFR with verified event coverage inspect a bounded interval. A collection duration
can include concurrent work. Separate top-level pause events from nested levels.

```bash
jfr print --events jdk.GarbageCollection,jdk.GCPhasePause,jdk.GCHeapSummary "$jfr_file"
jfr print --events jdk.SafepointBegin,jdk.SafepointEnd,jdk.ExecuteVMOperation "$jfr_file"
```

## Explain the actual delay

| Observation                                            | Test before blaming GC                                                                                                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slow requests overlap a stop                           | Compare unaffected requests, arrival rate, queues, blocked work and recovery. Quantify overlap, then the queue drain after resume.                            |
| Long safepoint with short GC                           | Split reaching, VM operation and release using the deployed log layout. Inspect cleanup and other VM operations.                                              |
| Very frequent short pauses                             | Compute stopped fraction, allocation per completed unit, effective young capacity and useful work. A passing maximum can hide lost throughput.                |
| Low stopped share with falling throughput              | Compare concurrent worker CPU, process CPU per completion, throttled time, allocation stalls and application work under matched load.                         |
| One delayed thread with continued application progress | Match thread waits, monitor events, parking, I/O and allocation stalls. Route locks and executor design to the concurrency guide `references/concurrency.md`. |
| Gaps in all process activity                           | Correlate scheduling, throttling, faults, reclaim, swapping and host suspension with the runtime and platform guide `references/platform.md`.                 |

Use the logged safepoint `Total` once. On HotSpot 25 inspect `Reaching`, `At` and
`Leaving`. Older logs may include release in another field. Do not add a guessed
component, a nested GC pause or aggregate worker CPU. The timestamp closes the
cycle. Synchronization time includes coordination while some threads still run.
A long reach requires aligned late-thread and scheduling evidence. The JFR event
producer or VM operation requester need not be the late thread. Join safepoint
events by `safepointId` when available. Verify event scopes before subtracting times.
Never subtract independent percentiles.

## Compute G1 region proxies only on supported windows

For this calculation MUST inspect and use the G1 rate helper `scripts/g1-rates.awk`
from the installed skill root. Require one contiguous chronological G1 window with
seconds uptime, tag decorators, complete Eden and Old transitions, at least two
completed young pauses and a positive span. Require nondecreasing uptime across
every young start, Eden, Old and completion record. Accept ties. Split at Full GC. Pair each observed
`gc,start` young pause with its completion by GC ID. Verify the region size for this
process lifetime. Supply `region_mb` in integer MiB only if the initialization record
rotated out. Verify input paths and use an absolute path for the preserved log copy.

```bash
LC_ALL=C awk -f scripts/g1-rates.awk "$gc_log"
```

With a separately verified region size, use
`LC_ALL=C awk -v region_mb="$region_mib" -f scripts/g1-rates.awk "$gc_log"`.
Require exit zero, clean stderr and agreement with the raw completion count. On
rejection preserve the reported location and original input. Do not silently sort,
filter or patch records. A completely missing event cannot be detected from surviving
rows. Gaps in GC IDs alone do not establish loss.

Exclude the first completion's deltas and divide by last minus first completion time.
Eden before-counts times region size approximate refill. Positive Old deltas times
region size approximate growth. Partial regions, direct-old objects, humongous allocation,
reclassification and mixed reclaim distort both. NEVER present their ratio as promotion
or survival. Cross-check with allocation counters and age evidence.

When changing or validating the helper, use the fixture `assets/g1-rate-window.txt`,
case definitions `scripts/check-g1-rates.mjs` and test entrypoint `scripts/check-g1-rates.test.mjs`.

```bash
LC_ALL=C awk -f scripts/g1-rates.awk assets/g1-rate-window.txt
node --test scripts/check-g1-rates.test.mjs
```

The synthetic window has three events over 0.200 s with 1 MiB regions. Expect 150.0
MiB/s refill and 25.0 MiB/s positive growth. Set `GC_LOG_AWK` to one executable path
when necessary. Require nonempty passing tests including rejection of mixed decorators,
Full GC and partial records. These checks establish parser behavior only.
