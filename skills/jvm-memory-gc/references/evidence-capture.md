# Collect the minimum missing evidence

## Preserve the incident first

1. Name the decision and what observation would reverse it. Look for existing startup
   output, rotating logs, JFR files, deployment settings, monitoring and termination
   records. Copy an incident window before rollover. Separate lifetimes across restarts.
   A new capture can test recurrence only.
2. Bind each artifact to instance, PID **and start time**, build, deployment revision,
   time zone, JVM uptime, collection settings, load and interval. Preserve the raw
   copy and record file size and digest. Keep credentials, arguments, payloads,
   object contents and identifiers out of reports. Use restricted encrypted storage,
   approved transfer, redacted working copies and a deletion deadline. No public analyzer.
3. Establish authority for this target and operation, a CPU, latency, memory and disk
   budget, a stop condition and a recovery owner. Abort escalation if impact exceeds
   the budget or recovery would be delayed. Near a hard limit prefer existing data
   and bounded OS reads. A diagnostic client in the same cgroup consumes capacity too.
4. For each producer retain status, stderr and output before filtering. Check target
   identity again on reconnect. Record dropped events, unsupported commands, clock
   changes, truncated files and missing periods. Avoid retrying an outstanding operation.

## Choose the least disruptive discriminator

| Missing fact                                      | First choice                                                | Escalate only for the remaining question                   |
| ------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| Effective collector, memory limits or region size | Startup log, deployment and existing metrics                | Matched diagnostic tools on the attributed JVM             |
| Pause versus thread delay                         | Existing GC, request, safepoint and host timelines          | Bounded logging or JFR with required event coverage        |
| Producing site                                    | Allocation counters and existing weighted stacks            | Short recording after confirming settings and overhead     |
| Retaining owner                                   | Existing HPROF or supported rooted old-object samples       | Costed root search or dump on a controlled instance        |
| Native growth                                     | Existing NMT comparisons, pools, mappings and cgroup series | New comparison interval or controlled instrumented replica |

The shell examples here and in the other procedures use POSIX syntax. Bind variables to
verified inputs. Use a compatible JDK toolchain and the target's credentials and namespace.
NEVER use `jcmd 0`, a main-class selector, untrusted arguments or a guessed PID.
Do not bypass attach policy. Check help before each supported operation.

```bash
jcmd "$pid" VM.version
jcmd "$pid" VM.flags -all
jcmd "$pid" help GC.heap_info
jcmd "$pid" GC.heap_info
jcmd "$pid" JFR.check
```

An image tag, compiler target or separate `java -version` cannot establish the live
process settings. For a dead process use archived evidence. Label any reproduction
separately. On a non-HotSpot VM verify the vendor's tooling and event semantics first.

## Acquire a bounded timeline

For an authorized controlled launch, verify selectors with the matched `java -Xlog:help`.
Use an existing private writable directory on the target with fresh names. Size rotation
from measured volume, look-back, write latency and available space. This syntax example
requires a budget for the files and rotation overhead.

```bash
"-Xlog:gc*,safepoint=info:file=$capture_dir/gc-%p-%t.log:time,uptime,level,tags:filecount=5,filesize=20M"
```

Insert extra selectors into the same selection before `:file=`. Keep the decorators.
Validate the actual output on a replica. Verbose logging and synchronous writes can
lengthen a pause. Asynchronous logging can lose events. Inspect loss notices and remove
extra verbosity on schedule. Never restart an impaired service just for coverage.

For JFR, inspect active recordings before starting one. Choose a unique name, a fresh
absolute target path and a measured duration and size budget. The following 60-second
example applies only if it fits. Check settings for event names, thresholds, stack depth,
sampling and data loss. The profile template may change overhead across all recordings.

```bash
jcmd "$pid" help JFR.start
jcmd "$pid" JFR.start "name=$recording" settings=profile duration=60s "filename=$target_jfr"
jcmd "$pid" JFR.check
```

Record the successful start and ID. Wait for completion and verify the resulting file
on the target. If early termination is required, check `help JFR.stop` and stop only
the recording you own. Preserve evidence from other recordings. Transfer the complete
file to an approved local path and confirm its digest before reading.

```bash
jfr summary "$jfr_file"
jfr metadata "$jfr_file"
jfr print --events jdk.DataLoss,jdk.ActiveSetting "$jfr_file"
```

Metadata shows schema. Verify captured counts, effective settings, relevant stacks and
window separately. Report unsupported, disabled, below-threshold or lost observations as
coverage limits. Never read a stale output immediately after `JFR.start`.

## Stop before intrusive operations

A histogram, live heap dump or forced collection can suspend application progress.
Root search can also pause the process. Require the separate retention procedure and
a justified impact decision before any of them. Do not terminate a process, attach
a live debugger, mutate flags or reset a shared measurement as routine observation.
A client timeout does not cancel accepted VM work.

Check [diagnostic command impact and options](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html)
and [unified logging configuration](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html)
on the target release.
