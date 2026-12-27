# Attribute GC and memory costs

Start with the actual failure and process lifetime. Preserve any OOME message,
termination record, timestamps, collector, heap settings, workload and resource
limits. Separate allocation rate, surviving heap, GC work and total memory charge.
Never infer one solely from another.

## Establish a common timeline

Use existing logs and JFR first. On a readable local recording inspect supported
events after checking counts and metadata. Use the same wall-clock window as the
service and resource metrics.

```bash
jfr summary "$file"
jfr print --events jdk.GarbageCollection,jdk.GCPhasePause,jdk.GCHeapSummary "$file"
jfr print --events jdk.ObjectAllocationSample,jdk.OldObjectSample --stack-depth 64 "$file"
```

For missing GC evidence inspect the target's `java -Xlog:help`, launcher options,
`jcmd "$pid" help VM.log` and `jcmd "$pid" VM.log list`. Check selectors, destination,
rotation, permissions and whether a matching event occurred. `gc` matches the exact
set. `gc*` includes additional tag combinations. For a controlled reproduction,
adapt this launch to the actual application and a new writable directory.

```bash
java '-Xlog:gc*,safepoint=info:file=gc-%p.log:time,uptime,level,tags:filecount=4,filesize=16M' -jar app.jar
```

Test disk and logging overhead first. Rotation sizes are targets. Check the final
effective outputs and parse a known event. Do not disable existing log coverage.
A live logging change requires authorization, recorded prior settings, a time limit
and a tested restoration path.

## Read the GC log

1. Join by JVM identity, uptime and GC ID. Preserve cause, generation or cycle
   type, pause duration, phase, heap before/after and capacity. Record resource
   pressure, allocation and affected request intervals beside each event.
2. Separate stop-the-world pauses from concurrent work, allocation stalls and
   time to reach a safepoint. Do not sum nested phases, add a pause to its
   containing safepoint, or label a whole concurrent cycle as stopped time.
3. Report pause count and distribution, longest stall, fraction of the observation
   window covered by the union of pauses, and measured GC CPU seconds per completion
   where attributable. Pause fraction cannot recover concurrent CPU cost.
4. Compare affected and healthy windows. Test overlap with slow requests and queue
   buildup after a pause. If pauses miss both and GC CPU is stable, test I/O,
   throttling or contention before proposing any GC change.

| Signal                                       | Check next                                                                              | Reject this shortcut                     |
| -------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------- |
| Frequent young pauses                        | Allocation bytes per second and per operation, young capacity, promotion and pause cost | Frequency alone proves churn             |
| Increasing post-cycle occupancy              | Compare equivalent reclaim phases, workload age and owner paths                         | Every young GC reveals the live set      |
| Full GC                                      | Read cause, explicit requests, metadata pressure, evacuation and cycle progress         | Increase heap immediately                |
| G1 evacuation failure or to-space exhaustion | Survivor/promotion bursts, available regions, concurrent progress and CPU quota         | Set a pause target from p99 alone        |
| G1 humongous pressure                        | Region size, large-object sites, contiguous space and reclamation                       | Resize regions without workload evidence |
| Concurrent collector stalls                  | Allocation burst versus reclaim rate, free reserve and throttling                       | Short recorded pauses rule out GC impact |
| High GC CPU with short pauses                | Quantify throughput loss and live-set work under the same quota                         | Lower pauses guarantee lower cost        |

## Distinguish churn from retention

- Derive allocation bytes/s from a calibrated counter delta over elapsed time.
  Divide comparable allocated bytes by completed units for bytes/op. Track failed,
  retried and background work. A higher rate can reflect more requests.
- Rank allocation stacks by event **weight** where available. Record the sampling
  mechanism and coverage. Sample counts, TLAB refill sizes and individual object
  sizes are not interchangeable. Reconcile estimates with aggregate measurements.
- If bytes/op rise while the comparable post-reclamation floor stays flat, test
  churn and its GC/CPU cost. An allocation site gives no retained-size guarantee.
- If the floor grows under comparable work across cycles, inspect old-object
  samples, class histograms and, when justified, retained graphs. Rule out
  warmup, intentional bounded cache population and backlog. Compare after drain.
- For a heap dump, separate shallow from retained size. Find dominators, inspect
  paths to GC roots and identify the owning collection, loader or task. Check
  reference strengths and intended lifetime. Verify growth across comparable
  snapshots or a controlled lifecycle. One large object graph cannot prove a leak.

**High impact.** Before a histogram or dump confirm permission, service capacity,
pause tolerance, output privacy, free space, recovery deadline and a secure deletion
plan. Inspect `jcmd "$pid" help GC.heap_dump` and `help GC.class_histogram`.
A default dump can request full GC. Including unreachable objects with `-all` changes
what the snapshot means. Do not force GC to manufacture a comparable floor.
Only on a cleared target use `jcmd "$pid" GC.heap_dump "$dump"` with a new absolute
target path. Prefer a drained replica or isolated reproduction. Never upload a raw dump.

## Trace RSS growth and OOM kills

| Observation                | Required discriminator                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| Java heap OOME             | Failure detail, allocation size, live set, burst and collector progress                    |
| Direct buffer failure      | Buffer pool count, capacity and memory used, native ownership and release timing           |
| Metaspace growth           | Current versus cumulative classes, unload events, loader counts and retaining roots        |
| Rising thread counts       | Live platform threads, starts/exits, pool bounds, owner lifecycle and resident stack pages |
| Flat live heap, rising RSS | Touched heap pages, native arenas, code cache, stacks, mappings and fragmentation          |
| Exit 137 or OOMKilled      | Victim, process lifetime, container status, kernel cause and named counter deltas          |

Do not call class or thread growth a leak until unwanted survival is demonstrated.
On Linux compare `/proc/$pid/smaps_rollup`, individual mappings when authorized,
cgroup charge and heap trends. For v2, `high` signals pressure, `max` counts attempts
past the limit and `oom` alone does not prove a kill. An `oom_kill` delta still needs
victim and cause attribution, including possible global OOM. Check descendants,
ancestors and other processes. A kernel kill may leave no Java exception or dump.

## Use NMT without losing the old comparison

Check `jcmd "$pid" help VM.native_memory`. HotSpot Native Memory Tracking must
already be enabled. Preserve the previous comparison before replacing its baseline.

```bash
jcmd "$pid" VM.native_memory summary scale=KB
jcmd "$pid" VM.native_memory summary.diff scale=KB
```

If detail tracking is active, retain the corresponding `detail.diff` when needed.
A missing baseline leaves earlier growth unknown. ONLY IF authorized to replace
the shared baseline and the previous output is saved, run the next pair.

```bash
jcmd "$pid" VM.native_memory baseline
# Reproduce the identified phase and record elapsed time and completed work.
jcmd "$pid" VM.native_memory summary.diff scale=KB
```

Compare categories over the same process lifetime. NMT omits third-party native
allocations and does not measure residency. If disabled, use OS and JVM evidence
now. Consider `-XX:NativeMemoryTracking=summary` at the next controlled launch
after budgeting its overhead. Never restart a failing process solely for NMT.
Escalate unresolved ownership or collector internals to `jvm-memory-gc` with the
timeline, competing causes and missing discriminator.

Check [NMT scope](https://docs.oracle.com/en/java/javase/25/vm/native-memory-tracking.html)
and [diagnostic command impacts](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html).
