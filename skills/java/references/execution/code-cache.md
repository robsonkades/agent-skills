# Establish code cache pressure and compiler progress

## Capture enough history

Identify the VM build, tiering mode, active compilers, collector, effective reservation,
segmentation and flushing settings. Take timestamped samples before, during and after
the suspected stop from one process. Choose intervals short enough to see the incident.

```bash
jcmd "$pid" VM.uptime
jcmd "$pid" VM.flags -all
jcmd "$pid" Compiler.codecache
jcmd "$pid" Compiler.queue
jcmd "$pid" Compiler.codelist
jfr print --events jdk.CodeCacheConfiguration,jdk.CodeCacheStatistics,jdk.CodeCacheFull,jdk.JITRestart,jdk.CompilationFailure,jdk.CompilerStatistics "$recording"
```

Confirm available commands and event coverage. For a bounded replay on a supported
build use `java -Xlog:codecache=info,gc=info,jit+compilation=debug -jar "$jar" "$@"`.
Keep warnings from stderr. Correlate the first failure, current compiler status and
subsequent successful work. An incident can predate the recording.

## Classify the failure

1. Read every actual heap line and total. Record size, used, peak, free, full counts,
   compilation state and stop/restart counters. Use deltas of cumulative counters.
   A high lifetime peak or historical full count cannot date a current failure.
2. In segmented HotSpot check profiled, non-profiled and non-method space separately.
   Verify actual placement. Tier mix can suggest a destination, but allocation fallback
   may use another heap. Do not enable segmentation merely to improve visibility.
3. A full event or allocation warning calls for the requested heap, applicable fallback,
   requested size, contiguous space and expansion evidence. Free bytes across heaps
   are not interchangeable. Check adapter or stub failures separately from JIT tasks.
4. Distinguish a disabled compiler, a blocked promotion, churn and ordinary growth.
   A compiler stop can leave valid compiled bodies serving requests. Prove interpreted
   execution for a specific path with execution evidence. Never claim a global fallback.

On HotSpot 25 compare `full_count`, `stopped_count`, `restarted_count` and the
`Compilation` status. Inspect `UseCodeCacheFlushing`. A capacity stop with flushing
enabled can recover. With flushing disabled the
[compiler broker](https://raw.githubusercontent.com/openjdk/jdk25u/master/src/hotspot/share/compiler/compileBroker.cpp)
can disable compilation for the process lifetime. Never assume waiting will restore it.

| Signal                                                       | Decision                                                                                                                  |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| High occupancy, stable headroom and continuing installations | No automatic resize. Check forecast over representative warmup and peak demand                                            |
| Increasing full or stopped counts and no progress            | Inspect warning, effective flushing policy, available space, queue and rejected work                                      |
| Restart message or `jdk.JITRestart`                          | Verify actual transition, counter delta, sustained installations and useful work                                          |
| Repeated code-cache-triggered GC                             | Check unloading, class churn, cold-code eviction and recompilation cost. A collection isn't proof of exhaustion           |
| Free space remains at failure                                | Check failed request, largest usable block, unallocated tail, expansion limits and fallback before claiming fragmentation |

For a justified fragmentation investigation, inspect `jcmd "$pid" help Compiler.CodeHeap_Analytics`.
Only when supported and coordinated, run `jcmd "$pid" Compiler.CodeHeap_Analytics aggregate`
then `jcmd "$pid" Compiler.CodeHeap_Analytics FreeSpace`. These can hold locks, allocate
memory and produce large output. Release only your own snapshot with
`jcmd "$pid" Compiler.CodeHeap_Analytics discard`. Treat incomplete block data as inconclusive.
Use the build's reclamation model. Do not look for a sweeper thread on HotSpot 20+.

## Verify a capacity change

First isolate excessive generation, repeated invalidation or instrumentation. If normal
peak demand cannot fit, compare one reversible reservation or split change. Record
`ReservedCodeCacheSize` and `SegmentedCodeCache`. For manual splits reconcile
`NonNMethodCodeHeapSize`, `ProfiledCodeHeapSize` and `NonProfiledCodeHeapSize`
with the actual reservation. Recheck ergonomic changes after tier or CPU changes. Check
native headroom with the memory and GC guide `references/memory-gc.md`, alignment and the resulting effective sizes at
startup. Do not disable flushing, force fixed ratios or size from a percentage alone.

Repeat the same warmup, churn and peak windows. Require sustained useful compilations,
no new capacity failures, acceptable per-heap headroom and service performance. Report
reserved versus committed cost, GC work and restart warmup. Reject a change that only
delays recurrence or shifts the failure to another heap.
