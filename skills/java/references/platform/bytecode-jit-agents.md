# Separate shipped bytecode, transformations and compilation

## Verify the artifact

Pin the deployed JAR digest, selected class entry, defining loader, binary class name,
method descriptor and failing instruction. Account for agents, generated classes and
multi-release JARs. Use a compatible inspector. For an ordinary JAR set `release` to the
target Java feature version. Quote binary names containing `$`.

```sh
jar --list --file "$jar"
javap --multi-release "$release" -classpath "$jar" -p -v -c "$class"
```

Match the major/minor version, descriptor, invocation opcode, owner and constant-pool
reference against the actual target method. Inspect the selected versioned entry directly
when lookup is ambiguous. Extract nested JARs only from trusted artifacts into an isolated
location. A fresh disassembly of a rebuilt class cannot certify the deployed bytes.
If a transformer intervened, distinguish input bytes from its authorized observed output.

## Test a compilation claim

1. Identify VM, compiler, tiered settings and any `-Xint` or compile directives. Distinguish
   startup, warmup and steady execution. A Native Image binary has a different compiler
   and execution model. Do not apply HotSpot compilation commands to it.
2. Use existing matching compilation evidence. If needed, on a compatible disposable
   HotSpot instance run a bounded reproduction with the relevant workload.

```sh
java -XX:+UnlockDiagnosticVMOptions -XX:+PrintCompilation -XX:+PrintInlining -jar "$jar"
```

3. Match the caller, descriptor, compile ID, tier, bytecode index, callee and time window.
   Distinguish OSR from normal entry and later recompilation or invalidation. Report the
   decision for that compilation only. No matching record leaves inlining unresolved.
   NEVER infer elimination, generated instructions or speedup from an inline decision.
   Route deeper compiler work to the JIT and execution guide `references/execution.md` and performance attribution to the performance guide `references/performance.md`.

## Check the Code Cache

Check command availability with `jcmd "$pid" help`. Compare samples across the slowdown.

```sh
jcmd "$pid" Compiler.codecache
jcmd "$pid" Compiler.queue
```

- Record enabled/stopped compilation, full/stop/restart counters where present, per-heap
  size, used, free and high-water marks. Correlate code-heap-full warnings and compiler
  activity. One exhausted segment can coexist with free space elsewhere.
- Separate compiler disablement, temporary exhaustion and recovery, explicit interpreter
  mode and merely high occupancy. Neither missing warnings nor a single snapshot settles it.
- Check generated methods, agent changes, recompilation and growth before a sizing change.
  ONLY IF capacity is the constraint, test a supported adjustment against native headroom.
  Verify continued compilation, no new full events and correct behavior under the same load.
  Revert on renewed exhaustion, memory pressure or a failed application check.

## Isolate instrumentation

Inventory `-javaagent`, `-agentlib`, `-agentpath`, injected options and later attach events.
Record agent build, trust, order, target classes, class-file support, loader visibility,
retransformation capabilities and overlapping transformers. Launch arguments can miss
dynamically loaded agents. Do not infer that diagnostic attachment permits agent loading.

- Prefer authorized startup instrumentation. Check the target's dynamic-loading policy
  and warnings. NEVER enable global dynamic loading just to silence a warning.
- For `VerifyError` or linkage failure locate the first affected class and transformation.
  Compare equivalent isolated launches with an approved prior agent or restricted
  transformation scope. Keep required coverage intact. Verify startup, retransformation
  and shutdown, including cache acceptance when relevant.
- Attribute overhead only with matched workload, startup phase and instrumentation
  coverage. Check transformed counts, generated classes, Metaspace and Code Cache changes.
  For CPU, allocation and latency apply `references/performance.md`. Roll back a failing agent version
  through its owner and verify both application and telemetry correctness.

Check [javap](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javap.html),
[jcmd](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html),
[HotSpot code heap reporting](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/share/code/codeCache.cpp)
and the [instrumentation contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.instrument/java/lang/instrument/package-summary.html).
