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
Route deep collector mechanics to the memory and GC guide `references/memory-gc.md`.

## Reconcile the limits

1. Distinguish bare metal, VM and container. On a host check RAM, swap, competing
   processes, available CPU topology, affinity and service limits. In Kubernetes
   record pod UID, container ID, requests, limits and other charged workloads.
2. For Linux controller discovery apply the containers and OS procedure in
   `references/platform.md` before using a limit. Capture timestamps and counters
   at both ends of the incident interval. Compare supported pressure data and
   `memory.peak` where exposed. Never equate a v1 counter with a v2 kill.

A finite quota divided by its period gives an average CPU budget in cores.
Compare cpuset, JVM active processor count, quota, throttling deltas and host
contention. Fractional quota can throttle a burst despite low average CPU.
Requests are scheduling inputs. Parent limits and siblings can constrain the
leaf. If ancestors are hidden, report the remaining uncertainty. After a resize
recheck enforcement and JVM ergonomics independently.

## Price heap headroom before sizing

Before recommending a heap size, use the Native memory and RSS procedure in
`references/memory-gc.md` for simultaneous charge, both capacity bounds and effective
settings. Keep sizing provisional until a matched canary confirms RSS, GC, useful
throughput and latency.

Consult the target [Java launcher reference](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html),
[collector guide](https://docs.oracle.com/en/java/javase/25/gctuning/available-collectors.html),
[ZGC lifecycle](https://openjdk.org/jeps/490) and [cgroup v2 controller semantics](https://docs.kernel.org/admin-guide/cgroup-v2.html).
