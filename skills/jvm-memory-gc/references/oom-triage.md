# Classify the failure before changing memory

## Attribute termination

Preserve the full error and causal chain, previous container state, process start and
exit times, signal, JVM arguments, logs and any matching `hs_err`, HPROF or core.
Correlate deployment and restart history. Distinguish the initial failure from a
later forced stop during recovery. A replacement process has a different lifetime.

1. For exit 137, test SIGKILL against actual termination state. A numeric exit can be
   returned explicitly. Even a confirmed SIGKILL leaves the sender and reason open.
2. Compare orchestrator container ID, `OOMKilled`, timestamp, grace timeout, liveness
   failures, node events and kernel victim records. Check manual termination, eviction
   and node-wide pressure as alternatives to a cgroup limit.
3. On cgroup v2 compare deltas of `memory.events` and `memory.events.local` at the
   affected leaf and ancestors. `high` signals pressure, `max` counts attempts at the
   limit and `oom` alone cannot establish a victim. An `oom_kill` delta counts victims
   in scope and can include a global OOM. Identify the JVM and limiting domain before
   naming a cause. An isolated cumulative counter after restart is insufficient.
4. For a confirmed kill, use the native memory budget even at low heap occupancy.
   Include tmpfs, mapping residency, dump/log writeback and other charged consumers.
   SIGKILL cannot initiate a Java exception, shutdown hook or automatic heap dump.
   Missing artifacts alone prove none of these causes.

For existing fatal reports, inspect the failure text, current thread, native
allocation details, VM arguments, heap and metadata sections and container context.
Distinguish an intentional crash-on-OOM from an unrelated VM fault. Keep artifact
identity and completeness explicit. If an existing core can answer a memory question,
use an isolated analysis host with matching executable, libraries, OS, architecture
and exact JVM build. For a supported core, check the matching tool's help before
`jhsdb jmap --exe "$executable" --core "$core_file" --heap`. A failed parse leaves
the field unknown. Never attach Serviceability Agent to a serving process or induce
a crash for routine diagnosis. Escalate native crash debugging separately.

## Follow the failed allocation path

| Observed message                                     | Inspect next                                                                                    | Reject                                             |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `Java heap space`                                    | Requested size, live set, spikes, contiguous capacity, GC progress, retention roots             | Automatic leak verdict or heap increase            |
| `GC overhead limit exceeded`                         | Effective collector and limit policy, time spent versus reclaimed bytes and useful throughput   | Suppressing the limit as a repair                  |
| `Requested array size exceeds VM limit`              | Actual length computation, input bounds, overflow and chunking semantics                        | More heap for a VM length limit                    |
| `Metaspace` or `Compressed class space`              | Which ceiling or native commit failed, loader lifetime, unloading and generated definitions     | Assuming the two ceilings are interchangeable      |
| `Cannot reserve … direct buffer memory`              | Direct capacity, backing usage, implicit cap, allocation owner, pool return and release latency | Treating `-Xmx` as extra native capacity           |
| `unable to create native thread`                     | PID limits, platform thread growth, stack reservation, address space and memory commitment      | A blind stack reduction or heap increase           |
| Native allocation or mapping failure in fatal report | Failed byte count, address space, commit limits, OS and cgroup headroom                         | Inferring a Java heap exception from process death |

Name the exhausted resource separately from its cause. More than one limit can fail
in sequence. Quantify the largest unexplained charge before attributing growth.

## Decide exit, capture and recovery independently

Document a decision for each item. Never generate an unconditional flag bundle.

- **Exit.** Evaluate `-XX:+ExitOnOutOfMemoryError` for covered VM-reported OOMs when
  replacement is safer than a partially functional process. Verify supervisor behavior,
  restart backoff, readiness and spare capacity. If continuing, require a demonstrated
  bounded recovery contract. Escalate `CrashOnOutOfMemoryError` only for an explicit
  fatal-report/core requirement with tested storage and recovery. Crash takes precedence
  over exit on the covered HotSpot 25 path.
- **Dump.** Consider `-XX:+HeapDumpOnOutOfMemoryError` only if the evidence is
  actionable and the retention capture checks pass. Pair with `-XX:HeapDumpPath=`
  pointing at a restricted, durable, writable destination unique per instance and
  launch. Account for PID reuse, existing files, fragmentation of output, temporary
  disk peak, cgroup page cache, pause budget and supervisor kill deadline. A default
  working directory or memory-backed scratch volume is unsafe without that evidence.
- **Coverage.** On the HotSpot 25 reporting path the first covered failure consumes
  the automatic reporting opportunity even if writing fails. Dump handling precedes
  exit. A Java-created direct buffer OOME bypasses these VM hooks. Verify other paths
  on the target update. Keep external process and pool alerts independent.
- **Rehearsal.** In an authorized disposable replica verify target path permissions,
  remaining space, completion, protected retrieval, restart behavior, time to readiness
  and retention expiry. Record failures and revert unsafe recovery settings. Never
  force exhaustion in production to test a policy.

Check [HotSpot reporting order](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/utilities/debug.cpp),
[direct buffer errors](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/java/nio/Bits.java)
and [Serviceability Agent risks](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jhsdb.html).
