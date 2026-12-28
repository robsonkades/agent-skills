# Prove a hot path before changing code

## Bound the opportunity

1. Identify the user operation, cohort, JDK, process age and trace window. Locate
   the caller and source revision that produced the recorded code. Separate setup,
   steady-state, compiler, GC and work on behalf of other requests.
2. Match the signal to the claim. Use CPU seconds per completion for compute,
   weighted bytes/op for allocation and critical-path durations for wait. Inspect
   self and inclusive stack cost. Follow a wide library frame to the owning caller.
3. Quantify the addressable share. For fixed work only, if a disjoint path accounts
   for fraction `p` of total CPU, reducing its CPU by fraction `r` can save `p × r`
   of that CPU with other work unchanged. Check this against the minimum useful
   effect. Never apply a CPU fraction to request p99 or extrapolate through queues.
4. If the maximum plausible saving cannot justify the risk, keep the code. If
   samples cannot separate the site or the relevant cohort, narrow the capture.

## Test the mechanism

Select one row supported by the profile. Each candidate is conditional on the
evidence and a semantic equivalence test. Source syntax alone authorizes no edits.

| Suspect                        | Evidence required                                                                                           | Minimal experiment and guardrail                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Autoboxing                     | Wrapper creation at this caller survives compilation and contributes material bytes/op or CPU               | Compare a primitive boundary on the measured path. Preserve nullability, identity and overflow semantics.           |
| Collection or buffer growth    | Rehash, resize or copying stacks plus actual cardinality and lifecycle distribution                         | Size from observed common demand. Measure copy cost and retained slack under skew. Avoid worst-case preallocation.  |
| Streams or lambdas             | Attributable pipeline CPU, materialized captures, intermediate objects or boxing under representative input | Isolate the costly stage. Preserve ordering, short-circuiting, exception timing and parallel semantics.             |
| String or serialization copies | Repeated copying or encoding on a measured path and payload size distribution                               | Eliminate one redundant transformation. Verify bytes, encoding, ownership and peak memory.                          |
| Pool or cache proposal         | Material allocation cost, explicit ownership and bounded lifetime                                           | Compare ordinary allocation with reuse under contention. Account for clearing, retained capacity and failure paths. |
| Megamorphic call site          | Many observed receiver types at the same bytecode index, missed inlining and material dispatch cost         | Reproduce the observed receiver mix at one site. Test a narrow specialization only with a correct fallback.         |
| False sharing                  | Scaling loss with independent writers and cache-line transfer evidence tied to adjacent fields              | Compare controlled layout variants under matched affinity. Check footprint, correctness and topology.               |

NEVER equate a source-level `new`, boxing expression or lambda with a materialized
heap allocation. Confirm bytes and escape context. NEVER infer false sharing from
low throughput, CPU utilization or cache misses alone. Rule out synchronization,
NUMA placement, GC and quotas. For lock or layout changes pass the measured
ownership and concurrency contract to the concurrency guide `references/concurrency.md` or the runtime and platform guide `references/platform.md`.

## Investigate JIT regressions

Compare the same phase of baseline and affected JVMs. Record compiler, tier,
warmup trajectory, workload mix, agents, JVM flags and CPU limits. Check restart,
class loading, cold caches and instrumentation changes before blaming compiled code.

```bash
jfr summary "$file"
jfr print --events jdk.Compilation,jdk.Deoptimization,jdk.CodeCacheFull,jdk.CodeCacheStatistics "$file"
jcmd "$pid" help Compiler.codecache
jcmd "$pid" Compiler.codecache
```

Check event availability, thresholds and recording start. Separate these cases.

- **Warmup** — correlate compilation queue, tier changes, CPU consumption and
  outcome versus uptime. If cold starts are the symptom, retain the cold window.
- **Deoptimization** — group by method, bytecode index, reason, action, compilation
  ID and time. Look for recurrence, recompilation and lost throughput against a
  healthy control. One uncommon trap is insufficient.
- **Inlining** — demonstrate a relevant missed optimization at the actual caller.
  Compare receiver distribution, hotness, code size and generated shape. A list
  of implementations in source provides no runtime type profile.
- **Code cache** — reconcile segment occupancy, full events and compilation
  failures or disabled compilation. A high aggregate occupancy alone cannot
  justify increasing the cache.
- **Profiler effects** — newly instrumented methods can trigger recompilation.
  Repeat the outcome measurement without the diagnostic perturbation.

Only in a controlled reproduction, when supported on the exact build, use a
bounded compilation log for the affected phase. Limit runtime and file growth.

```bash
java -XX:+UnlockDiagnosticVMOptions -XX:+PrintCompilation -XX:+PrintInlining -jar app.jar >jit.log 2>&1
```

Match compilation IDs and caller context to the relevant method. Missing inlining
alone does not prove material cost. For assembly, compiler internals, GraalVM Native
Image or AOT startup work, hand the smallest reproduction to the JIT and execution guide `references/execution.md`.
Never prescribe disabling compilation, forcing inline decisions or pinning a tier
as a general fix.

## Decide

Propose one minimal source diff with the predicted change in the implicated
stack, allocation site or compilation behavior. Preserve the original result
contract and cover boundary inputs. Where a local benchmark helps, keep the real
call shape and data distribution. Re-profile the matched service workload.
If the hotspot shrinks while user outcomes regress, reject the service change.
