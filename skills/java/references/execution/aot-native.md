# Verify warmup effects of caches, restore and native execution

## Identify what ran

Pin the actual executable, JDK or native toolchain, OS/CPU, artifact digests, flags,
agents, training workload and deployment lifecycle. Use startup logs and successful
representative outputs. A filename, build plugin or JVM vendor alone proves no
execution mode. Separate framework-generated code from VM cache use and native builds.

| Mechanism          | Evidence needed                                                                                     | Unsupported inference                              |
| ------------------ | --------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| CDS / AppCDS       | Intended archive mapped and relevant classes loaded from it                                         | JIT work or application initialization disappeared |
| HotSpot AOT cache  | Supported build, cache accepted, matching class or profile evidence and target compilation timeline | A successful launch proves useful profile replay   |
| Checkpoint restore | Actual restore, checkpoint phase, preserved state, first resumed work and reinitialization          | Restored code remains valid for new traffic        |
| GraalVM JIT        | HotSpot process, JVMCI compiler implementation and target compilations                              | Distribution name proves Graal compiled a method   |
| Native Image       | Native build report, actual binary identity and executed scenario                                   | JVM tests or builder logs verify the deployed path |

## Validate HotSpot cache evidence

Use the release's supported flow. Standard JDK 21 supports CDS/AppCDS. JDK 24 added
AOT loading/linking. JDK 25 adds a training/assembly option and method profiles.
Do not extrapolate one release's cached contents to another. Check actual vendor
support including backports. For class sharing inspect `-Xlog:cds=info,class+load=info`
and distinguish application classes from shared JDK classes.

The commands below are for controlled JDK 25 comparisons with an existing compatible
cache. Bind `cache` to its exact artifact. Preserve launch, dependencies and workload.
Use a fresh VM for each run. A strict cache check can abort startup.

```bash
java -Xlog:aot=info,class+load=info,jit+compilation=debug \
  -jar "$jar" "$@" >"$out/baseline.log" 2>&1
java -XX:AOTMode=on "-XX:AOTCache=$cache" \
  -Xlog:aot=info,class+load=info,jit+compilation=debug \
  -jar "$jar" "$@" >"$out/cache.log" 2>&1
```

- Verify the baseline actually omits the candidate cache. Inspect injected arguments
  and default sharing. Check both exit codes, completion and actual archive paths.
  Confirm mapping and application class coverage. Check for rejection or fallback.
- Distinguish training output (`AOTCacheOutput`) from consumption (`AOTCache`).
  Require training inputs covering the relevant receivers, endpoints and branches.
  A training run that exits after framework initialization cannot establish request coverage.
- For JDK 25, method profiles can seed later JIT compilation. Never present these profiles
  as archived application machine code. Check replay diagnostics and the subsequent
  installed method history. Without site-level evidence limit the claim to cache use
  or measured cohort differences. Separate class sharing from profile effects.
- Test automatic fallback separately if allowed by the serving policy. For an incompatible
  cache, stop the comparison and route artifact compatibility to the runtime and platform guide `references/platform.md`.
  Do not change the production fallback policy to make a measurement easier.

## Compare the execution contract

For restored execution isolate checkpoint, restore, resource reacquisition and first
correct request. Inspect new compilations or invalidations under the serving mix.
For Native Image inspect build optimization level, CPU target and PGO training coverage
when relevant. Run the actual binary with equivalent inputs. Use supported native
profiles, symbols and build reports. **NEVER** prescribe HotSpot compilation flags,
tier diagnostics or code-cache sizing for standalone native code. Route reachability,
initialization and packaging failures to the runtime and platform guide `references/platform.md`.

Measure launch to first useful success, time to sustained service criteria, throughput
and tail latency across comparable fresh processes or restores. Include compilation
CPU and code footprint where applicable, plus training and build costs. Preserve
request order, readiness definition, CPU budget and cold/warm cache conditions.
Compare repeated runs without diagnostic overhead. Reject a faster readiness signal
that shifts cost to first use, violates correctness or degrades required steady state.
Restore the prior compatible binary/cache pair or validated uncached launch.
