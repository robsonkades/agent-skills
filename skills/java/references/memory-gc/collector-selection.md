# Decide whether to change collectors

## Lock the runtime

Use the deployed VM version, full vendor build, architecture, startup log, effective
flags with origin, visible processors, quotas and detected memory. Reconcile inherited
options from launch scripts, environment and deployment. Preserve warnings. An
accepted option can be ignored, overridden or irrelevant to the chosen collector.

For an authorized disposable reproduction, use the matching executable, supported
options and resource envelope. Compare startup status, stdout and stderr, then
verify the resulting **live** settings. Check each environment separately.
Do not replay untrusted launch arguments, agents, paths or production heap commitments.
The following probes describe only the launch under test.

```bash
"$java_bin" -Xlog:gc+init=info,os+container=trace -XX:+PrintFlagsFinal -version
jcmd "$pid" VM.version
jcmd "$pid" VM.flags -all
```

Identify explicit selectors (`-XX:+UseG1GC`, `-XX:+UseZGC`, `-XX:+UseShenandoahGC`,
`-XX:+UseParallelGC` or `-XX:+UseSerialGC`). Verify the effective flag and mode.
Do not infer the chosen collector from a default, CPU count
or deployment manifest. Unsupported builds require a compatibility finding and
a verified alternative. Never change the target JDK as part of GC triage.

## Screen candidates against measured constraints

Keep the current collector as the control. Require the objective, failure mechanism,
available heap window, whole-process budget and spare CPU for each candidate. If
the dominant cause is an unwanted strong owner, missing native release, queueing
or unrelated host delay, address that cause before a collector trial.

| Candidate        | Evidence that warrants a trial                                                                   | Evidence that defeats it                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| G1               | Mixed latency and throughput objective with measured evacuation room and tolerable stops         | Root, copy or mixed work exceeds the request budget, evacuation fails or concurrent marking competes for CPU |
| Generational ZGC | Material GC stops remain on the critical path and concurrent work has CPU and memory headroom    | Allocation stalls, quota saturation, residency or reduced useful throughput break guardrails                 |
| Shenandoah       | Supported build and mode, measured benefit possible from concurrent evacuation                   | Pacing, insufficient free capacity, degenerated or Full collections offset shorter stops                     |
| Parallel GC      | Batch completion or useful work per CPU dominates and measured young/full stops fit the deadline | Long pauses disrupt dependent work or workers monopolize a shared quota                                      |
| Serial GC        | Small, short-lived or CPU-limited workload benefits from lower measured overhead                 | Single-worker collection cannot meet the deadline or throughput target                                       |

For Parallel and Serial separate young and full populations by log cause. Compare
copy and promotion pressure, full-collection frequency, reclaimed bytes, time stopped,
CPU per job, resident peak and total job duration. Include the startup cost of short
jobs. Full collection can fit the batch budget. Avoid applying G1 phase names,
region arithmetic or G1 controls to these collectors. Exclude Epsilon from production
selection. Delegate isolated no-reclamation benchmarking to the performance guide `references/performance.md`.

## Enforce flag policy

**BAN** obsolete flags in generated modern configurations. Explain legacy records
in the original release context. A compatibility finding can identify an invalid
option without performance telemetry. It grants no tuning decision.

| Input                                                             | Action                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CMS, `-XX:+UseConcMarkSweepGC`, `-XX:PermSize`, `-XX:MaxPermSize` | Reject on the 17/21/25 targets. Establish why the old option existed. Do not translate a PermGen number into a metaspace cap.                                                                                                                                   |
| `-XX:+PrintGCDetails`, `-XX:+PrintGCTimeStamps`, `-Xloggc`        | Replace legacy logging in a reviewed capture plan with supported unified selectors, decorators and rotation. Verify tags from actual output.                                                                                                                    |
| G1 `-Xmn`, `-XX:NewRatio`, `-XX:NewSize` or `-XX:MaxNewSize`      | NEVER prescribe fixed young sizing. Identify inherited constraints and test their removal separately against pause, frequency and promotion evidence.                                                                                                           |
| `ZGenerational`                                                   | JDK 17 has legacy ZGC only. On 21–22 generational ZGC requires opt-in. On 23 it is default, with an older mode still selectable. From 24 only generational remains. Reject either sign of the obsolete option on 24+ even if a build accepts it with a warning. |
| `ShenandoahGCMode`                                                | Verify distribution support. Generational mode was experimental on 24 and product opt-in on upstream 25. Inspect effective startup mode and heuristic on every build.                                                                                           |
| `-Xms` equal to `-Xmx`, `AlwaysPreTouch`                          | Require growth or page-fault evidence, startup deadline, resident budget and idle footprint comparison. Fixed commitment restricts shrinking. Pre-touch shifts work to startup.                                                                                 |
| Explicit GC suppression                                           | Trace the caller and cause. Check direct buffer recovery, reference processing and diagnostic requests before considering suppression.                                                                                                                          |
| Experimental, diagnostic or inherited collector-specific options  | Identify the owning collector and target support. Remove obsolete baggage in the candidate diff. Never add an unlock or ignore-unrecognized switch to silence a failure.                                                                                        |

Check the [21 flag definition](https://github.com/openjdk/jdk/blob/jdk-21-ga/src/hotspot/share/gc/shared/gc_globals.hpp),
[23 mode selection](https://docs.oracle.com/en/java/javase/23/gctuning/z-garbage-collector.html),
[24 removal](https://docs.oracle.com/en/java/javase/24/gctuning/z-garbage-collector.html)
and [25 Shenandoah flags](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/gc/shenandoah/shenandoah_globals.hpp).

## Control the comparison

Keep application, runtime, resource limits, effective heap, warm-up, load shape and
instrumentation comparable. A collector swap and removal of its incompatible options
form one documented migration. Separate any resize into another experiment. Keep
the arrival model realistic during stalls. Report admission, completions and errors
so shedding slow work cannot masquerade as a lower p99.

Exercise representative peaks, allocation bursts, large objects and recovery. Compare
request p99, full job time where relevant, useful work per CPU, stopped fraction,
stall/pacing distribution, memory high-water marks and safety margin. Set rollback
on the affected objective, regressions and capacity limits before testing. A launch
probe verifies compatibility only. A favorable microbenchmark alone cannot authorize
a production switch.
