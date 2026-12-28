# Attribute time to safepoint

## Measure the synchronization interval

Require the affected request timeline, VM uptime mapping, VM operation, collector,
CPU availability and safepoint logging coverage. Use existing evidence first.
On supported HotSpot builds collect a bounded replay with the actual workload.

```bash
java -Xlog:safepoint=info,safepoint+stats=debug:stdout:time,uptime,level,tags \
  -jar "$jar" "$@" >"$out/safepoints.log" 2>&1
jfr print --json --events jdk.SafepointBegin,jdk.SafepointStateSynchronization,jdk.SafepointEnd,jdk.ExecuteVMOperation "$recording"
jcmd "$pid" VM.flags -all
```

Verify event names, thresholds and settings. Synchronization events may be disabled.
Join by safepoint ID where available and correlate by time otherwise. Distinguish a
thread-local handshake from a global safepoint. Do not add overlapping event durations.

1. Separate `Reaching safepoint` (TTSP), `At safepoint` and `Total`. Preserve any
   `Cleanup` or `Leaving safepoint` field according to the build. Verify units and
   reconcile the sum. `Time since last` is outside the stop. Bound the interval
   using the completion timestamp and duration, allowing for log emission delay.
2. Example only — reaching 0.2 ms, at safepoint 49.7 ms, leaving 0.1 ms, total 50 ms.
   Poll changes cannot explain most of this interval. Investigate the operation.
   For collector work hand the aligned pause and GC cause to the memory and GC guide `references/memory-gc.md`.
3. When reaching time dominates, identify a non-arriving thread and its state during
   the interval. Use existing timeout diagnostics or supported detailed logs plus aligned
   wall-clock samples. A global delay alone cannot identify a blocking thread.
4. When no relevant stop overlaps, pursue a per-thread delay or coverage gap.
   A single stack collected after synchronization can miss the delayed instruction.

## Test the compiled path

| Candidate                              | Evidence required before attributing delay                                                                                                                  |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Counted loop                           | Delayed thread executing this compiled loop, actual backedge paths and spacing between effective polls                                                      |
| Long strip or expensive iteration      | Applicable `UseCountedLoopSafepoints` and `LoopStripMiningIter` settings, generated outer/inner loops and time spent between polls                          |
| Native transition or critical region   | State showing the thread was not safepoint-safe and the matching transition interval. A stable native frame alone is insufficient                           |
| Descheduling, throttling or page fault | Run-state, CPU or fault evidence aligned with the non-arrival interval. Route host investigation to the runtime and platform guide `references/platform.md` |

Inspect the installed normal or OSR body, poll annotations, stubs and control flow.
Look for polling on the outer strip, slow exits and return paths. A return poll does
not bound time in the loop. A missing poll in a cropped inner loop cannot establish
absence across the execution path. Do not assume the collector's default or infer
a time bound from a strip length alone.

**FORBIDDEN** to enable crash-on-timeout diagnostics, disable safepoints or change
poll policy solely to obtain attribution. If thread identity or timing is unavailable,
report the measured TTSP and leave the cause unresolved.

## Verify one change

Only for a demonstrated long poll interval, compare a bounded work chunk or supported
polling experiment in isolation. Confirm resulting poll placement and repeat under
comparable loop lengths, CPU pressure and VM operation frequency. Compare reaching
time distribution, maximum, operation duration, affected latency and throughput.
Inspect vectorization and code size if loop shape changed. Revert on lost throughput,
changed semantics or unchanged TTSP. Never substitute total pause for TTSP.
