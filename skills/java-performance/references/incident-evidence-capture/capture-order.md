# Adaptive capture protocol

## Triage matrix

Capture order depends on the symptom and remaining recovery budget. Preserve existing/exported
evidence and a timeline in every case.

| Symptom                        | First volatile evidence                                                  | Escalation                                                             | Usually low-value/risky first move              |
| ------------------------------ | ------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ----------------------------------------------- |
| No progress, low CPU           | repeated platform/virtual-thread state, lock/queue/dependency/OS state   | bounded JFR/wall/lock profile; core if truly unresponsive and approved | heap dump without memory evidence               |
| CPU saturated, GC not dominant | process/thread CPU deltas + CPU profile/JFR + cgroup/host CPU            | native/kernel profile, compiler/deopt evidence                         | class histogram                                 |
| GC pauses/frequency rising     | GC logs/JFR, heap/config, allocation rate/live-set trend                 | allocation profile; histogram/dump if retention suspected              | thread fleet dump as substitute for GC evidence |
| Heap near OOM                  | GC/JFR/heap info, OOM/cgroup events, existing allocation/continuous data | histogram or heap dump on approved target; automatic OOM dump          | repeated expensive actions on all replicas      |
| RSS/native growth              | cgroup/proc maps, NMT if enabled, direct-buffer/native/library evidence  | NMT detail/existing-baseline diff, native allocation profile, core     | assume `-Xmx` explains RSS                      |
| Container OOMKilled            | cgroup/Kubernetes/node events, prior logs/JFR/dumps, limits/RSS history  | reproduce with pre-enabled evidence                                    | live heap dump—the process is gone              |
| Tail latency, CPU/GC normal    | JFR I/O/locks/safepoints, wall/off-CPU profile, queues/network/cgroup    | eBPF/kernel capture aligned to workload                                | CPU-only graph treated as negative proof        |
| Crash                          | `hs_err`, core/minidump, container/node logs, exit status/signal         | matching binaries/symbols; safe reproduction                           | restart before copying local artifacts          |
| Attach unresponsive            | namespace/UID/socket/filesystem/process/cgroup/OS state                  | approved core/freeze/host tooling                                      | repeated unbounded `jcmd` attempts              |

## Cost classes

Measure these on comparable systems; labels below are relative, not promises.

| Class               | Examples                                              | Risks                                                            |
| ------------------- | ----------------------------------------------------- | ---------------------------------------------------------------- |
| Preserve existing   | backend export, copy existing logs/JFR/fatal files    | query/retention mistakes, local-copy I/O, sensitive data         |
| Small bounded query | version/flags/uptime, cgroup/proc snapshot, JFR check | attach delay, output size, unavailable command                   |
| Repeated state      | thread dumps, OS thread CPU snapshots                 | safepoint/handshake/output cost, huge virtual-thread population  |
| Sampling recording  | default-like JFR, CPU profile                         | CPU/storage, signal/event loss, privilege, perturbation          |
| Heap inspection     | class histogram, object statistics                    | high-impact VM operation and output/CPU cost                     |
| Heap dump           | live/all heap traversal and HPROF write/compress      | long pause, disk/I/O saturation, secret payload, watchdog kill   |
| Core/freeze         | coredump/gcore/crash mechanism                        | stop/kill, disk≈address space, shared-node I/O, credentials/keys |

Commands marked “Impact: Low/Medium/High” by `jcmd` still require workload-specific bounds. The
rating is not a duration SLA.

## Safe command wrapper contract

Do not paste a monolithic shell script into production. The incident automation should wrap
each tool with:

```text
unique owned directory on approved volume; fresh target-visible output path
UTC and process uptime before/after
tool/JDK version and exact arguments
per-command timeout and cancellation behavior tested
stdout/stderr/exit/signal status preserved
free bytes/inodes and write-rate guard
application SLO/CPU/I/O abort guard
checksum and format/readability verification
upload with retry, remote verification, and no premature local deletion
```

Resolve output paths in the target's filesystem/namespace, not merely the operator's shell.
Protect the directory from unrelated writers and do not precreate a file when the capture
tool requires a nonexistent destination. Overwrite behavior differs: on tested Windows
Temurin 25.0.3+9, `Thread.dump_to_file` refused an existing file while `jcmd` returned zero; `JFR.dump`
could replace an existing file. Use new paths and inspect command output plus artifact
identity/readability, rather than retrying with overwrite against prior evidence.

Reconfirm the approved process-start/container identity before a disruptive escalation;
an earlier PID can be reused after restart. Do not broaden a PID-targeted capture to a
main-class match or PID `0`, which can target multiple JVMs.

Timeout utilities can terminate the client while the JVM-side VM operation continues. Test
this for each command/JDK; “client timed out” does not prove capture stopped. Avoid issuing a
second expensive VM operation until target state is known.

## Baseline identity snapshot

Collect only approved/non-secret fields:

```bash
jcmd <pid> VM.version
jcmd <pid> VM.uptime
jcmd <pid> VM.flags
jcmd <pid> JFR.check
```

Some commands may be missing, renamed, or disabled. Run `jcmd <pid> help` against the target.
`VM.info` can be large/sensitive and command availability/impact varies; do not make it a
mandatory “subsecond” step.

Also capture orchestrator desired/ready/available replicas, pod/node/version/image identity,
recent events, restart count/reason, cgroup limits/stat/pressure, process status/maps/limits,
host load/memory/I/O/network, and exact SLO query window. Use approved platform commands and
redact secrets.

## Thread capture protocol

1. Determine platform and approximate virtual-thread counts and output budget.
2. Discover target commands: `jcmd <pid> help Thread.print` and, if present,
   `Thread.dump_to_file` help.
3. Select lock/concurrent-lock detail only if needed and supported.
4. Capture OS per-thread CPU with TID and monotonic/UTC markers.
5. Repeat based on symptom timescale; preserve failed/partial dumps.
6. Confirm the target remained responsive and service impact stayed below abort threshold.

Do not assume `Thread.print` includes virtual threads, that JSON is available on Java 17/21,
or that every textual dump carries CPU/elapsed fields. Treat output as version-specific. Match
HotSpot `nid` to OS TID using documented radix/format rather than visual guessing.

For very large virtual-thread populations, JFR events and bounded `Thread.dump_to_file` can be
more appropriate than terminal output, but measure file size and stop cost.

## JFR protocol

First inspect active recording identities, owners, settings, destinations and retention. If the
incident is already covered by a rolling recording, dump the needed supported time range to a
unique durable path while preserving the ongoing recording. Supply its verified `name` selector:
on JDK 25, `JFR.dump` without `name` includes data from all recordings. A selected recording can
still contain data enabled by another overlapping recording; its name is not a data filter.

For a fixed incident window, prefer explicit UTC instants supported by the target command,
such as `begin=2026-11-30T12:00:00Z`, over a bare local time. OpenJDK 25 resolves local selectors
in the target JVM's default time zone; relative selectors are resolved when each dump executes,
so retries can select different windows. Record the requested bounds and inspect actual coverage.
Its dump filter selects whole repository chunks: events before `begin` or after `end` can remain
in the file. A time selector is not an event-level redaction or privacy boundary. Verify content
scope before sharing and create a separately identified derivative when authorized disclosure
requires narrower content; retain the restricted original only where permitted.

JFR combines settings from active recordings. A lower threshold or additional enabled event can
increase process work and the event population retained by the baseline recording, even when
the incident recording has a different name. Record overlap windows and inventory all active
settings before interpreting size, privacy scope or overhead. Reuse adequate existing coverage;
otherwise budget the combined effect of a narrowly targeted temporary recording. Detailed event
configuration belongs to [JFR and async-profiler](../jfr-and-async-profiler/guide.md), not an improvised fleet-wide profile.

If starting a new recording:

- choose settings/events from the symptom and target JDK;
- give it a unique name and record the returned identity, owner and cleanup deadline;
- include a finite duration/stop plan and output bound;
- verify disk repository/destination and free space;
- mark workload/incident/deploy window;
- avoid enabling expensive events wholesale under peak distress;
- confirm file readability with `jfr summary`/metadata after completion.

`settings=profile` is not a universal incident default. It collects more than `default` and can
cost more; a custom JFC may be safer and more discriminating.

On completion or abort, preserve the required artifact within the remaining recovery budget,
then stop/close only the owned temporary recording and verify the baseline remains active.
Record unresolved cleanup if the target cannot confirm it; a timed-out start/stop client is not
proof of the target recording's state. Do not stop a shared recording to export its data or
reset all JFR settings as cleanup. Changes to JVM-wide `JFR.configure` repository/buffer settings
require a separate scope check; some cannot change after JFR initialization.

Bounded drill: a baseline requests a synthetic duration event only above one hour; an incident
recording requests the same event at zero threshold. Emit a short marker before, during and
after overlap. On Temurin 25.0.3+9, the during marker appeared in both dumps, and the baseline
continued after the temporary recording closed; the short before/after markers were excluded.
This checks shared event production and lifecycle, not production overhead or a privacy guarantee.
Use synthetic data and a disposable JVM with its repository/output inside the drill directory.

## NMT protocol

When NMT is enabled, preserve current summary (or approved detail) and `summary.diff` or
`detail.diff` against any existing baseline before issuing `VM.native_memory baseline`.
On OpenJDK 25 that command replaces the saved baseline; starting capture with it loses the
earlier comparison. Use only the enabled tracking level and supported commands. Record the
baseline time from existing evidence, or mark it unknown; capture time is not baseline time.

Treat `No baseline for comparison` or unavailable detail as a coverage gap, not zero growth.
Take a new baseline only for a justified future observation window within the recovery budget,
after preserving any available comparison, and record its time and process identity. It cannot
reconstruct earlier growth. Do not restart merely to obtain detail that was not recorded.
Route interpretation to `jvm-memory-gc` (JVM memory regions); this protocol preserves the evidence and its window.

## Heap protocol

Before histogram/dump:

```text
memory hypothesis and why heap evidence distinguishes it
target drained/serving state and minimum capacity
live-only versus all-object semantics
measured comparable elapsed capture time, safepoint pause, bytes and worst-case margin
volume free bytes/inodes, IOPS/blast radius, upload bandwidth
liveness/watchdog/termination/OOM risk during capture
JDK-supported compression/parallel options and their measured trade-offs
privacy classification and authorized analysts
abort/cancel semantics and partial-file handling
```

For OpenJDK 25, heap walking occurs inside the `VM_HeapDumper` safepoint and output merging
occurs afterward in `DumpMerger`. Budget and measure both phases: the overall command/JFR
heap-dump duration is not a safepoint-duration measurement. Merging can continue consuming
CPU/I/O after application threads resume. Preserve relevant safepoint logs/events rather than
deriving a pause from the artifact's timestamps.

Never pipe the dump through a network connection as the only copy unless interruption behavior
and partial detection are proven. Prefer local durable completion plus verified upload when
capacity permits.

An automatic `HeapDumpOnOutOfMemoryError` dump is only useful if the process has enough
headroom/storage/time to create it and the destination survives the failure. Test the exact OOM
mode; native/container OOM can kill the process before the JVM action.

## Core protocol

Core mechanisms differ: kernel core dump on crash, `gcore`/ptrace capture, `jcmd`-related tools,
or orchestrator/runtime facilities. They may freeze or kill the target and can write address-
space-sized sensitive files. Require incident/security approval, exact target/process-start
identity, sufficient isolated storage, matching executable/libraries/debug symbols/JDK, and
post-capture integrity.

If the JVM is already destined for termination, coordinate core capture with recovery so a
replacement restores capacity first when possible. Do not assume core collection is “last and
therefore harmless.”

## Healthy controls and fleet sampling

One affected + one healthy instance is a useful default only when versions, load, uptime,
hardware, region, and configuration are comparable. Some failures are fleet-wide, host-specific,
or heterogeneous. Select cohorts from evidence:

- affected and unaffected within same version/host class;
- old versus new rollout version;
- throttled versus unthrottled cgroup/node;
- leader/shard/partition roles;
- warm versus newly started instances.

Avoid disruptive artifacts from controls unless the comparison value exceeds risk. Existing
metrics/JFR/profile data may supply the control.

## Capture completeness report

At handoff list every attempted artifact:

| Artifact      | Target/window | Result                  | Integrity       | Perturbation     | Durable URI     | Owner            |
| ------------- | ------------- | ----------------------- | --------------- | ---------------- | --------------- | ---------------- |
| thread series | pod/process   | complete/partial/failed | checksum/read   | observed SLO/CPU | restricted link | concurrency      |
| JFR           | time range    | ...                     | `jfr summary`   | ...              | ...             | performance      |
| heap/core     | ...           | ...                     | tool/read check | pause/I/O        | ...             | memory/forensics |

Absence and failed capture are evidence about observability and must appear in the incident
timeline.

## Authoritative references

- [JDK 25 `jcmd`](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html)
- [OpenJDK 25 dump time parsing](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/jdk.jfr/share/classes/jdk/jfr/internal/dcmd/DCmdDump.java)
  and [chunk selection](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/jdk.jfr/share/classes/jdk/jfr/internal/PlatformRecording.java) — local/relative time resolution and whole-chunk filtering.
- [JDK 25 JFR setting combination](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/SettingControl.html) — active recordings combine settings; a name does not isolate event production.
- [OpenJDK 25.0.3 NMT commands](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/nmt/nmtDCmd.cpp)
  and [baseline replacement](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/nmt/memBaseline.cpp) — existing comparisons must be preserved before a new baseline resets the saved state.
- [OpenJDK 25 heap dumper source](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/services/heapDumper.cpp) — the safepoint walk and subsequent merge phases.
- [JDK 25 troubleshooting guide](https://docs.oracle.com/en/java/javase/25/troubleshoot/)
- [Kubernetes debug running pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/)
- [Kubernetes resource metrics pipeline](https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/)
