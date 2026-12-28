# Reconcile JVM limits with the actual process

## Locate the constraint

For Linux use the JVM PID in the inspected namespace. Record container ID, process start,
node, effective deployment and observation window. A debug container may have different
limits. Reuse the failed instance's records for a past event.

```sh
cat "/proc/$pid/cgroup" "/proc/$pid/mountinfo"
cat "/proc/$pid/status" "/proc/$pid/limits"
cat "/proc/$pid/smaps_rollup"
```

Match controller membership to the corresponding mount root and mount point in the same
namespace. Translate the relative cgroup path to a directory accessible to the observer.
On v2 bind `cg` to that verified directory. Repeat relevant reads at each visible ancestor.
Hidden parents, absent controllers, denied reads and recreated cgroups limit the conclusion.

```sh
cat "$cg/cpu.max" "$cg/cpu.stat" "$cg/cpuset.cpus.effective"
cat "$cg/memory.current" "$cg/memory.high" "$cg/memory.max"
cat "$cg/memory.stat" "$cg/memory.events" "$cg/memory.events.local"
cat "$cg/pids.current" "$cg/pids.max" "$cg/pids.events"
```

On v1 resolve separate controller paths. Use `cpu.cfs_quota_us`, `cpu.cfs_period_us`,
`cpu.stat`, `memory.limit_in_bytes`, `memory.usage_in_bytes` and available OOM evidence.
Negative CPU quota denotes no local limit. Check memory unlimited sentinels. Do not
treat v1 `memory.failcnt` as a victim count.

## CPU and placement

- Compare quota/period, cpuset, per-thread affinity, workload demand and ancestor budgets.
  Requests and weights affect contention. They do not reserve cores. A fractional quota
  limits CPU time even when the runtime reports an integer processor count.
- Prefer the serving JVM's `Runtime.getRuntime().availableProcessors()` and live
  `VM.flags -all`. Check `UseContainerSupport` on supported Linux HotSpot builds.
  `ActiveProcessorCount=-1` requests automatic sizing. An override changes ergonomics,
  never OS capacity. Require a specific mismatch before overriding.
- In a safe matching probe use `java -XshowSettings:system -Xlog:os+container=trace -version`.
  Compare **Effective CPU Count**, not the processor list size. Confirm vendor/update
  supports the deployed hierarchy. Do not launch a duplicate pre-touched heap near a limit.
- Compare `Δnr_throttled / Δnr_periods` in the same cgroup with a positive denominator and
  concurrent demand. Check parents even with a quiet leaf. Throttled time can accumulate
  across CPUs (v2 microseconds, v1 nanoseconds). It is not a request delay fraction.
- For affinity discrepancies inspect `/proc/$pid/task/$tid/status` and `Mems_allowed_list`.
  Verify effective collector and NUMA policy before drawing conclusions. `numastat -p`
  reports page residence. It cannot establish remote-access costs or exclusive CPUs.

## Memory and host limits

1. Normalize units. HotSpot `-Xmx1g` equals 1 GiB, larger than Kubernetes `1G`.
   Compare actual `MaxHeapSize` and initial commitment with the tightest applicable
   capacity and other consumers sharing it. An explicit maximum overrides percentage
   sizing. Recheck startup ergonomics after resource changes.
2. Budget heap residency, Metaspace, code heaps, thread stacks, direct buffers,
   libraries, agents, kernel and charged files at correlated peaks. Include restart,
   dump and startup transients. Compare process RSS/PSS, NMT and cgroup charges as
   different views. NEVER add them together, allocate the entire limit to heap or
   prescribe a universal percentage.
3. Inspect `memory.high` events, memory pressure and swap below `memory.max`. For stable
   process memory but rising `file` and `shmem`, check tmpfs writers and memory-backed
   `emptyDir` usage. `shmem` overlaps `file`. Files can survive a container restart.
4. Compare descriptor usage with the launcher limit. For thread failure check task counts,
   ancestor PID limits, UID limits, stack size and address-space/commit headroom.
   Check enumeration status before counting. Retest at comparable load and revert on
   lower headroom, renewed kills or unacceptable startup and latency costs.

## Prove shutdown

Inspect the effective container command, main process, PID namespace, process tree,
image `STOPSIGNAL`, orchestrator overrides, signal handlers and supervisor timeout.
In the target namespace compare `/proc/1/comm` with `/proc/$pid/comm` and trace `PPid`
through `/proc/<pid>/status`. In a shared namespace PID 1 may belong to another container.
Check HotSpot `-Xrs` if expected shutdown hooks do not run. A shell wrapper can swallow
TERM. Prefer exec form or a verified forwarding init. A direct launcher can use

```dockerfile
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

A required wrapper should finish with `exec java …` or implement signal forwarding,
child reaping and status propagation. Preserve required expansions and argument order.
In Kubernetes include `preStop`, sequential shutdown phases, required sidecar cleanup
and margin in the single local grace budget. Endpoint withdrawal can overlap shutdown.

Start known work in a disposable Docker container created without `--rm`. Test the
configured stop signal with the service's grace period in seconds. Remove the test
container after collecting the exit state and logs.

```sh
docker stop --timeout "$grace" "$test_container"
docker inspect --format '{{.State.ExitCode}} {{.State.OOMKilled}} {{.State.FinishedAt}}' "$test_container"
```

Repeat through the actual supervisor in isolation. Record signal receipt, stopped
admission, completed or recoverable work, hook completion, process status and elapsed
time. Test forced termination recovery separately. An image-only test cannot certify
Kubernetes hook or routing timing.

See [cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html),
[Docker entrypoints](https://docs.docker.com/reference/dockerfile/#entrypoint)
and [Pod termination](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/).
