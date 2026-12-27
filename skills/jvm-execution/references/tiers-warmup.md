# Diagnose tier selection and warmup

## Identify the compiler that did the work

Pin the build, VM, CPU quota, GC, effective launch and compiler directives. Use the
deployed process or its records. Probe support first. Run live checks only when authorized.

```bash
jcmd "$pid" VM.flags -all
jcmd "$pid" Compiler.queue
jcmd "$pid" Compiler.codelist
jcmd "$pid" Compiler.codecache
jfr print --events jdk.CompilerStatistics,jdk.Compilation,jdk.CompilationFailure,jdk.CompilerPhase "$recording"
```

1. Check `UseCompiler`, `TieredCompilation`, `TieredStopAtLevel`, `CompilationMode`,
   JVMCI selection, exclusions and `-Xint` / `-Xcomp` where supported. Distinguish a
   deliberate ceiling from a failure to progress. Disabling tiering can still permit C2.
2. On standard tiered HotSpot, levels 1–3 indicate C1 modes. Verify the high-tier
   compiler independently. Level 4 alone cannot distinguish C2 from JVMCI. A blank tier
   column can reflect non-tiered execution. A native wrapper is not an interpreted sample.
3. On supporting builds add `-XX:+UnlockDiagnosticVMOptions` followed by
   `-XX:+CIPrintCompilerName -XX:+PrintCompilation`. Check the actual layout. Prefer matching
   `jdk.Compilation` fields and installed code. For Graal confirm JVMCI plus distribution
   and configuration evidence. A JVMCI-enabled build or a successful `-version` probe
   alone cannot identify the active implementation.
4. In a controlled GraalVM replay, if supported, use
   `java -Djdk.graal.ShowConfiguration=info -Djdk.graal.PrintCompilation=true -jar "$jar" "$@"`.
   Check the loaded compiler, mode and target compilations. Do not transfer C2 refusal
   strings or EA rules to Graal. A compiler comparison must establish which compiler
   compiled each target and keep other settings equivalent. Report residual differences.

## Reconstruct progress over time

Collect timed samples of queues, current compiles, cache and counters across start,
the affected interval and recovery. For statistics compute changes between samples
of the same process divided by elapsed time. Check counter resets, failures and work
still in flight. Elapsed compilation time is not CPU utilization. Attribute CPU
competition using compiler-thread CPU, available budget and serving load.

| Symptom                   | Check before assigning cause                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| No standalone compilation | Inlined callers, incomplete recording, interpreter mode, method eligibility, exclusions and failures          |
| Stops at C1               | Intentional ceiling, trivial method, target execution rate, queue feedback, high-tier failures and cache stop |
| OSR only                  | Separate loop backedges and normal invocation counts. Inspect the entry actually exercised                    |
| Long queue                | Timed queue depth and completions, compiler CPU, throttling, failures and code-cache headroom                 |
| Recurring compilations    | Match predecessor, successor, entry kind and invalidation cause across the demand window                      |
| Slow first request        | Align loading, initialization, dependencies, application caches, GC and compiler work with actual requests    |

NEVER infer an exact promotion time from a threshold or prescribe `CompileThreshold`
as a universal tiered control. Check effective per-tier policy and invocation/backedge
evidence. A single empty queue, elapsed sleep or plateau in successful compilations
cannot certify readiness. Separate low exposure from saturation.

## Test one warmup intervention

Run fresh processes with representative request order, receiver mix, branches and
concurrency. Time start, first correct representative result, first acceptable latency
and sustained throughput in predefined windows. A health endpoint covers only its path.
Record failed requests and timeouts. Include training CPU and extra work before readiness.

If the hot path lacks exposure, compare bounded representative preloading or traffic
ramp against the unchanged baseline. If queues saturate, establish the actual constraint
before changing concurrency. Never trade away peak throughput silently by capping tiers.
Verify which target bodies became usable, when, and whether service criteria improved.
Reject a faster launch that violates steady throughput, latency or memory limits.
