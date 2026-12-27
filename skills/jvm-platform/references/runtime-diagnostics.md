# Classify the failure before choosing a remedy

Preserve the original PID, start and failure times, deployment, container ID, build and
first error. Correlate clocks. Identify the process that exited and the component reporting
its status. Separate verified events from the cause. Keep captures within incident deadlines.

## Choose the branch

| Signal                                               | First discriminating check                                                                 | Do not infer                                                 |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Exit 137                                             | Check signal 9, cgroup and kernel OOM records, grace expiry and explicit kill events       | Heap exhaustion or even a confirmed signal from status alone |
| Exit 143                                             | Check signal 15, supervisor action, forwarding, application stop and final state           | Graceful completion or a JVM crash                           |
| Fatal signal, VM internal error or `hs_err_pid*.log` | Match log PID, VM build, signal, thread and loaded library to the incident                 | The top frame proves the cause                               |
| `OutOfMemoryError`                                   | Preserve the exact message and stack, identify the allocating subsystem                    | Every OOME comes from heap or invokes the same VM handling   |
| Disappearance without diagnostics                    | Check runtime, service manager, node and retained stderr before changing logging           | Missing crash files exclude a fatal error                    |
| Attach fails                                         | Verify target identity, compatible tools, permissions, namespaces and supported mechanisms | Empty output means a healthy JVM                             |

137 and 143 follow the common 128 + signal convention. A wrapper or an explicit exit
can produce the same numbers. SIGKILL cannot run shutdown hooks or create a final JVM dump.

For Kubernetes select the application container and match the Pod UID, node and terminated
container ID to the incident. Use a filtered query, for example with `jq`. Set `since` to
the start of the incident window in RFC 3339 format. Later restarts can overwrite evidence.

```sh
kubectl get pod "$pod" -n "$ns" -o json | jq -e --arg name "$container" '
  . as $pod | .status.containerStatuses[]? | select(.name == $name)
  | (.state.terminated, .lastState.terminated) | select(. != null)
  | {uid: $pod.metadata.uid, node: $pod.spec.nodeName, containerID,
     startedAt, finishedAt, reason, signal, exitCode}'
# Use --previous only for the immediately preceding instance.
kubectl logs -n "$ns" "$pod" -c "$container" --previous --timestamps --since-time="$since" --tail=200
```

Treat empty records and truncated logs as gaps. Check node events and cgroup lifetime.
On cgroup v2 compare `memory.events.local` and ancestor deltas with kernel victim and
constraint records.
`oom` counts OOM situations, `oom_kill` includes members killed by a global OOM killer.
Hierarchical `memory.events` can include descendants. Check mount options. A victim
counter alone cannot identify the limiting cgroup. A new container cannot reconstruct it.

## Live HotSpot or postmortem

- Live and authorized only. Use a matching JDK, correct PID namespace and effective
  user/group. Check attach policy, target temp directory and available commands with
  `jcmd "$pid" help` and `jcmd "$pid" help VM.native_memory`. Do not weaken permissions,
  install tools into production or assume a linked runtime contains them.
- If Native Memory Tracking was enabled at startup, collect a summary near the relevant
  peak. With an agreed baseline window use the following sequence. Avoid replacing another
  investigation's baseline.

```sh
jcmd "$pid" VM.native_memory summary
jcmd "$pid" VM.native_memory baseline
# Repeat the relevant bounded workload or lifecycle interval.
jcmd "$pid" VM.native_memory summary.diff
```

Separate reserved, committed, resident and charged memory. NMT omits allocations outside
its coverage. NEVER subtract NMT committed from RSS to quantify a leak. If disabled,
consider `-XX:NativeMemoryTracking=summary` only for a planned subsequent run with overhead
budgeted. A dead process requires retained artifacts. A native executable requires its
own supported diagnostics.

- For a fatal JVM error, inspect configured `-XX:ErrorFile`, working directory, fallback
  temporary location, stderr and core collection policy. Capture the header, problematic
  frame, current thread and stack, VM operation, recent events, native mappings, flags
  and system limits. Separate native library, VM, compiler and compiled Java frames.
  Check recent agents and ABI changes. Identify the earliest corroborated failure.
- Preserve matching binaries, build IDs, symbols and protected core for offline analysis.
  Use matching debug tooling. Treat dumps, arguments and environment as sensitive. Test
  a candidate fix against the same failing path and an unaffected control. Report an
  unresolved native or VM defect with the evidence needed for escalation.

## OOME and capture policy

| Detail                              | Next check                                                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Java heap space or GC overhead      | Compare live set, allocation demand and maximum. Escalate retention analysis to `jvm-memory-gc`.                         |
| Metaspace or compressed class space | Inspect loader generations, unloading, generated classes and explicit caps.                                              |
| Direct buffer reservation           | Inspect requested bytes, direct limit, buffer pools and release. Check whether the exception originated in library code. |
| Unable to create native thread      | Compare launcher, UID and cgroup PID limits, actual thread count, stack reservations and commit capacity.                |
| Native allocation failure           | Inspect failed allocation size, address space, process maps, system commit and container pressure. Check fatal logs.     |

Choose an explicit keep-running or supervised exit policy. For HotSpot services requiring
restart on covered VM OOMEs, verify `-XX:+ExitOnOutOfMemoryError` and supervisor backoff.
Do not depend on normal shutdown cleanup. If capture is justified, consider the following
launch options individually, before the main selector.

```text
-XX:+HeapDumpOnOutOfMemoryError
-XX:HeapDumpPath=/diagnostics/instance-42/heap-%p.hprof
-XX:ErrorFile=/diagnostics/instance-42/hs_err_pid%p.log
```

Provision a unique protected directory per launch, writable by the service user. Check
free space, quota, dump pause and restart deadlines, retention and retrieval after loss.
Reused PIDs and existing files can prevent capture. Avoid unbudgeted memory-backed volumes.
Verify the actual VM's path expansion. Test a bounded controlled failure only in isolation.
Check exit, readable artifacts and supervisor recovery. These options cannot guarantee
capture for arbitrary Java-thrown errors, direct-buffer failures or kernel kills.

Sources include [crash triage](https://docs.oracle.com/en/java/javase/25/troubleshoot/troubleshoot-system-crashes.html),
[NMT coverage](https://docs.oracle.com/en/java/javase/25/vm/native-memory-tracking.html),
[HotSpot OOME handling](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/share/utilities/debug.cpp)
and [kernel counters](https://docs.kernel.org/admin-guide/cgroup-v2.html).
