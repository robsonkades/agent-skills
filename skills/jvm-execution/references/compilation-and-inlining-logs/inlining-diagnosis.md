# Diagnosing an inlining refusal

## Capturing the decisions

```bash
# Session flags: PrintInlining is diagnostic, so the unlock must come first
java -XX:+PrintCompilation \
     -XX:+UnlockDiagnosticVMOptions -XX:+PrintInlining \
     -jar app.jar > jit-session.txt 2>&1
# Search the retained capture; a fixed grep -A window may truncate or mix compilation trees.
grep -n 'YourClass::yourMethod' jit-session.txt

# Same trees, no unlock, with the compilation header they hang from
java -Xlog:jit+compilation,jit+inlining=debug -jar app.jar

# One caller's headers and trees (all overloads unless a descriptor is supplied)
java -XX:+UnlockDiagnosticVMOptions -XX:CompileCommand=quiet \
     -XX:CompileCommand=PrintCompilation,com.myapp.Service::process \
     -XX:CompileCommand=PrintInlining,com.myapp.Service::process \
     -jar app.jar > jit-caller.txt 2>&1
```

Scoped `PrintInlining` alone does not print the caller's compilation header on this build.
Keep the matching `PrintCompilation` option so C1 and C2 trees retain their compile IDs and
tiers. These options select output, not the application's compilation set; do not add
`compileonly` merely to reduce logging noise.

Real output for one caller, Temurin 25.0.3 — first the tier-3 tree, then the tier-4 tree:

```
26   17       3       Lab::hot (44 bytes)
                              @ 1   Lab::small (4 bytes)   inline
                              @ 7   Lab::medium (86 bytes)   failed to inline: callee is too large
                              @ 14   Lab::big (1015 bytes)   failed to inline: callee is too large
              s               @ 21   Lab::sync (4 bytes)   inline
               !              @ 30   Lab::handler (8 bytes)   inline
                              @ 37   Lab::sumAreas (40 bytes)   failed to inline: callee is too large
31   36       4       Lab::hot (44 bytes)
                              @ 1   Lab::small (4 bytes)   inline (hot)
                              @ 7   Lab::medium (86 bytes)   inline (hot)
                              @ 14   Lab::big (1015 bytes)   failed to inline: hot method too big
              s               @ 21   Lab::sync (4 bytes)   inline (hot)
               !              @ 30   Lab::handler (8 bytes)   inline (hot)
                              @ 37   Lab::sumAreas (40 bytes)   inline (hot)
                                @ 25   Lab$Sq::area (10 bytes)   inline (hot)
                                @ 25   Lab$Rect::area (10 bytes)   inline (hot)
                                 \-> TypeProfile (6752/13504 counts) = Lab$Rect
                                 \-> TypeProfile (6752/13504 counts) = Lab$Sq
```

`medium` (86 bytes) is refused by C1 and inlined by C2 at the same hot site. Reading the
tier-3 tree as C2's verdict is the most common misdiagnosis this output invites: **find the
compilation line the tree hangs from and read its tier first**. A bimorphic site prints one
`@ bci` line per receiver type and the `TypeProfile` counts that justified it; indentation is
nesting depth. `-Xlog:jit+inlining=debug` emits inlining records with the selected unified-log
decorations and sink; default tags can be padded, such as `[jit,inlining   ]`. Include
`jit+compilation` for compilation headers, but do not assign concurrent, interleaved records
to a caller by adjacency alone. Preserve the complete capture; when identity is ambiguous,
use a bounded caller-scoped capture or the explicit task identities in JFR/LogCompilation.

An `inline (hot)` decision describes that attempt's graph construction, which may still end
in a bailout before installation. Confirm the enclosing task's outcome and identify its
installing attempt before attributing the decision to code that ran. A failed attempt remains
diagnostic evidence. Use the outcome checks in [the compilation format reference](printcompilation-format.md)
and the [C2 retry/repetition checks below](#c2-retries-and-diagnostic-repetitions).

## The verdict strings

C2's strings come from `bytecodeInfo.cpp`, C1's from `c1_GraphBuilder.cpp`; the examined
25.0.3 build prefixes refusals with `failed to inline:`. Treat message text as an
implementation detail and confirm it on the exact runtime before automating. The
limit-to-flag mapping in depth is [C2 graph](../c2-sea-of-nodes/guide.md)'s; this is the reading list.

| Printed                                                   | Compiler | Meaning                                                                                    |
| --------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------ |
| `inline`                                                  | C1       | Inlined under the applicable C1 policy                                                     |
| `inline (hot)`                                            | C2       | Inlined; generic success text, not proof the larger size allowance was needed              |
| `intrinsic`                                               | both     | Replaced by an intrinsic, no bytecode inlined                                              |
| `failed to inline: callee is too large`                   | C1       | Over the applicable C1 size allowance. **Says nothing about C2**                           |
| `failed to inline: too big`                               | C2       | Over the base size allowance (`MaxInlineSize`, default 35)                                 |
| `failed to inline: hot method too big`                    | C2       | Over the selected larger allowance (`FreqInlineSize`, default 325)                         |
| `failed to inline: already compiled into a big method`    | C2       | Callee's adjusted compiled instruction size exceeds `InlineSmallCode` (2500 on this build) |
| `failed to inline: already compiled into a medium method` | C2       | Cold-policy branch: adjusted compiled instruction size exceeds `InlineSmallCode / 4`       |
| `failed to inline: inlining too deep`                     | C2       | `MaxInlineLevel` (15 since JDK 14, JDK-8234863) reached                                    |
| `failed to inline: recursive inlining is too deep`        | C2       | `MaxRecursiveInlineLevel` (1)                                                              |
| `failed to inline: virtual call`                          | C2       | No profitable/safe speculative target was selected at this virtual site                    |
| `failed to inline: no static binding`                     | both     | Interface/virtual target was not statically bindable at this compilation                   |
| `failed to inline: not inlineable` after `(not loaded)`   | both     | Callee class not loaded or resolved at compile time; usual for cold paths                  |
| `failed to inline: native method`                         | both     | JNI target                                                                                 |
| `failed to inline: disallowed by CompileCommand`          | both     | `dontinline` or `exclude`, from a `CompileCommand` **or a directive**                      |
| `force inline by CompileCommand`                          | both     | `inline` from a `CompileCommand` or a directive `inline` list                              |
| `failed to inline: callee uses too much stack`            | C1       | Non-recursive callee exceeds the `C1InlineStackLimit` heuristic                            |

The strings are exact on 25.0.3 and safe to grep for **on that build**; confirm them on the
runtime you are reading with a two-minute run of a lab before a script depends on one.

## The three size bands

| Callee bytecode size on this JDK 25 build | C2 size/hotness allowance                    | Governing flag              |
| ----------------------------------------- | -------------------------------------------- | --------------------------- |
| ≤ 35 bytes                                | Does not require the hot-site size allowance | `-XX:MaxInlineSize`         |
| 36-325 bytes                              | Requires the larger size allowance           | `-XX:FreqInlineSize`        |
| > 325 bytes                               | Never on the normal path, hot or not         | ceiling of `FreqInlineSize` |

These are default size gates, not promises. Below 35 bytecodes no hot-site allowance is needed;
in the middle band the larger allowance matters; above 325 the normal size policy rejects the callee.
On this build C2 can select that allowance for a frequent site, unboxing, or an eligible constructor
under escape analysis. Neither `inline (hot)` nor `hot method too big` alone proves site frequency.
Independent legality, profitability, profile, depth, recursion, code-size, intrinsic, and directive checks
still decide. C1 uses its own limits, so a tier-3 refusal does not predict C2. Read actual flag
values from the target runtime rather than carrying these numbers across vendors/releases.

Other gates to inspect independently of the size band (not a complete compiler execution order):

- **Call-site type profile.** Monomorphic and some limited-polymorphic sites may be inlined;
  profile width, receiver distribution, compiler state, and speculation policy determine whether
  multiple targets remain profitable. “Three receiver classes means megamorphic” is a useful lab
  observation, not a universal Java rule.
- **Nesting depth**, `MaxInlineLevel` — 15 on JDK 14 and later (JDK-8234863), 9 before.
- **Existing code size**, `InlineSmallCode` — uses `ciMethod::inline_instructions_size()`:
  on this build, the eligible nmethod's instruction end minus its verified entry and skipped
  instructions. `already compiled into a big method` compares that metric with the full limit.
  When the frequency/unboxing/eligible-constructor branch does not select the larger allowance,
  `already compiled into a medium method` uses `InlineSmallCode / 4` before the bytecode-size
  test (625 with this build's default 2500). This derived threshold is not a separate flag.
  Even a tiny bytecode callee can fail it; raising `MaxInlineSize` alone does not remove this
  refusal. Inspect the call-site frequency and existing compiled code, not just bytecode size.
  The total nmethod or `Compiler.codelist` address span is not this metric.

## Refusal categories

| Category                            | Printed                                 | What to do                                                                                 |
| ----------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------ |
| Above `FreqInlineSize`              | `hot method too big`                    | If the cost matters, consider extracting rare work while preserving semantics              |
| Above `MaxInlineSize`               | `too big`                               | Inspect frequency and compilation maturity; a cold, immaterial call may need no change     |
| Unloaded/unresolved at this attempt | `not inlineable` after `(not loaded)`   | Correlate later class loading, invocation and compilation; not proof it never executes     |
| No selected inline target           | `virtual call`                          | Inspect receiver profile and unresolved targets; change dispatch only with causal evidence |
| Depth exceeded                      | `inlining too deep`                     | Rarely worth changing; usually a symptom of something else                                 |
| Callee already large                | `already compiled into a big method`    | Shrink the callee, or accept; raising `InlineSmallCode` is global                          |
| Compiled callee at a cold site      | `already compiled into a medium method` | Inspect frequency and the quarter-limit gate; raising bytecode limits does not address it  |
| Excluded                            | `disallowed by CompileCommand`          | Find the `CompileCommand` or directive; `Compiler.directives_print`                        |
| Refused by C1 only                  | `callee is too large` on a C1 tree      | Inspect C2 only if it is the relevant enabled compiler; otherwise investigate C1 policy    |

## Two decision flows

**Did the method reach the level it should?**

The trees below assume normal C1/C2 tiering and a C2-specific question. For C1-only or
non-tiered operation, use the actual enabled compiler and format; a missing tier 4 is not a defect.

```
Suspect method
├── 1. Successful tier-4 outcome/installation confirmed for this method?
│      no → step 2; yes → step 4; header alone → resolve the attempt's outcome first
├── 2. Which shape of "no"?
│      tier 3 only        → inspect thresholds/counters, queues, directives, failures and code-cache state
│      tier 2             → inspect C2 queue and load-feedback scaling; do not assume threshold alone
│      tier 1 after COMPILE SKIPPED → C2 bailed out; jdk.CompilationFailure has the message
│      recurring "made not entrant: uncommon trap" → correlate successor compilations and workload changes
├── 3. Never appears at any level?
│      > 8000 bytecodes              → check DontCompileHugeMethods plus version/mode (JDK-8366118)
│      "excluded by CompileCommand"  → someone excluded it; directives_print, CompileCommand flags
│      Compiler.queue backed up      → inspect arrival/service rates, thread activity and CPU limits
│      jdk.CodeCacheFull in JFR      → correlate current compiler state; historical event is not live status
└── 4. At tier 4 but the hot path is still slow?
       Profile the hot path; inspect inlining when call overhead or lost optimization is implicated.
```

**Why was this specific call not inlined?**

```
Tier-4 tree shows a refusal at the relevant call
├── 1. Read the string — it names the limit
│      too big / hot method too big  → size band; measure the callee (javap -c, or the printed number)
│      virtual call                  → no selected inline target; inspect receiver profile before naming megamorphism
│      inlining too deep             → depth; look at the chain above it
│      already compiled into a big method → adjusted compiled instruction size > InlineSmallCode
│      already compiled into a medium method → cold branch; same metric > InlineSmallCode / 4
│      disallowed by CompileCommand  → a flag or directive, not the compiler
├── 2. Is it really the tier-4 tree?
│      "callee is too large" → that is C1; find the tier-4 compilation of the same caller
└── 3. If the refusal has material measured cost, compare a common-path refactor
       or scoped diagnostic directive; confirm the decision and workload result.
       Keep adequate code when no change is warranted.
```

## Changing limits, in order of preference

| Option                                                               | Effect                                                               | When                                                      |
| -------------------------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------- |
| Keep existing code and compiler policy                               | Avoids unnecessary compiler/design changes                           | Refusal has no material cost for the required workload    |
| Refactor the hot/cold boundary, preserving semantics                 | Can reduce size and expose optimization; may harm locality or design | When profile and benchmark identify a real causal limit   |
| `@CompilerControl(Mode.INLINE)` in JMH, or a directive `inline` list | Changes matching method/caller policy, not necessarily one call site | Isolating a hypothesis in a benchmark; rare in production |
| `-XX:CompileCommand=inline,C::m`                                     | Same, process-wide for that callee                                   | Confirming a hypothesis, one run                          |
| Raise `-XX:FreqInlineSize` globally                                  | Affects many call sites and code-cache/compiler cost                 | Controlled experiment; rarely a fleet default             |
| Raise `-XX:MaxInlineSize` globally                                   | Affects cold and hot candidates and code shape                       | Controlled experiment only                                |

A global limit raised to fix one method is a non-local change: larger inlined bodies bloat
generated code, hurt instruction-cache locality, and can reduce aggregate throughput even
though the target method got "fixed". Measure the whole process, not the method. A forced
inline still loses to `virtual call` and to `(not loaded)`: the command wins arguments about
size, not about types.

## The JFR view of inlining

`jdk.CompilerInlining` describes an inlining attempt. A receiver branch, retry or repeated
nested context may yield several events for the same caller/bci/compileId; do not count these
as application invocations or assume one final decision per site:

```
jdk.CompilerInlining {
  compileId = 1732
  caller = Lab.hot(int, Lab$Shape[])
  callee = { type = "Lab"  name = "big"  descriptor = "(I)I" }
  succeeded = false
  message = "callee is too large"
  bci = 14
  eventThread = "C1 CompilerThread0"
}
```

It is **disabled in both `default.jfc` and `profile.jfc`**, and `jdk.Compilation` — which
gives the tier (`compileLevel`) the event belongs to — is filtered by a threshold of 1000 ms
(`default`) or 100 ms (`profile`) that filters many ordinary compilations. The earlier lab
enabled inlining explicitly and captured 492 inlining events with zero compilation events;
that was not the unmodified profile configuration. Enable both explicitly:

```bash
-XX:StartFlightRecording:filename=jit.jfr,settings=profile,jdk.CompilerInlining#enabled=true,jdk.Compilation#threshold=0ms
jcmd <pid> JFR.start filename=jit.jfr jdk.CompilerInlining#enabled=true jdk.Compilation#threshold=0ms

jfr print --events jdk.CompilerInlining jit.jfr | grep -B6 -A3 'name = "process"'
jfr view longest-compilations jit.jfr
```

Join `compileId` to `jdk.Compilation` and inspect `compiler`, `compileLevel`, `isOsr` and
`succeded` (the actual field spelling on this build). This is a task-level outcome: false
reports an unsuccessful task; a missing event leaves the outcome unknown. True does not
identify which C2 retry or diagnostic repetition emitted each inlining event. These events
have no separate attempt ID; retain uncertainty when the available capture cannot separate
them using the [attempt-correlation checks](#c2-retries-and-diagnostic-repetitions).
Compiler thread names are supporting evidence, not a portable compiler classifier.
Measure event counts and bytes over the same
capture interval; lifetime `jstat` totals and a fixed events-per-compilation ratio cannot size it.

## LogCompilation and JITWatch

```bash
java -XX:+UnlockDiagnosticVMOptions -XX:+LogCompilation \
     -XX:LogFile=/tmp/jit.log -Xlog:class+load=info -jar app.jar
```

Without `-XX:LogFile` the file is `hotspot_pid<pid>.log` in the working directory. The file is
XML (`<hotspot_log version='160 1'>`): `<task_queued>`, `<task>` with `count`, `iicount`,
`level` and `decompiles`, `<nmethod>` with sizes and addresses, `<inline_success reason='inline
(hot)'>` and `<inline_fail reason='hot method too big'>` — the same strings as the text form,
with `&apos;` escaping — `<uncommon_trap>`, `<make_not_entrant … reason='not used'>`,
`<dependency>`, `<failure>` on a bailout, and one `<thread_logfile>` section per compiler
thread. In the small lab it produced materially more output than `PrintCompilation`; size it on
the real workload because call-tree shape and compiler activity dominate volume.

Product C2 logs can also contain `<eliminate_allocation>` with a type and nested `<jvms>`
method/BCI context. Correlate the enclosing task with its installed `<nmethod>` and resolve
identities and attempts within that task. A positive entry supports elimination in the
recorded attempt, which may have been discarded or run without installation;
absence does not prove escape, and neither proves an allocation rate or behavior in every
execution. Broader elimination diagnosis belongs to [C2 graph](../c2-sea-of-nodes/guide.md).

**JITWatch** ([AdoptOpenJDK/jitwatch](https://github.com/AdoptOpenJDK/jitwatch), `mvn clean package && java -jar
ui/target/jitwatch-ui-shaded.jar`) rebuilds the compilation timeline, the inlining tree with
reasons, and bytecode next to assembly when `-XX:+PrintAssembly` and `hsdis` were present. Its
instructions ask for `-Xlog:class+load=info` to build the class model; the older
`-XX:+TraceClassLoading` they mention for Java 8 is `Unrecognized VM option` on 25.0.3 and the
JVM does not start. The JDK's own parser for the same file lives in `src/utils/LogCompilation`
in the OpenJDK tree.

`-XX:CompileCommand=log,C::m` on its own writes no file at all (executed, 25.0.3); it only
narrows what a run that already has `-XX:+LogCompilation` records. Scope volume by duration
— a warm-up window, a `jcmd`-driven recording — rather than by that command.

### C2 retries and diagnostic repetitions

On the pinned HotSpot 25.0.3 build, C2 can discard a graph and retry with an optimization
disabled while keeping the task, compile ID and log. Read task-local records in order: a
`failure` with `phase='compile'` followed by another top-level parse of the root method can
mark a new attempt. An inlined callee's nested parse is not that boundary. A later
`task_done success='1'` and matching `nmethod` do not validate transformations from an earlier
discarded attempt. Conversely, an internal failure does not prove the whole task failed.
Check the recorded fallback; global `DoEscapeAnalysis=true` cannot establish that a retry
still used escape analysis.

Multiple root parses alone do not establish a retry. Check effective diagnostic options,
including `RepeatCompilation` globally or in the matching directive/command. The broker
first invokes the compiler with installation enabled, then runs the requested extra passes
without installation. Thus the last parse is not necessarily the installing pass. Correlate
failure boundaries, configured repetitions and the matching `nmethod`; if the capture cannot
resolve attribution, inspect installed code or obtain a complete bounded capture.

Text and event/XML coverage also differ: C2 emits the buffered `PrintInlining` tree only for
the last attempt of each compiler invocation on this build. Diagnostic repetitions invoke
the compiler again and can therefore print extra trees. Do not demand one printed tree per
XML parse or JFR inlining-event group. A controlled product-build run with
`RepeatCompilation=2` produced three root parses and elimination records under one task ID,
zero failure records and one installed nmethod; this checked logging behavior, not performance.

### Reproduce the record relationships

Use this isolated teaching lab when checking a parser or distinguishing repetitions from
installations. Save the following as `InliningAttemptLab.java` in a fresh scratch directory;
the commands create class files and `repeat*.txt`/`repeat*.xml` there. They require a JDK 25
HotSpot server build with C2 and `RepeatCompilation`; tested on Temurin 25.0.3+9. These
artificial thresholds, blocking compilation and `compileonly` restrictions belong only to
the lab JVM. They are not application tuning or a performance benchmark.

```java
public class InliningAttemptLab {
    static final class Box {
        final int value;
        Box(int value) { this.value = value; }
    }

    static int callee(int value) { return value + 7; }

    static int hot(int value) {
        Box box = new Box(value);
        return callee(box.value);
    }

    public static void main(String[] args) {
        long total = 0;
        for (int i = 0; i < 200_000; i++) total += hot(i);
        System.out.println(total);
    }
}
```

Each command below is one line and works in Bash or PowerShell; run from that scratch
directory. Stop if compilation fails or the VM rejects an option. Recheck the target
build instead of upgrading an application's toolchain to run the lab.

```text
javac --release 25 InliningAttemptLab.java
java -XX:+UnlockDiagnosticVMOptions -XX:-TieredCompilation -Xbatch -XX:CompileThreshold=100 '-XX:CompileCommand=compileonly,InliningAttemptLab::hot' '-XX:CompileCommand=RepeatCompilation,InliningAttemptLab::hot,0' -XX:+LogCompilation -XX:LogFile=repeat0.xml -XX:+PrintCompilation -XX:+PrintInlining InliningAttemptLab > repeat0.txt 2>&1
java -XX:+UnlockDiagnosticVMOptions -XX:-TieredCompilation -Xbatch -XX:CompileThreshold=100 '-XX:CompileCommand=compileonly,InliningAttemptLab::hot' '-XX:CompileCommand=RepeatCompilation,InliningAttemptLab::hot,2' -XX:+LogCompilation -XX:LogFile=repeat2.xml -XX:+PrintCompilation -XX:+PrintInlining InliningAttemptLab > repeat2.txt 2>&1
```

Wait for normal exit before parsing the complete XML. Both text captures should include
the checksum `20001300000`. Within each file, select the task for
`InliningAttemptLab hot (I)I`, resolve its root method ID, and correlate the task's
`compile_id` with the matching `nmethod`. IDs are local to that JVM run; the literal ID
need not match another run. Count direct root parses, not nested callee parses:

| Observation for the selected task on 25.0.3+9 | `RepeatCompilation=0` | `RepeatCompilation=2` |
| --------------------------------------------- | --------------------- | --------------------- |
| Root parses / `eliminate_allocation` records  | 1 / 1                 | 3 / 3                 |
| `failure` records                             | 0                     | 0                     |
| Matching installed C2 `nmethod` records       | 1                     | 1                     |
| `task_done` success                           | 1                     | 1                     |
| Printed `callee` inlining decisions           | 1                     | 3                     |

The changed repetition count adds compiler passes, not installed nmethods or failures.
If the counts differ, inspect effective options and the complete task before assigning a
cause; do not force a runtime's evidence to fit this example. In a separate capture with a
compile-phase failure and retry, moving an elimination record from the discarded attempt
to the installing attempt changes what it supports. Missing elimination in the installing
attempt still does not prove the allocation survives.

## Continuous production instead of session flags

```bash
jcmd <pid> JFR.start duration=60s filename=jit.jfr settings=profile jdk.Compilation#threshold=0ms

jfr print --events jdk.Compilation jit.jfr
jfr print --events jdk.CompilationFailure jit.jfr
jfr print --events jdk.CompilerStatistics jit.jfr
jfr print --events jdk.Deoptimization jit.jfr
jfr print --events jdk.CodeCacheFull jit.jfr
jfr view compiler-statistics jit.jfr

# Confirm an event name on your own runtime before scripting against it
jfr metadata | grep -E '@Name\("jdk\.(Compil|CodeCache|Deopt)'
```

Which events exist, their default thresholds, and what each of these flags costs to leave on
are tabulated in `directives-and-production-logging.md`.

## Primary references

- [JDK 25.0.3+9 C2 inlining policy (`bytecodeInfo.cpp`)](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/bytecodeInfo.cpp)
- [JDK 25.0.3+9 C1 graph builder](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/c1/c1_GraphBuilder.cpp)
- [Compiled instruction-size metric](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/ci/ciMethod.cpp)
- [Product C2 allocation-elimination logging](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/macro.cpp)
- [C2 retry options and buffered inlining output](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/c2compiler.cpp)
- [Shared C2 task identity and compile-phase failure records](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/compile.cpp)
- [Task-level JFR outcomes and uninstalled diagnostic repetitions](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/compiler/compileBroker.cpp)
- [JDK Flight Recorder command](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jfr.html)
