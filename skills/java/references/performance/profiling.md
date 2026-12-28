# Capture the missing evidence

## Select one discriminator

Write down the predicted difference between the suspect and a matched control.
Prefer an existing recording covering both the bad window and enough comparable work.
Start with low-overhead JFR where its enabled events answer the question. Add a
bounded async-profiler session for missing stack, weight or clock evidence.

| Observation                        | First view                                                  | Cross-check before attribution                                 |
| ---------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------- |
| CPU per completion rose            | CPU samples by worker and stack                             | Process CPU seconds, GC/JIT CPU and throttled time             |
| Slow requests with spare CPU       | Wall samples split by state, JFR file/socket/park durations | Slow cohort timeline, queue, downstream or scheduler delay     |
| Allocation per operation rose      | Weighted allocation sites                                   | Allocation rate, object classes and post-GC floor              |
| Threads queue behind work          | Lock samples and JFR monitor enter, wait and park events    | Owner, protected work, wait duration and request path          |
| Brief stalls or startup regression | Already-running JFR, GC and safepoint logs                  | Process age and timestamps of pauses, compilation and requests |

Wall sampling includes running and idle threads. Isolate the relevant population.
A method's CPU samples cannot explain an elapsed stall by themselves. A wait in
progress may still be absent from duration events. For a live hang, obtain bounded
thread evidence if safe. Check virtual-thread coverage and distinguish carriers
from logical tasks. Never attribute a carrier's entire stack weight to one request.

## Establish the production budget

1. Identify PID, start time, effective user, namespace and target-visible output
   directory. Verify attach policy, tools, free space, retention and access to artifacts.
   Recheck identity after a restart. Use a trusted analysis host for untrusted inputs.
2. Set an explicit maximum duration, storage budget, overhead guardrail, abort owner
   and stop procedure. Base them on prior calibration or a representative canary.
   Without a safe budget, use offline evidence or propose a controlled reproduction.
3. **BAN** `Thread.dumpStack()` in production profiling, dump loops, unbounded traces
   and high-overhead sampling on serving instances. Never bypass attach restrictions,
   change host-wide permissions or stop someone else's session.
4. Before imminent recovery, preserve existing rolling recordings, GC logs, cgroup
   deltas, process identity and clocks on authorized durable storage. Skip disruptive
   work that threatens recovery. A killed process cannot run shutdown hooks.

## Inspect or collect JFR

These shell examples use a verified `pid`, unique recording `name` and new absolute
`file` in the target filesystem. Substitute the approved interval for the example 60s.
Inspect the target command help before use.

```bash
jcmd "$pid" help JFR.start
jcmd "$pid" help JFR.dump
jcmd "$pid" help JFR.stop
jcmd "$pid" JFR.check
```

If an existing recording covers the window, select its ID as `existing` and dump it
without stopping it. Check its retained interval. Otherwise start one owned recording.

```bash
# Existing recording
jcmd "$pid" JFR.dump name="$existing" filename="$file"

# Alternative for a new bounded recording
jcmd "$pid" JFR.start name="$name" settings=default duration=60s filename="$file"
jcmd "$pid" JFR.check name="$name" verbose=true
```

For early abort, verify the recording is still yours before using
`jcmd "$pid" JFR.stop name="$name"`. Check the configured destination and residual
disk use. Duration limits time only. Budget the repository and exported file.
Concurrent recordings combine settings. Inspect effective periods, thresholds
and stack capture before treating the selected template as evidence of coverage.
Use `settings=profile` only for a justified short capture within the measured budget.

After the writer closes, run these commands against the authorized local copy.

```bash
jfr summary "$file"
jfr metadata "$file"
jfr print --events jdk.CPULoad,jdk.ExecutionSample,jdk.NativeMethodSample --stack-depth 64 "$file"
jfr print --events jdk.JavaMonitorEnter,jdk.JavaMonitorWait,jdk.ThreadPark,jdk.SocketRead,jdk.FileRead "$file"
```

Select only available events relevant to the hypothesis. Verify time zone, window,
stack truncation, thresholds, sample counts and data loss. Display depth cannot
restore missing frames. Use execution samples as selected observations. Establish
their sampling policy before estimating CPU cost. For startup, use an approved
launch-time recording in a reproduction if attach would miss the phase.

## Fill a specific gap with async-profiler

Use the v4.5 examples on supported HotSpot Linux or macOS targets. On Windows
prefer supported JFR events. Verify the release and matching converter. Check `asprof -v`,
`asprof --help`, `asprof list "$pid"` and `asprof status "$pid"`. For an existing
agent, compare `asprof -v "$pid"` where supported. Serialize session ownership.
If already profiling, coordinate with its owner. Do not replace the session.

Choose **one** supported command. Set `out` to a fresh capacity-checked directory.
Example durations are illustrative. Calibrate sampling interval and stack mode
against thread count, event rate and measured perturbation.

```bash
asprof -e cpu   -d 30 -f "$out/cpu.jfr"   "$pid"
asprof -e wall  -d 30 -f "$out/wall.jfr"  "$pid"
asprof -e alloc -d 30 -f "$out/alloc.jfr" "$pid"
asprof -e lock  -d 30 -f "$out/lock.jfr"  "$pid"
```

**Before starting**, arrange an independent stop for controller loss. The v4.5
launcher manages `-d` in the client. An alternative on that version is
`asprof start -e cpu --timeout 30 -f "$out/cpu.jfr" "$pid"`. This starts asynchronously.
Check status and file completion. For abort use `asprof stop "$pid"` ONLY IF this
controller successfully started and still owns the session. A successful launch
does not establish a readable capture.

If attach fails, check UID, namespace, VM and filesystem. If samples are missing,
check engine support, perf policy, symbols, stack walker and eligible event activity.
Record the actual engine and fallback. Use JFR or a supported lower-privilege
engine only if its semantics fit. Escalate a residual kernel question to
the runtime and platform guide `references/platform.md` with aligned timestamps, PID namespace and missing signal.

## Read the graph before naming a hotspot

For an async-profiler v4.5 recording, generate only the view matching the captured
event. Preserve the input and choose fresh output paths. Verify one known stack
and the selected weight before interpreting the graph.

```bash
jfrconv --cpu "$out/cpu.jfr" "$out/cpu.html"
jfrconv --wall --threads "$out/wall.jfr" "$out/wall.html"
jfrconv --alloc --total "$out/alloc.jfr" "$out/bytes.html"
jfrconv --lock --total "$out/lock.jfr" "$out/wait.html"
```

For combined recordings select one event family per view. Batched wall events can
represent several samples. In v4.5 the producer's `--lock` interval applies to a
cumulative wait counter. An empty view cannot exclude every individual long wait.
Check the [converter options](https://github.com/async-profiler/async-profiler/blob/v4.5/src/converter/one/convert/Main.java)
against the installed release.

- Identify producer and converter, event, unit, filters and total weight. A JFR
  container can hold different event schemas. Inspect the actual recording.
- Width can represent counts, CPU, estimated bytes or wait duration. Horizontal
  order does not establish chronology. Inspect inclusive and self weight separately.
  Never add an ancestor to its descendants. Trace broad parents to owning leaves
  and regroup repeated callees by caller.
- Split unrelated work, GC, compiler, profiler and idle threads. Check dropped,
  unknown, native and truncated stacks. Resolve missing symbols before assigning cost.
- Compare absolute weight per comparable operation under matched settings. Correct
  for different sampling periods and lost coverage or declare the comparison invalid.
  Validate a differential graph's direction with a known change.
- A zero result needs an enabled event, an eligible completed opportunity and
  adequate capture sensitivity. Check a positive control before ruling out a cause.
- Return the path, event, denominator, absolute and relative weight, plausible
  competing cause, and the measurement that would distinguish them. Keep raw
  captures private and share only redacted findings.

Check the deployed versions against the [JDK diagnostic commands](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html),
[JFR tool](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jfr.html) and
[async-profiler v4.5 options](https://github.com/async-profiler/async-profiler/blob/v4.5/docs/ProfilerOptions.md).
