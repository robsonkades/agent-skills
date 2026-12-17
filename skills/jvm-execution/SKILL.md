---
name: jvm-execution
description: Explain or diagnose JVM execution, class loading, bytecode, JIT compilation, warmup,
  inlining, escape analysis, deoptimization, code cache, assembly and startup. Use for JDK
  migration, reflection, JNI, FFM, SIMD, GraalVM, Native Image, CDS, CRaC, Leyden and Valhalla.
---

# JVM Execution and Compilation

Identify the deployed runtime, build, CPU, compiler, flags and exact code path. Distinguish startup, warmup, steady state and ahead-of-time execution. Choose the guide for the first phase where behavior changes.

For a slower method after an upgrade, hold the artifact and inputs constant where compatible. Match class, method descriptor, compilation ID and time window before linking a log event to a profile. Verify experimental features and diagnostic options on the actual build.

Read the guide for the current question. Follow its references only as needed. Run resource commands from the installed skill root.

## Runtime and startup

| Decision                                                           | Guide                                                                                   |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Inspect class files, constant pools and invocation instructions    | [Bytecode](references/jvm-bytecode/guide.md)                                            |
| Diagnose linking, initialization and loader identity               | [Class loading](references/jvm-class-loading/guide.md)                                  |
| Separate loading, initialization and warmup in startup experiments | [Startup and snapshots](references/startup-cds-crac-leyden/guide.md)                    |
| Isolate runtime, dependency and configuration changes across JDKs  | [JDK upgrades](references/jdk-upgrade-impact/guide.md)                                  |
| Compare dynamic invocation and access paths                        | [Reflection and method handles](references/java-reflection-and-method-handles/guide.md) |

## Compiler evidence

| Decision                                                       | Guide                                                                           |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Interpret tiered compilation, warmup and on-stack replacement  | [JIT compilation](references/jit-compilation/guide.md)                          |
| Read compilation IDs, tiers, call sites and inlining decisions | [Compilation logs](references/compilation-and-inlining-logs/guide.md)           |
| Test whether inlining exposes scalar replacement opportunities | [Inlining and allocation](references/jit-inlining-and-escape-analysis/guide.md) |
| Check why a specific allocation survives optimization          | [Escape analysis](references/escape-analysis-internals/guide.md)                |
| Investigate invalidated assumptions and recompilation cycles   | [Deoptimization](references/deoptimization/guide.md)                            |
| Check segment occupancy, sweeps and compilation limits         | [Code cache](references/code-cache-segments/guide.md)                           |
| Relate compiler graph transformations to generated code        | [C2 graph](references/c2-sea-of-nodes/guide.md)                                 |
| Map compiled instructions back to a hot method                 | [Assembly](references/reading-jit-assembly/guide.md)                            |

## Native and specialized execution

| Decision                                                          | Guide                                                          |
| ----------------------------------------------------------------- | -------------------------------------------------------------- |
| Compare compiler behavior on equivalent steady workloads          | [Graal JIT](references/graalvm-jit/guide.md)                   |
| Analyze reachability, initialization and native build trade-offs  | [Native Image](references/graalvm-native-image/guide.md)       |
| Review native calls, data layouts and lifetimes                   | [JNI and FFM](references/jni-and-ffm/guide.md)                 |
| Check vectorization, fallback behavior and data layout            | [SIMD and Vector API](references/simd-and-vector-api/guide.md) |
| Separate experimental value-class behavior from deployed features | [Valhalla](references/project-valhalla/guide.md)               |

## Verify the result

State which behavior was observed and which optimization remains a hypothesis. Compare startup, steady throughput, latency and code size as relevant. Repeat without diagnostic overhead before recommending changes.
