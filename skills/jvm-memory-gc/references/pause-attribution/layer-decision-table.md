# Pause layer decision table

Use aligned timestamps for cross-source claims and a validated safepoint `Total` when attributing
a safepoint cycle. Per-thread or host evidence can support a narrower handoff without that
cycle evidence. The table assigns the next investigation; no single signal proves root cause
by itself, and a completed diagnosis need not launch every investigation listed here.

The named skills are conditional companions. Use the owner supported by the observed mechanism;
their availability is not required for the attribution, parser review or no-change conclusion
already supported here. If the relevant companion is unavailable, return the bounded finding,
its raw evidence and the next discriminating question; leave the unverified remediation open.

| Observed shape                                                                       | Evidence that distinguishes it                                                                                                           | Likely owner                                                           | Next skill                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `At safepoint` dominates and the VM operation is a GC operation                      | Identify the collector phase in the same cycle; account for its nested timing rather than demanding equal GC/safepoint durations         | Collector or allocation pressure                                       | **[GC logs](../gc-log-analysis/guide.md)**, then the collector-specific skill                                                                                                                       |
| `At safepoint` dominates and `jdk.ExecuteVMOperation` names a non-GC operation       | Same operation and interval recur; GC events do not cover the time                                                                       | VM subsystem named by the operation                                    | **safepoints** or the relevant class-loading/JIT skill                                                                                                                                              |
| `Reaching safepoint` dominates                                                       | `SafepointTimeout` identifies non-arrived threads; wall-clock samples over the same interval show their stacks                           | Thread failing to poll promptly, native transition, or host scheduling | **safepoints**, **jvm-execution (JNI and FFM)**, or **jvm-platform (Linux diagnostics)**                                                                                                            |
| `Leaving safepoint` dominates                                                        | Target-source exit boundaries plus aligned VM-thread/host evidence; check application progress after the wait barrier is released        | Thread wake-up, collector resume coordination, or host scheduling      | **safepoints**, then the evidenced collector/host owner; **jvm-platform (Linux diagnostics)** for scheduling                                                                                        |
| Safepoint log is clean but one application thread stalls                             | JFR/thread samples show deoptimisation, class loading, allocation stall, monitor wait, parking, or blocking I/O on that thread           | Execution, memory, concurrency, or I/O—not global STW                  | **deoptimization**, **jvm-execution (Class loading)**, **[Allocation profiling](../allocation-profiling/guide.md)**, **java-concurrency (Concurrency diagnostics)**, or **I/O models**              |
| Concurrent collector shows allocation stalls or degenerated/full cycles              | Collector events and allocation rate cover the latency interval even though ordinary concurrent work is not STW                          | Heap sizing, allocation rate, or collector headroom                    | **[ZGC and Shenandoah](../zgc-and-shenandoah/guide.md)**, **[Epsilon and Shenandoah](../epsilon-and-shenandoah-internals/guide.md)**, or **[Collector and heap sizing](../jvm-gc-tuning/guide.md)** |
| Monitor or park time dominates                                                       | `jdk.JavaMonitorEnter` or `jdk.ThreadPark` identifies the contended object/stack; safepoint time does not cover the stall                | Application concurrency                                                | **java-concurrency (Concurrency diagnostics)** or **Monitor inflation**                                                                                                                             |
| Virtual-thread work stops progressing                                                | Scheduler/virtual-thread events and carrier stacks distinguish pinning, carrier starvation, pool/permit waits, and downstream saturation | Scheduling or bounded dependency, not automatically pinning            | **java-concurrency (Virtual thread internals)** and **Thread sizing**                                                                                                                               |
| JVM clocks show a gap or all process activity is delayed without matching JVM events | cgroup throttling, run-queue delay, steal time, major faults, swap, suspend/resume, or host telemetry overlaps the interval              | OS, container, hypervisor, or node                                     | **jvm-platform (Linux diagnostics)**, **Container limits**, or **CPU caches**                                                                                                                       |

## Decision sequence

1. Prove whether the interval is process-wide or limited to a request/thread. A high endpoint
   percentile is not evidence of stop-the-world behaviour.
2. If process-wide, compare application telemetry, safepoint `Total`, and OS scheduling on aligned
   timestamps. Treat clock drift and aggregation windows as competing explanations.
3. If `Total` covers the interval, split it into reaching, operation, and leaving time and identify
   the VM operation. If it does not, do not tune GC to explain the residual.
4. For a per-thread stall, use the event carrying the blocked thread and stack. Distinguish monitor
   contention, parking, I/O, allocation, class loading, compilation/deoptimisation, and deadline
   expiry before selecting an owner.
5. For a proposed remediation, validate the affected term against a matched workload and
   throughput, CPU, memory and correctness constraints. Reuse adequate relevant evidence;
   a narrow explanation or no-change verdict does not require a new workload run.

## Common false attributions

- A GC event overlaps latency, therefore GC caused all of it. Overlap alone is insufficient;
  conversely, GC-induced queueing may outlast the pause. Establish that causal path from request
  arrival/service progress rather than requiring every affected request to overlap the GC.
- No safepoint events were parsed, therefore none occurred. First validate decorators, event names,
  thresholds, recording loss, and clock alignment.
- A parked virtual thread is pinned. Parking normally unmounts; inspect carrier stacks and the
  runtime/version-specific pinning events.
- CPU throttling is “JVM pause.” It can delay JVM progress without being a VM safepoint and needs an
  OS/container remediation.
- `cpu.stat` throttled duration is missing request/CPU time. It is scheduler/cgroup accounting
  that may aggregate across run queues; do not subtract it from a request or divide by wall
  time as a lost-CPU percentage without checking the kernel's metric semantics.
- No completed JFR duration event means no current stall. A blocked operation may not emit its
  duration event until it finishes; verify thresholds, enabled events and in-progress evidence.
- A dump taken afterward proves the earlier stack. Dumps are snapshots, and collection may
  perturb the workload. Traditional `Thread.print` and JDK 21+ `Thread.dump_to_file` have
  different collection semantics; JEP 444's latter command avoids pausing the application
  globally, but is not an atomic snapshot of all threads. Choose and label the evidence.
- Lowering a safepoint poll interval is free. It may reduce time-to-safepoint while reducing
  optimisation opportunities or throughput; measure both sides.

Sources for collection/accounting boundaries: [JEP 444 thread dumps](https://openjdk.org/jeps/444)
and [Linux 6.12 CFS throttling accounting](https://github.com/torvalds/linux/blob/v6.12/kernel/sched/fair.c).
