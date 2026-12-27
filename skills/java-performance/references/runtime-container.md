# Verify the runtime and resource envelope

## Identify what actually ran

Keep PID and process start time together. Record image digest, OS, architecture,
JVM vendor/build, lifecycle, imposed resources and collector for every materially
different deployment. Use the target JDK's tools and an authorized attach path.
Inspect output locally and redact secrets from command lines and environment values.

```bash
jcmd "$pid" help
jcmd "$pid" VM.version
jcmd "$pid" VM.command_line
jcmd "$pid" VM.flags -all
jcmd "$pid" VM.info
```

Use supported commands only. Reconcile wrapper expansion, service configuration,
image defaults, `JAVA_TOOL_OPTIONS`, `JDK_JAVA_OPTIONS`, duplicate flags and origins.
Arguments after the application entrypoint may be application arguments. Inspect
effective `MaxHeapSize`, selected collector, processor count, GC/compiler workers,
compressed references, startup commitment, logging and native tracking.

When attach is unavailable, use startup logs, JFR metadata and the deployment record.
Mark unverified effective values. A shell's `java -version` or build release describes
a different process.

## Audit suspicious flags

In a disposable copy of the same image and resource envelope, inspect the shipped
binary, reproduce launch composition and isolate the suspect option. Remove
`IgnoreUnrecognizedVMOptions` masking for this preflight. Preserve exit status and
warnings. Compare actual effective values/origins with and without the option.

```bash
java -version
java -XX:+PrintCommandLineFlags -version
java -XX:+PrintFlagsFinal -version
java -Xlog:os+container=trace -version
```

The last probe targets Linux HotSpot with supported logging. Record each option's
requested value, effective value, status, purpose, evidence and rollback. Classify
as effective, unsupported, ignored, deprecated, masked or unresolved. Successful
startup can coexist with ignored flags. A launch fix proves compatibility only.

| Proposal                                                            | Gate on HotSpot 21 and 25                                                                                                                                                                                              |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CMS, `-XX:+UseConcMarkSweepGC`, `-XX:PermSize` or `-XX:MaxPermSize` | FORBIDDEN as tuning recommendations. Check exact-build rejection or warning. Never mechanically translate PermGen to a Metaspace cap.                                                                                  |
| Force G1                                                            | Read effective selection. G1 is common on server configurations. Test measured pause and throughput needs before overriding ergonomics.                                                                                |
| Parallel GC for low latency                                         | Reject a default prescription. Consider a throughput experiment only with an explicit acceptable pause budget.                                                                                                         |
| Generational ZGC                                                    | On HotSpot 21, verify `-XX:+UseZGC -XX:+ZGenerational` for a justified experiment. Generational mode became the ZGC default in 23. From 24, non-generational mode is gone. On 25 use `-XX:+UseZGC` alone if supported. |
| Shenandoah                                                          | Verify vendor, platform and collector availability. Compare pauses, stalls, concurrent CPU, headroom and throughput under the same load.                                                                               |
| `-Xms` equal to `-Xmx` or pre-touch                                 | Measure startup, first-touch cost, resident peaks and rollout overlap. Avoid imposing a benchmark control on production.                                                                                               |
| Header, alignment or compression flags                              | Verify effective support and measured footprint on the actual object mix. Check locality, code cost and throughput before valuing the saving.                                                                          |

NEVER copy a collector recipe or assume the latest documented default applies
to all fleet variants. For another runtime use its own effective-state tools.
Route deep collector mechanics to `jvm-memory-gc`.

## Reconcile the limits

1. Distinguish bare metal, VM and container. On a host check RAM, swap, competing
   processes, available CPU topology, affinity and service limits. In Kubernetes
   record pod UID, container ID, requests, limits and other charged workloads.
2. On Linux inspect `/proc/$pid/cgroup` and `/proc/$pid/mountinfo` for the target.
   Resolve controller paths in the correct namespace. Never assume a debug
   container's `/proc/self` or cgroup root describes the Java process.
3. For cgroup v2 use the verified directory `cg` and check applicable ancestors.
   Capture supported files before and after the incident window with timestamps.

```bash
cat "/proc/$pid/cgroup" "/proc/$pid/mountinfo"
cat "$cg/cpu.max" "$cg/cpu.stat" "$cg/cpuset.cpus.effective"
cat "$cg/memory.max" "$cg/memory.high" "$cg/memory.current"
cat "$cg/memory.events" "$cg/memory.stat"
```

Check `memory.peak`, `memory.events.local` and pressure data where exposed. For v1
resolve separate controllers and check `cpu.cfs_quota_us`, `cpu.cfs_period_us`,
`cpu.stat`, `memory.limit_in_bytes`, `memory.usage_in_bytes` and `memory.failcnt`.
Do not translate v1 counters directly into v2 kill events.

A finite quota divided by its period gives an average CPU budget in cores.
Compare cpuset, JVM active processor count, quota, throttling deltas and host
contention. Fractional quota can throttle a burst despite low average CPU.
Requests are scheduling inputs. Parent limits and siblings can constrain the
leaf. If ancestors are hidden, report the remaining uncertainty. After a resize
recheck enforcement and JVM ergonomics independently.

## Price heap headroom before sizing

Use disjoint **resident or charged** components in one accounting scope. For each
relevant phase and constrained cgroup, measure aligned time series in bytes.

```text
demand(t) = resident heap including allocation and relocation reserve
          + resident metaspace, code, compiler, GC metadata and stacks
          + direct buffers, other native libraries, agents and fragmentation
          + remaining charged mappings, cache, kernel and co-tenants
required limit = max_t(demand(t)) + unobserved failure/diagnostic allowance
                                 + justified uncertainty margin
headroom = enforced limit - required limit
```

Use the cgroup charge to reconcile estimates. Never add it to its components.
Avoid summing unrelated maxima, reserved address space, stack reservations or
NMT committed bytes into RSS. Count shared pages once. Explain residuals.
Check startup, warmed traffic, burst, concurrent GC, class/thread growth, direct
buffer peaks, rollout and recovery. Budget potential future heap residency even
if current touched pages are low. Unknown peaks preclude a confident numeric limit.

For `-XX:MaxRAMPercentage` inspect the actual sizing base, container awareness,
small-memory ergonomics, alignment and effective `MaxHeapSize`. An explicit `-Xmx`
sets a maximum independently of percentage-based sizing. Verify the outcome on
the exact build. NEVER prescribe a universal percentage or size the heap to the
full limit. Require live-set and burst evidence that the heap can still make
progress, plus a matched canary confirming RSS, GC, throughput and latency.

Consult the target [Java launcher reference](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html),
[collector guide](https://docs.oracle.com/en/java/javase/25/gctuning/available-collectors.html),
[ZGC lifecycle](https://openjdk.org/jeps/490) and [cgroup v2 controller semantics](https://docs.kernel.org/admin-guide/cgroup-v2.html).
