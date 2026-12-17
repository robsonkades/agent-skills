# Deoptimisation tooling

Log excerpts below are prior Temurin 25.0.3 observations, not guarantees or a claim that every
illustrative snippet was executed. Check the exact deployed build and recording configuration.

## Which tool for which need

| Need                                                            | Tool                                                                                        |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Continuous production monitoring, low overhead                  | JFR `jdk.Deoptimization` — on in `default.jfc`, with stack traces in `profile.jfc`          |
| Investigation session, one line per trap with `cid` and `bci`   | `-Xlog:deoptimization=debug`                                                                |
| Class-loading or mutable call-site dependency invalidation      | `-Xlog:jit+compilation=debug` (`marked for deoptimization`) plus `-Xlog:dependencies=debug` |
| Class redefinition/retransformation invalidation scope          | `-Xlog:redefine+class+nmethod=debug` plus compilation and safepoint logs                    |
| Was the invalidation a safepoint or a handshake, and how long   | `-Xlog:handshake=info`, `-Xlog:safepoint=info`                                              |
| Frame reconstruction in detail, rematerialised objects          | `-XX:+UnlockDiagnosticVMOptions -XX:+TraceDeoptimization`, one-off only                     |
| Installed compiled versions and their states, without a restart | `jcmd <pid> Compiler.codelist`                                                              |
| Machine-readable trap history for JITWatch                      | `-XX:+UnlockDiagnosticVMOptions -XX:+LogCompilation`                                        |

The first two see **uncommon traps only**. CHA invalidation, mutable call-site relinking or class redefinition
produces no `jdk.Deoptimization` event and no `-Xlog:deoptimization` line; a production
setup collecting only this JFR event misses the invalidation. Other enabled JFR event types
may still provide class-loading, safepoint or agent context.

## Unified logging

```bash
java -Xlog:deoptimization=debug:file=deopt.log:time,uptime -jar app.jar
```

One line per uncommon trap (`Deoptimization::uncommon_trap_inner`, `deoptimization.cpp`):

```
[2026-09-02T12:56:04.778-0300][0.796s] cid=1635     level=4 DeoptLab.dispatch(LDeoptLab$Shape;)J trap_bci=1 class_check maybe_recompile pc=0x00000186906628cc relative_pc=0x000000000000004c
[2026-09-02T12:56:04.262-0300][0.280s] cid=1640 osr level=4 DeoptLab.osrLoop(I)J trap_bci=6 osr_bci=4 unstable_if reinterpret pc=0x00000186906635ec relative_pc=0x00000000000002ec
```

`cid` is the enclosing nmethod's compile id, shared with `PrintCompilation` and
`jdk.Compilation`; join within the same JVM. The printed method and `trap_bci` identify the
trapping bytecode scope, which can be an **inlined callee**, not that compilation's root method.
JFR's deoptimization `method`/`bci` have the same scope. An apparent mismatch with the compilation
event's method is therefore not necessarily corrupt data or a missing compilation.

The `action` is decoded from the compiled trap request. On this baseline, JFR, unified-log
and runtime XML emission precede history/cutoff enforcement in `uncommon_trap_inner`.
For example, `action=reinterpret` can be followed by a `make_not_compilable` XML record
with reason `decompile_count > PerMethodRecompilationCutoff`. The request and observed
outcome are consistent: filtering only for `action=make_not_compilable` would miss that
exclusion. Match the JVM, method and compilation history; retain both the requested action
and observed code state instead of rewriting the event.

`osr` and `osr_bci=` describe entry into the enclosing compiled root. An OSR loop in a batch
driver can trap in an inlined helper: do not interpret the root's `osr_bci` as an index into
that helper. The printed method uses JVM descriptor form, not `Class::method`.

Retain both identities when investigating recurrence. One helper/site can occur in several
compiled roots or multiple inline contexts within one root; its aggregated count need not be
a single nmethod repeatedly failing. Resolve the inline chain with LogCompilation's nested
`jvms` scopes or `TraceDeoptimization` when that distinction changes the diagnosis. If a
`jdk.Compilation` join is missing, inspect capture start and event filtering before drawing a
conclusion; when a new JFR capture needs those joins, explicitly enable
`jdk.Compilation#enabled=true,jdk.Compilation#threshold=0ms` within the capture budget.

Three things the levels do:

- `info` emits nothing — the trap lines are at `debug`.
- `trace` adds nothing over `debug` on 25.0.3; every line is tagged `[debug]`.
- `jit+deoptimization` is not a tag set. The JVM warns and **starts anyway**, which is how
  an empty file gets read as "nothing happened". Verify accepted settings and collection
  coverage; a valid empty log can mean zero observed traps. The warning:

  ```
  No tag set matches selection: jit+deoptimization. Did you mean any of the following? deoptimization jit+thread jit+inlining jit+compilation
  ```

Class-loading dependency invalidations need the other two tags:

```bash
java -Xlog:jit+compilation=debug,dependencies=debug,class+load=info:file=jit.log:uptime -jar app.jar
```

```
[0.795s] Failed dependency of type unique_concrete_method_4
[0.795s]   context = *DeoptLab$Shape
[0.795s]   method  = {method} {0x00000186a640b478} 'area' '()J' in 'DeoptLab$Square'
[0.795s]   class   = DeoptLab$Shape
[0.795s]   method  = *{method} {0x00000186a640af30} 'area' '()J' in 'DeoptLab$Shape'
[0.795s]   witness = *DeoptLab$Shape
[0.795s]   code: nmethod
[0.795s] Marked for deoptimization
[0.795s]   dependee = DeoptLab$Circle
[0.796s]   1638   !   3       DeoptLab::main (463 bytes)   made not entrant: marked for deoptimization
```

`dependee` is the class whose loading broke the assumption; `context` is the type the
assumption was about. In this observation its load preceded the block; concurrent log lines
can interleave. Match the named failed dependency and class rather than assuming adjacency.
For redefinition/retransformation, inspect `redefine+class+nmethod=debug`: the baseline reports
`Marked dependent nmethods for deopt` or `Marked all nmethods for deopt`. The latter is the
fallback for incomplete dependency recording, not an inevitable result of attaching an agent.
See the production reference before interpreting the invalidation scope.
`-Xlog:handshake=info` shows the mechanism and its cost:

```
[0.548s] Handshake "Deoptimize", Targeted threads: 11, Executed by requesting thread: 11, Total completion time: 27900 ns
```

## JFR

Reuse an adequate existing recording. For a new capture, choose duration, event settings,
output size/location and stop conditions within the incident's time, disk and overhead budget.
Before sharing captures, inspect `LogCompilation`'s VM arguments/properties for configuration
values and local paths, and logs/JFR for sensitive application identities. Keep access to
originals restricted; redact a sharing copy while preserving the compilation IDs, scope and
timing needed for the analysis, and record any removed evidence.
The following is a bounded example, not a required 60-second wait or a reason to enable every
profile event. The shell examples use `head`/`grep`; use equivalent filtering if unavailable.

```bash
jcmd <pid> JFR.start duration=60s filename=deopt.jfr settings=profile
jfr print --events jdk.Deoptimization deopt.jfr | head -40
```

The event exists since JDK 14 (JDK-8216041). `default.jfc` enables it without stack traces;
`profile.jfc` adds them. What one looks like:

```
jdk.Deoptimization {
  startTime = 12:56:04.777 (2026-09-02)
  compileId = 1635
  compiler = "c2"
  method = DeoptLab.dispatch(DeoptLab$Shape)
  lineNumber = 12
  bci = 1
  instruction = "invokeinterface"
  reason = "class_check"
  action = "maybe_recompile"
  eventThread = "main" (javaThreadId = 3)
  stackTrace = [
    DeoptLab.dispatch(DeoptLab$Shape) line: 12
    DeoptLab.main(String[]) line: 49
  ]
}
```

`method` is a direct field of type `jdk.types.Method`; there is no `topFrame` on this event,
and `getString("topFrame.method.type.name")` throws `IllegalArgumentException`.
`instruction` is the bytecode at `bci` — `invokeinterface` says call site, `if_icmpge` says
branch — and it is the field a triage script should group by alongside `reason` and
`action`. In JMC the event is under JVM Internals, Compiler, Deoptimizations (not verified
here).

```java
try (RecordingFile rf = new RecordingFile(Path.of("deopt.jfr"))) {
    Map<String, Map<String, Long>> byMethodAndReason = new HashMap<>();

    while (rf.hasMoreEvents()) {
        RecordedEvent e = rf.readEvent();
        if (!e.getEventType().getName().equals("jdk.Deoptimization")) continue;
        RecordedMethod method = e.getValue("method");
        String site = method.getType().getName() + "#" + method.getType().getId() + "::"
                    + method.getName() + method.getDescriptor() + "@" + e.getInt("bci");
        String key = e.getString("reason") + "/" + e.getString("action");
        byMethodAndReason
            .computeIfAbsent(site, k -> new HashMap<>())
            .merge(key, 1L, Long::sum);
    }

    byMethodAndReason.entrySet().stream()
        .sorted((a, b) -> Long.compare(
            b.getValue().values().stream().mapToLong(Long::longValue).sum(),
            a.getValue().values().stream().mapToLong(Long::longValue).sum()))
        .limit(10)
        .forEach(e -> {
            System.out.println(e.getKey());
            e.getValue().forEach((r, c) -> System.out.printf("  %s: %d%n", r, c));
        });
}
```

This partial Java 11+ consumer snippet needs `java.nio.file.Path`, `java.util.*` and
`jdk.jfr.consumer.*` imports and an enclosing method that handles `IOException`. Streaming
avoids retaining every event; the aggregation still grows with unique sites. Class IDs separate
same-named classes in this recording; descriptors separate overloads. For fleet/long-window
analysis include JVM identity, time buckets and compile ID as additional dimensions. This snippet
aggregates the trap sites, not the enclosing compiled roots or full inline contexts; use the joins
above to separate them. Counts alone do not prove decay, and IDs are not stable identities across
JVM restarts.

Group by site (method **and** bci), not by method: forty sites trapping once and one site
trapping forty times need different histories. Neither count alone proves convergence,
recurrence or service impact. Verify every path against a real recording before the script ships — it fails
loudly, but only on the first run against real data.

## PrintCompilation and the compilation log

```bash
java -XX:+PrintCompilation -jar app.jar 2>&1 | grep -E "made not entrant|made not compilable"
```

JDK 25 prints the reason after `made not entrant:`. The set on 25.0.3:

```
    40   17       3       JitLab::medium (85 bytes)   made not entrant: not used
    37   23 % !   3       DeoptLab::main @ 21 (463 bytes)   made not entrant: OSR invalidation of lower level
   549   21       4       DeoptLab::dispatch (7 bytes)   made not entrant: uncommon trap
   548   24   !   3       DeoptLab::main (463 bytes)   made not entrant: marked for deoptimization
made not compilable on level 4  DeoptLab::dispatch (7 bytes)   give up compiling
```

`not used` is the replacement path for an existing entry; promotion is common but its tier
is not encoded in that reason. `OSR invalidation of lower level` retires lower-level OSR
code at the same bci, not necessarily tier 3 for tier 4. Inspect predecessor and successor
compilations. `uncommon trap` is a trap that invalidated the code and has a
matching `-Xlog:deoptimization` line with the same `cid`. `marked for deoptimization` is a
dependency invalidation in this sample and has **no** matching line there. The shown
`give up compiling` line is the recompilation cutoff. Other `made not compilable` reasons
need their own failure text; subsequent C1 compilation depends on available tiers and policy.

`made zombie` no longer exists: the sweeper and the zombie state were removed in JDK 20
(JDK-8290025). A not-entrant nmethod is unloaded by the GC once no frame references it.

The same lines with a file sink and decorators come from `-Xlog:jit+compilation=debug`. The
XML log adds the trap history C2 consulted:

```bash
java -XX:+UnlockDiagnosticVMOptions -XX:+LogCompilation -XX:LogFile=comp.xml -jar app.jar
```

```xml
<uncommon_trap thread='52936' reason='class_check' action='maybe_recompile' debug_id='0' compile_id='22' compiler='c2' level='4' count='2' state='class_check' stamp='0.539'>
<make_not_entrant thread='6056' reason='not used' compile_id='18' compiler='c1' level='3' stamp='0.022'/>
```

Before counting XML records, distinguish their context. C2 emits `<uncommon_trap bci='...'
.../>` descriptions inside a compiler task, often beneath `<parse>`, while constructing a
potential trap. These are not observations that a frame deoptimised, or proof that the guard
survived into installed code. Runtime trap records are outside compiler tasks and carry the
executing thread, compilation identity and timestamp, with nested `jvms` scopes. Preserve the
XML nesting and verify the target build's layout; counting every tag named `uncommon_trap`
mixes compiler decisions with runtime events.

A task can contain repeated parses from internal C2 retries or diagnostic repetitions under
one compile ID. Neither a repeated trap description nor a later successful task means another
frame deoptimised. A matching installed `nmethod` also does not establish that every earlier
attempt's guard survived. Use [Compilation logs](../compilation-and-inlining-logs/guide.md) for task/attempt provenance when
that distinction changes the diagnosis, and keep runtime-event counts separate.

On the examined C2 path, the outer `<uncommon_trap count='...'>` is the trapping method's
MethodData total for that reason, logged before this trap's update; it is **not a per-bci event
count**. `state` instead describes history at the trapping bci. Earlier traps at other bcis and
interpreter updates can contribute to the method total. Do not use `count` as the rate at this
site, a capture-window count or a direct remaining-cutoff calculation. Count actual captured
events by identity and time for those observations, keeping collection limits explicit.

An isolated Temurin 25.0.3+9 check on 2026-09-25 exercised two compiled callers with an inlined
`helper(II)I`. JFR and unified logs named `helper` at bcis 3 and 10, while their compilation IDs
joined to `rootOne` and `rootTwo` respectively. The second XML trap already had `count='1'`
although it was the first trap at bci 10. This verifies the attribution/counter distinction in
that fixture, not a production event rate or performance effect. JITWatch reads the XML file.

## The live process

```bash
jcmd <pid> Compiler.codelist | grep 'Hold.dispatch'
```

```
16 4 1 Hold.dispatch(LHold$Shape;)J [0x0000013b87bb0d88, 0x0000013b87bb0e80 - 0x0000013b87bb0f20]
21 4 1 Hold.dispatch(LHold$Shape;)J [...]
30 1 0 Hold.dispatch(LHold$Shape;)J [...]
```

Columns are compile id, tier, state (`0` in use, `1` not entrant), method. Two not-entrant
tier-4 versions and one live tier-1 version is the picture of a method that hit the cutoff
(this process was run with `-XX:PerBytecodeRecompilationCutoff=0` to force it). No restart,
no startup flag is needed for this snapshot. It identifies installed code, not which version
every current frame executes; OSR and already-active frames require execution context.

## TraceDeoptimization

```bash
java -XX:+UnlockDiagnosticVMOptions -XX:+TraceDeoptimization -jar app.jar 2>&1 | grep -A 6 "UNCOMMON TRAP"
```

A `diagnostic` flag since JDK 18 (JDK-8154011); without the unlock the JVM refuses to start
with `Error: VM option 'TraceDeoptimization' is diagnostic and must be enabled via …` on the
JDK 25 baseline. For later releases, inspect `java -Xlog:help` and `PrintFlagsFinal` rather
than assuming a mainline change has shipped. The output on 25.0.3:

```
UNCOMMON TRAP method=DeoptLab.dispatch(LDeoptLab$Shape;)J  bci=1 pc=0x000001c6da2411cc, relative_pc=0x000000000000004c, debug_id=0 compiler=c2 compile_id=21 (@0x000001c6da2411cc) thread=68856 reason=class_check action=maybe_recompile unloaded_class_index=-1 debug_id=0
DEOPT PACKING thread=0x000001c6c7701fa0 vframeArray=0x000001c6efb43dc0
   Compiled frame (sp=0x00000050a31ff1d0 unextended sp=0x00000050a31ff1d0, fp=0x000000062383bd20, real_fp=0x00000050a31ff1f0, pc=0x000001c6da2411cc)
   Virtual frames (innermost/newest first):
      VFrame 0 (0x000001c6efa49fe8) - DeoptLab.dispatch(LDeoptLab$Shape;)J - invokeinterface @ bci=1
DEOPT UNPACKING thread=0x000001c6c7701fa0 vframeArray=0x000001c6efb43dc0 mode=2
```

One `VFrame` per inlined level adds the reconstruction chain beyond the trap method already
named by `-Xlog:deoptimization` and JFR. Unlike the unified log it also prints the packing
block for a dependency invalidation, since that goes through the same frame reconstruction.
Its volume is proportional to every deoptimisation in the process, so it belongs to a single
deep-dive session and never to continuous production.

## The limits, and where each is enforced

Defaults from `-XX:+PrintFlagsFinal -version` on Temurin 25.0.3; enforcement points from the
JDK 25 source.

| Flag                             | Default             | Enforced in                                                                          | Effect when reached                                                                                                                         |
| -------------------------------- | ------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `PerBytecodeTrapLimit`           | 4                   | `uncommon_trap_inner`, `deoptimization.cpp`                                          | A `maybe_recompile` trap at a bci with prior traps makes the nmethod not entrant                                                            |
| `PerMethodTrapLimit`             | 100                 | `Compile::too_many_traps`; `uncommon_trap_inner`                                     | C2's cumulative per-reason backstop; runtime also forces invalidation from the trapping MethodData reason total                             |
| `PerMethodSpecTrapLimit`         | 5000 (experimental) | same                                                                                 | Corresponding limit for `speculate_*` reasons                                                                                               |
| `PerBytecodeRecompilationCutoff` | 200                 | `uncommon_trap_inner`; `/8` in `too_many_recompiles`                                 | Earlier `Action_none` decision at MethodData overflow count ≥25 with prior site history; C2 exclusion when that count >200                  |
| `PerMethodRecompilationCutoff`   | 400                 | `MethodData::inc_decompile_count`, `methodData.hpp`; `/2+1` in `too_many_recompiles` | Earlier `Action_none` decision at cumulative decompile count ≥201 with prior reason history; loaded-method C2 exclusion when its count >400 |

`PerBytecodeTrapLimit` is not what makes C2 stop speculating at a bci: `too_many_traps`
treats any recorded trap as enough ("Assume PerBytecodeTrapLimit==0"). The limit only
decides how many `maybe_recompile` hits the old code tolerates before it is invalidated.
Some reasons are also counted by the interpreter when the bytecode re-executes after the
trap, so the limit is "in effect a little smaller than it looks" (comment in
`deoptimization.cpp`) — a `null_check` site was invalidated on the third hit, a
`class_check` site on the fourth.

C2's fallback `too_many_traps(reason, ...)` compares `Compile::trap_count(reason)`.
`Parse::Parse` accumulates that history and the compilation's decompile count from parsed
root/inlined methods; these are not simply the current method's own MethodData counters.
Keep that compiler-side aggregate separate from the runtime MethodData counters and the
events observed in a recording. A callee can contribute history to a caller's compilation
even when the caller has no captured trap at the reported site.

`too_many_recompiles` combines MethodData counters with prior trap/recompiled-site information;
the overflow count is not an independent exact counter at each bci. Runtime exclusion tests
strictly `>` the configured cutoff (201 and 401 for the respective default counters), unlike
the earlier `>=` tests. Neither flag value can be reconstructed by counting JFR events alone.

## Correlating deoptimisations with latency spikes

Extract trap timestamps from the log, extract spike timestamps from the request log, and
count spikes that fall within an explicit window of a trap. The window is a parameter you
state, not an impression from scrolling the log. Include the `marked for deoptimization`
lines from the compilation log, or the correlation misses every class-loading event.

```python
# Illustrative counts, not a causal test. Normalize request ts to this JVM's uptime
# in seconds first; verify parser/recording coverage separately, including valid zero events.
import re

def correlate(deopt_log, comp_log, request_log, window_s=2.0, spike_threshold_ms=500):
    deopt_times = []
    with open(deopt_log) as f:
        for line in f:
            m = re.search(r'\[(\d+\.\d+)s\].*trap_bci=', line)
            if m:
                deopt_times.append(float(m.group(1)))
    with open(comp_log) as f:
        for line in f:
            m = re.search(r'\[(\d+\.\d+)s\].*marked for deoptimization', line)
            if m:
                deopt_times.append(float(m.group(1)))

    spikes = []
    with open(request_log) as f:
        for line in f:
            m = re.search(r'ts=(\d+\.\d+).*latency=(\d+)', line)
            if m and int(m.group(2)) > spike_threshold_ms:
                spikes.append(float(m.group(1)))

    hit = sum(1 for s in spikes
              if any(abs(s - d) < window_s for d in deopt_times))
    print(f"spikes={len(spikes)} deopts={len(deopt_times)} correlated={hit}")
```

The defaults are illustrative, not an SLO or significance threshold. Define whether request
timestamps mark start or completion and, for attribution, relate events to request intervals.
Align clocks, JVM identity, coverage and workload; two seconds of symmetric overlap can
include unrelated events or events after a request finished. Compare against ordinary windows
and plausible alternatives before attributing latency. These counts establish neither causality
nor the fraction of fleet latency caused by deoptimisation.

An uncommon trap reconstructs the trapping thread's frame and does not itself imply a
process-wide stop. A fleet or process-wide spike warrants checking recompilation CPU,
dependency handshakes, safepoints and other concurrent load as relevant. Mechanism logs and
request/service evidence, not timestamp coincidence, decide which contributed.

## Session checklist

- [ ] Tag/level, time window and collection coverage confirmed; zero events distinguished from missing data
- [ ] If dependency invalidation matters, compilation/dependency evidence examined;
      absent coverage remains an explicit limitation rather than forcing another capture
- [ ] JFR field names and reason strings confirmed with `jfr print` on this runtime —
      including the `_or_` suffixed names
- [ ] Receiver-guard traps distinguished from dependency invalidations; CHA attribution
      backed by failed-dependency evidence, not just `marked for deoptimization` timing
- [ ] Events grouped by method **and** bci, reason and action, over a stated time window
- [ ] Any `action=none` site identified, and the method's decompile history explained
- [ ] Site rate and service outcome checked under continued representative demand;
      unresolved attribution has a bounded next check, not an assumed fix
- [ ] If the fix narrowed a static type or made a class `final`, no other code path depended
      on subclassing it
- [ ] Temporary diagnostics restored to the prior configuration after the investigation

## Authoritative sources

- [JDK 25.0.3+9 HotSpot `deoptimization.cpp`](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/runtime/deoptimization.cpp)
  — `log_deopt`/`post_deoptimization_event` separate the nmethod ID from the trap scope;
  `uncommon_trap_inner` emits the requested action before enforcing history/cutoffs and logs
  the method reason count and bci state separately.
- [JDK 25.0.3 compiler trap descriptions](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/graphKit.cpp)
  — `GraphKit::uncommon_trap` emits the compiler-task XML entry while building the graph.
- [JDK 25.0.3 C2 profile accumulation](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/parse1.cpp) and [threshold decisions](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/compile.cpp)
  — `Parse::Parse` accumulates parsed-method histories; `too_many_traps` and `too_many_recompiles`
  distinguish compiler aggregates from method/site data.
- [JDK 25.0.3 C2 retry loop](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/c2compiler.cpp)
  — internal retries can construct several `Compile` attempts for one task; detailed evidence
  interpretation belongs to [Compilation logs](../compilation-and-inlining-logs/guide.md).
- [JDK 25 compilation installation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/ci/ciEnv.cpp) — replacement can retire an existing entry without identifying a tier transition.
- [JDK 25 OSR installation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/oops/instanceKlass.cpp) — lower-level OSR invalidation at the same bci.
- [JDK 25 JFR event definitions](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/metadata/metadata.xml)
- [JDK 25 `jcmd` documentation](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html)
- [RecordingFile API](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/consumer/RecordingFile.html) — streaming traversal and static `readAllEvents(Path)`.
- [JDK-8154011: make `TraceDeoptimization` diagnostic](https://bugs.openjdk.org/browse/JDK-8154011)
