# Enabling Graal and comparing it fairly

Every flag and message below was verified on GraalVM CE 25.0.2 (`25.0.2+10-jvmci-b01`,
Windows x64) and Temurin 25.0.3 unless marked otherwise. Confirm option names against
`-XX:+JVMCIPrintProperties -Djdk.graal.PrintPropertiesAll=true` on the build in use before
they go into a script. The tested CE 25.0.2 native configuration rejects an unknown Graal
option even with `-version`; option parsing is distinct from lazy compiler initialization.

## Where the compiler comes from

```bash
# Bash; GRAALVM_HOME names the selected, already provisioned distribution.
# Use its executable explicitly: setting JAVA_HOME does not change PATH.
"$GRAALVM_HOME/bin/java" -version
"$GRAALVM_HOME/bin/java" MyApp   # libgraal is the default in the full distribution
```

What a GraalVM 25 distribution actually contains: the compiler as the `jdk.graal.compiler`
module in the runtime image (5,038 classes on CE 25.0.2 — that is jargraal) and the same
compiler compiled ahead of time into `bin/jvmcicompiler.dll` on Windows
(`lib/libjvmcicompiler.so` on Linux, not verified here) — that is libgraal. There is no
`lib/jvmci/` directory or `graal-compiler.jar` in that distribution. Do not infer the layout
or compatibility of separately supplied compiler artifacts from this bundled image.

What a stock OpenJDK contains, verified on Temurin 25.0.3:

```
$ java --list-modules | grep graal
jdk.graal.compiler@25.0.3
jdk.graal.compiler.management@25.0.3
$ jimage list $JAVA_HOME/lib/modules   # jdk.graal.compiler holds exactly one class:
    module-info.class
```

The module exists so that a GraalVM build can be produced from the same source tree
(JDK-8318027, Galahad preparation); it carries no compiler. Every JVMCI flag is present but
`{JVMCI experimental}`:

```
$ java -XX:+UseJVMCICompiler -version
Error: VM option 'UseJVMCICompiler' is experimental and must be enabled via -XX:+UnlockExperimentalVMOptions.

$ java -XX:+UnlockExperimentalVMOptions -XX:+EnableJVMCI -XX:+UseJVMCICompiler -version
openjdk version "25.0.3" 2026-04-21 LTS        # exit 0 — nothing was compiled yet

$ java -XX:+UnlockExperimentalVMOptions -XX:+EnableJVMCI -XX:+UseJVMCICompiler Hot
Cannot use JVMCI compiler: No JVMCI compiler found  # exit 1, at the first compile request

$ java -XX:+UnlockExperimentalVMOptions -XX:+UseGraalJIT Hot
Cannot use JVMCI compiler: JVMCI compiler 'graal' specified by jvmci.Compiler not found
```

`-version` alone is therefore not a compiler smoke test. With JVMCI compilation enabled,
`-XX:+BootstrapJVMCI` forces compiler loading in a preflight and exposes this missing-compiler
failure. Bootstrap adds work; use it for validation rather than automatically adding it to
every production launch. On GraalVM the same three flags print as `{JVMCI product}` (`EnableJVMCIProduct=true
{jimage}`), and `-XX:+UseGraalJIT` is accepted as a synonym for the default.

JVMCI permits externally built compilers; JEP 410 removed the bundled compiler, not that
interface. External artifacts need a compatible JDK/JVMCI build, loading arrangement and
support policy, none of which a flag supplies. The compiler project's own build instructions
also require a compatible JDK; no external installation is exercised here.

Polyglot 25.1's release notes withdraw the `org.graalvm.compiler`/`--upgrade-module-path`
jargraal route specifically for its optimizing Truffle runtime, and point users needing that
route to Polyglot 25.0 LTS. Do not apply this component/version restriction to every host-JIT
integration or silently replace an established compatible setup.

## Confirming the mode and who compiled tier 4

```bash
java -Djdk.graal.ShowConfiguration=info -cp app.jar Main
# libgraal:
#   Using "Graal Community compiler with Truffle extensions" loaded from a Native Image shared library (gc=Serial GC)
# jargraal (-XX:-UseJVMCINativeLibrary):
#   Using "Graal Community compiler with Truffle extensions" loaded from class files
# Oracle GraalVM prints its own compiler name; economy prints "Graal Economy compiler".
```

`(gc=Serial GC)` describes the libgraal isolate's own heap, not the application: the same
run has `UseG1GC=true {ergonomic}` in `-XX:+PrintFlagsFinal`. Do not file it as "Graal
switched my GC".

`-XX:+PrintFlagsFinal -version | grep UseJVMCINativeLibrary` records the configured mode.
It does not prove Graal ran: C2 can be selected while that flag remains true. Pair it with
the configuration message and compilation events from the actual workload.

Which compiler produced a given nmethod is **not** in `-XX:+PrintCompilation`: under Graal the
lines are identical to C2's, tier column `4`, same `made not entrant: uncommon trap` reasons.
The two places that do name it:

```bash
# Graal's own log, one line per completed compilation (option verified on CE 25.0.2):
java -Djdk.graal.PrintCompilation=true Main
# HotSpotCompilation-146  Ljava/util/HashMap;  afterNodeInsertion  (Z)V | 231us  2B bytecodes  128B codesize ...

# JFR: retain whole events, including outcome and level. A threshold can exclude short
# compilations; explicitly enable the event and set its threshold to zero.
java '-XX:StartFlightRecording=filename=g.jfr,jdk.Compilation#enabled=true,jdk.Compilation#threshold=0ms' Main
jfr print --json --events jdk.Compilation g.jfr > compilations.json
```

`jdk.Compilation` reports attempts, including failures. Inspect each event's `values`:
require `succeded = true` (the JDK 25 field is spelled this way), `compileLevel = 4`, and
the relevant `method`. A method inlined into a caller may have no separate compilation;
inspect the caller and inlining evidence instead. Retain the process/fork, timestamp and
`compileId`; counting compiler-name strings can count failed or unrelated compilations.

On Temurin the tier-4 events say `compiler = "c2"`; on GraalVM CE they say `"jvmci"`; C1
says `"c1"` on both. A JVMCI event identifies the JVMCI compiler path; confirm the Graal
implementation through distribution/configuration evidence. Successful compilation alone
does not establish that code remained active after deoptimisation or invalidation; correlate
the workload timeline and execution profile when making that claim. Recording can also start with
`jcmd JFR.start`, but it cannot recover compilations that completed before recording began.
No tier-4 events is inconclusive until event settings and compilation activity are checked.

## Comparing with JMH: one binary, one variable

The GraalVM documentation's own recommendation for a comparison is `-XX:-UseJVMCICompiler`,
which hands tier 4 back to C2 inside the same GraalVM build. Verified on CE 25.0.2: with the
flag, `Hot::sum` reaches tier 4 with no Graal configuration line and the JFR compiler field
reads `c2`. That removes the JDK base, the class library and the GC build as variables.

```bash
# Bash; existing benchmark JAR, JMH 1.37 option syntax. Flags below target the forks.
# Graal side:
"$GRAALVM_HOME/bin/java" -jar benchmarks.jar MyBench -f 3 \
    -jvm "$GRAALVM_HOME/bin/java" -jvmArgs "-XX:+UseG1GC -XX:+UseJVMCICompiler" \
    -rf json -rff graal.json

# C2 side, same binary:
"$GRAALVM_HOME/bin/java" -jar benchmarks.jar MyBench -f 3 \
    -jvm "$GRAALVM_HOME/bin/java" -jvmArgs "-XX:+UseG1GC -XX:-UseJVMCICompiler" \
    -rf json -rff c2.json
```

JMH 1.37 chooses explicit fork options before `@Fork` settings, then falls back to the
launcher JVM/arguments. Thus `@Fork(jvmArgs = {"-Xmx512m"})` can discard a compiler flag
placed only on the launcher. `-jvmArgs` replaces that base argument list: include the
benchmark's required heap, module and agent options identically on both sides. Inspect
`jvmArgsPrepend`/`jvmArgsAppend`, environment-injected options and profiler additions for
conflicts. Retain the JMH VM header and `-v EXTRA` fork command, and confirm compiler evidence
inside the measured forks. A JFR recording of the launcher proves nothing about their hot
code. Use separate recording files per fork; keep diagnostic runs distinct from timing runs
unless equivalent instrumentation is intentionally part of the comparison.

A comparison with the production OpenJDK build is relevant when migration or rollback uses
that image and suitable evidence is missing. It measures the combined runtime migration,
including compiler, distribution and build differences; it cannot isolate the compiler's effect.

Pin the GC and other non-treatment flags on both runs even when defaults currently match.
Also save `PrintFlagsFinal`: ergonomics can react to CPUs/memory, and “same binary” does not
prove that every selected runtime value stayed equal.

## Warm-up: how much is enough

```java
@Warmup(iterations = 10, time = 2)   // partial JMH annotation: starting point, not a guarantee
```

The stabilisation criterion is evidence of a stationary measurement region, not an iteration
count or a universal percentage. Use `-v EXTRA` to inspect per-iteration scores, multiple
forks to separate process effects, and retain raw JSON with uncertainty. If scores trend or
forks settle at different levels, investigate compilation, caches, GC and workload changes;
extend warm-up only when that addresses the cause, or report the non-steady result. Continued
compilation or code-cache growth is a diagnostic clue, not sufficient proof that the measured
path is still warming: unrelated background work may continue during a stable measurement.

On JDK 25, `jdk.CompilerStatistics` contains cumulative VM-wide counters, without method or
compiler identity. Compare `compileCount` and `totalTimeSpent` deltas within the same process
to summarize compilation activity, not to identify when Graal or the application became warm.
`totalTimeSpent` aggregates compilation elapsed time, including failed attempts; it is neither
process uptime nor compiler CPU time. See the [JDK 25 event producer](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/periodic/jfrPeriodic.cpp)
and [compilation accounting](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/compiler/compileBroker.cpp).
A flat counter also cannot establish steady state: caches or dependencies can keep changing
application latency after compilation subsides. Correlate successful relevant `jdk.Compilation`
events with throughput/latency over the same workload timeline. For deployment readiness,
measure the actual cold-to-ready path under representative traffic and its deadline; compiler
quietness alone is not a readiness condition.

If the run is in jargraal mode, distinguish compilation of the compiler from compilation
of the application. On CE 25.0.2, `CompileGraalWithC1Only=true` is the default; under
`-XX:-UseJVMCINativeLibrary`, inspect `jdk.graal.compiler.*` in `PrintCompilation` to
observe the compiler's own C1 activity. Under this setting it does not reach tier 4.
That can make each compilation more expensive. It does not establish an application
slowdown after compilation stops: installed application code can run without paying that
cost again until further compilation/recompilation. Compare cold lifetime, time to steady
state and compilation CPU; additional warm-up can amortise prior compilation work but cannot
make the compiler itself tier-4 compiled under this setting. Confirm the mode before
generalising a warm-up requirement. No timing ratio is supplied without a reproducible workload.

## Compiler configurations

`-Djdk.graal.CompilerConfiguration=<name>` selects the phase plan:

| Name         | Available on        | Intent                                                |
| ------------ | ------------------- | ----------------------------------------------------- |
| `community`  | CE, Oracle GraalVM  | The default on CE; PEA, graph inlining, speculation   |
| `economy`    | CE, Oracle GraalVM  | Fastest compilation, least optimisation; not for peak |
| `enterprise` | Oracle GraalVM only | The default there; adds the Oracle-only optimisations |

Asking CE 25.0.2 for `enterprise` produces, in order: `[warning][jit,compilation] JVMCI
compiler disabled after 11 of 11 upcalls had errors (Last error: ... Compiler configuration
'enterprise' not found. Available configurations are: community, economy)`, `COMPILE SKIPPED`
on every later tier-4 candidate, and then an `hs_err_pid` file with exit code 1. There is no
fallback to C2.

## Graal-side diagnostic and tuning options

Names and defaults from `-XX:+JVMCIPrintProperties -Djdk.graal.PrintPropertiesAll=true` on CE
25.0.2 (342 options; the default listing without `PrintPropertiesAll` shows a subset):

```bash
# Prefix. -Dgraal.X still works: on 25.0 it prints a three-line deprecation warning,
# GraalVM 25.1 dropped the warning (compiler CHANGELOG, GR-69280). Write jdk.graal. anyway.
-Djdk.graal.ShowConfiguration=info            # which compiler, which mode
-Djdk.graal.PrintCompilation=true             # one line per Graal compilation
-Djdk.graal.TraceInlining=true                # per-call-site verdicts with relevance/probability
-Djdk.graal.MethodFilter=Hot.sum              # <class>.<method>, dot not ::; scope supported debug output
-Djdk.graal.Dump=:2 -Djdk.graal.DumpPath=dir  # IGV graphs; default dir graal_dumps/, very verbose
-Djdk.graal.CompilationFailureAction=Diagnose # Silent|Print|Diagnose|ExitVM — retries with dumps
-Djdk.graal.PrintIntrinsics=true              # which intrinsics this runtime actually uses
-Djdk.graal.LogFile=graal.log                 # redirect all of the above from stdout
```

These are separate diagnostic choices, not one recommended launch command. `Diagnose` adds
retry compilation and dump work; `ExitVM` requests process termination after the diagnostic
retry. On CE 25.0.2, setting `Dump` explicitly bypasses both the automatic retry and the
`ExitVM` termination path. An empty `-Djdk.graal.Dump=` still counts as explicitly set;
it is not equivalent to omitting the property. In a bounded libgraal check with the same
forced compiler exception, `ExitVM` terminated the process with `Dump` absent, while adding
the empty property let the application finish with exit code 0. Verify the actual exit
outcome before relying on these options to enforce a compiler-failure policy.

Retry options also clear `MethodFilter` by default. A method filter therefore does not bound
all failure diagnostics. Inspect the target implementation, use an owned output directory and
a bounded reproduction, and keep these runs separate from timing evidence. See
[failure triage](troubleshooting-and-timeline.md#compilation-failure-or-incorrect-results).

```bash
# CE 25.0.2 escape-analysis/inlining defaults (change only with a measurement):
-Djdk.graal.PartialEscapeAnalysis=true
-Djdk.graal.MaximumEscapeAnalysisArrayLength=128   # arrays longer than this are never virtualised
-Djdk.graal.EscapeAnalysisIterations=2
-Djdk.graal.TrivialInliningSize=10                 # graph nodes: always inlined below this
-Djdk.graal.MaximumInliningSize=300                # graph nodes: inlining explored up to this
-Djdk.graal.SmallCompiledLowLevelGraphSize=330     # callee's previous low-level graph above this: not inlined
-Djdk.graal.InlineDuringParsing=true               # bytecode parser inlines trivial callees itself
```

The following are **opt-out experiments**, not defaults or a recommended bundle. Change
one supported option to test an attributed regression, repeat correctness and timing checks,
and retain the unchanged configuration as the control. Recheck option availability and the
inliner's interpretation of older budget knobs on the selected release.

```bash
-Djdk.graal.UsePriorityInlining=false              # 25.3+ only: restore the pre-25.3 inliner
-Djdk.graal.VectorizeLoops=false                   # 25.3+ only: disable CE loop vectorisation
-Djdk.graal.OptimizeVectorAPI=false                # 25.0+: disable the Vector API lowering
```

Sizes are graph nodes, not bytecode bytes: a Graal inlining verdict such as
`yes, trivial (relevance=0.019986, probability=0.019588, bonus=1.000000, nodes=9)` is
comparing `nodes=9` against `TrivialInliningSize`, and no C2 limit (`MaxInlineSize=35`,
`FreqInlineSize=325`) maps onto it.

Options that do **not** exist and refuse the tested CE 25.0.2 native launch: `CompilerThreads` (use
`-XX:CICompilerCount` and `-XX:JVMCINativeLibraryThreadFraction`), anything named
`Vectorization`, `OptDuplication` or `TuneInlinerExploration` on CE 25.0.2 (Oracle GraalVM
only per the GraalVM options reference for that older line). GraalVM 25.4.4.1.1 was released
on 2026-09-22; its release notes add `DuplicationPhase` and `PullThroughPhiPhase`, enabled by
default, including the community configuration. The documented disabling options are
`OptDuplication=false` and `OptPullThroughPhi=false`. This does not make those options valid
on CE 25.0.2; consult the selected build's properties rather than copying newer flags back.

## Ideal Graph Visualizer

IGV visualises Graal's graph across the high, mid and low tiers of the phase plan.
Documentation and usage live at `graalvm.org/latest/tools/igv/`; the source is in
`github.com/oracle/graal`. Dumps come from `-Djdk.graal.Dump` above; narrow them with
`MethodFilter` or the output is unmanageable. Tool paths move between releases, so check the
documentation for the GraalVM in use.

## Authoritative sources

- [Graal JIT Compiler Operations Manual](https://docs.oracle.com/en/graalvm/jdk/25/docs/reference-manual/compiler/operations/)
- [Graal JIT Compiler Configuration](https://docs.oracle.com/en/graalvm/jdk/25/docs/reference-manual/java/options/)
- [GraalVM 25 release notes](https://www.graalvm.org/release-notes/JDK_25/) — experimental Vector API lowering and its opt-out.
- [GraalVM 25.3 release notes](https://www.graalvm.org/release-notes/25.3/)
- [GraalVM 25.4 release notes](https://www.graalvm.org/release-notes/25.4/)
- [Graal 25.0.2 failure-action and retry-option handling](https://github.com/oracle/graal/blob/vm-25.0.2/compiler/src/jdk.graal.compiler/src/jdk/graal/compiler/core/CompilationWrapper.java)
- [JMH project and samples](https://github.com/openjdk/jmh)
- [JMH 1.37 fork JVM and argument selection](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/runner/Runner.java)
- [JDK 25 JFR compilation event fields](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/metadata/metadata.xml)
- [JEP 410: retained external JVMCI compiler use](https://openjdk.org/jeps/410)
- [Graal compiler build and runtime prerequisites, vm-25.0.2](https://github.com/oracle/graal/blob/vm-25.0.2/compiler/README.md)
