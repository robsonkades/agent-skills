# JIT Inlining and Escape Analysis

## Purpose

Decide allocation and inlining questions by measurement instead of by belief. Two
symmetric errors live here — "allocation is expensive, avoid objects" and "the JIT handles
it, allocate freely" — and both are unverified. The defensible position is to measure, and
a command starts the measurement but does not establish attribution or adequacy. This guide is the practitioner's layer: what to do about
a hot call that was not inlined or an allocation that survived. The mechanism is
[Escape analysis](../escape-analysis-internals/guide.md) and [C2 graph](../c2-sea-of-nodes/guide.md); reading the logs end to end is
[Compilation logs](../compilation-and-inlining-logs/guide.md).

Inspect the target compiler/JDK build, toolchain, flags and directives first; tier 4 denotes
C2 here only under the stated HotSpot configuration, not when a different compiler is selected.
JDK 25 observations do not authorize upgrading the project or changing production VM policy.
Reuse supplied profiles, logs and workload goals; ask only for missing facts that could change
the diagnosis or permitted action. If the current behavior meets the relevant budget, keep it.

For a warm-up or tier-progression problem, pass the target build/mode, workload phase and
compilation/queue evidence to [JIT compilation](../jit-compilation/guide.md). If that companion is unavailable, record
the unresolved phase/tier and withhold steady-state attribution or threshold tuning; continue
allocation checks that do not depend on that assumption.

## Workflow

1. **Measure the allocation, do not infer it from source.** Under JMH, `-prof gc` estimates
   normalized bytes per operation for the benchmark fork. A controlled harness can use a
   supported/enabled `com.sun.management.ThreadMXBean`, but must subtract harness work,
   isolate the measured thread and confirm compilation state; it is not automatically the
   same experiment. In production,
   `jdk.ObjectAllocationSample` in JFR estimates allocation pressure by aggregating sample
   `weight` by type/stack, not by counting events; `jvm-memory-gc` (Allocation profiling) owns the attribution.
2. **Reconcile bytes with object layout and compilation.** A repeatable delta close to an
   aligned object size is a useful hypothesis, not identity proof: boxing, lambda objects,
   arrays, harness/class-init work and different compiled paths contribute too. Correlate
   allocation profiles/types with compilation IDs within each run; IDs are not comparable
   identities across JVM forks. Before attributing an inlining/elimination record to code
   that ran, identify the attempt that installed its nmethod: discarded C2 retries and
   uninstalled diagnostic repetitions can share that ID. See the capture checks in
   `references/jit-inlining-and-escape-analysis/verifying-escape-analysis.md`.
3. **Find the boundary before theorising:** non-inlined/unknown calls; returns or stores to
   heap/global/thread-visible state; identity-sensitive uses; merges, arrays and indices C2
   cannot scalarize; or profile-dependent paths excluded from the current graph. Use the
   inlining log and [Escape analysis](../escape-analysis-internals/guide.md); do not infer an escape category from one
   source construct.
4. **For a non-inlined hot call, use the verdict to choose an experiment**, not as proof a fix
   is needed: `hot method too big` suggests testing a cold split; `virtual call` needs the
   actual receiver profile; `inlining too deep` identifies a depth limit. The verdict
   `already compiled into a big method` concerns its compiled-instruction heuristic, not the
   whole nmethod size. Compare keeping the call with a
   semantics-preserving local change or scoped lab directive. A global limit is a last,
   process-wide experiment. See
   `references/jit-inlining-and-escape-analysis/inlining-verdicts-and-fixes.md`.
5. **Isolate factors in a disposable benchmark fork.** Compare EA/allocation/lock-elision
   switches only as diagnostic experiments; they are global and change many compilations.
   Then establish whether retained CPU, allocation rate, GC or tail latency matters to the
   service before accepting a less maintainable source shape.

## Rules

- Inlining commonly exposes object uses to C2's connection graph and downstream
  optimisations. A non-inlined ordinary Java call is usually an escape boundary, but
  intrinsics and compiler-known methods are exceptions. A refused call can cost more than
  dispatch—constant propagation, scalar replacement and dead-code elimination may also stop.
- **Current HotSpot C2 scalar replacement is not stack allocation.** The object is
  decomposed into scalar values and ceases to exist in optimized code. That is not the same as
  moving it to another memory region. Deoptimization may rematerialize virtual objects, so
  preserve debug/deopt semantics when interpreting assembly and profiles.
- C2's connection-graph escape state is generally flow-insensitive for code retained in the
  compiled graph. An unobserved path may initially be removed behind an uncommon trap; if it
  later executes, deoptimization/recompilation can produce a different graph. One execution
  does not guarantee a permanent state. Exercise realistic rare paths and correlate each
  allocation result with compilation/deoptimization history.
- In current C2, `ArgEscape` is not enough for scalar replacement; it may still enable some
  lock elimination. Treat measured nanoseconds and byte counts as benchmark-specific.
- Splitting rare/cold work can improve inlining, but extra boundaries can also block it.
  Refactor around the measured hot graph. `HugeMethodLimit` and `DontCompileHugeMethods` are
  implementation policy: scope the 8,000-byte observation to JDK/build and check known
  version/policy exceptions in [Compilation logs](../compilation-and-inlining-logs/guide.md).
- Pooling small objects often adds escape, retention, synchronization/cache traffic and stale
  state risk. Consider it only with measured allocation/construction/lifecycle benefit and a
  bounded ownership protocol; compare against ordinary allocation plus GC under load.
- Polymorphic sites can cost through dispatch and lost optimisation. C2 records a bounded
  receiver profile and may guard-inline dominant types; exact width/percent thresholds and
  behavior are version-specific. Profile data belongs to a bytecode call site and can be
  affected by all executions reaching that site, especially shared helpers.
- `@ForceInline` and `@DontInline` are unsupported internal annotations. The tested JDK 25
  build honored them only for privileged boot/platform classes; class-path use with exports
  changed nothing. Do not depend on that implementation detail. Application experiments use
  `-XX:CompileCommand=inline|dontinline`, compiler directives and JMH `@CompilerControl`
  as diagnostic tools. A justified compiler-bug mitigation is a separate, owned production
  decision with acceptance evidence, rollback and revalidation; a refusal alone does not
  authorize removing an existing rule.
- A lambda/capture, `Optional` or stream is not intrinsically free or allocating. Its
  allocation depends on linkage, caching, inlining, escape and the exact pipeline. Use the
  reference's reproduction cases to test the actual pipeline, never as API cost guarantees.
- C2 array scalar replacement has stricter implementation limits than object scalar
  replacement, commonly requiring constant small length and analyzable constant offsets.
  `EliminateAllocationArraySizeLimit=64` is a tested JDK 25 policy value, not a Java rule.
- Some same-shape allocation merges became scalar-replaceable with
  `ReduceAllocationMerges` work delivered from JDK 22. Eligibility depends on classes,
  control flow and uses; do not carry either “merges always escape” or “merges are free”
  across JDKs without evidence.
- Reflection/method-handle transparency depends on constant targets, modern reflection
  implementation, linkage and inlining. `Method.invoke` is not universally opaque after
  JEP 416, and a `MethodHandle` is not automatically transparent. Measure the concrete chain.
- Partial escape analysis in Graal exists precisely for the flow limitation — it decides
  per path rather than per method. Graal left the JDK with JEP 410 (JDK 17); using it is
  [Graal JIT](../graalvm-jit/guide.md).

## Decision framework

| Observation                                            | Prefer                                                              | Avoid until proven                             |
| ------------------------------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------- |
| allocation survives but is not hot/retained            | keep readable code                                                  | pooling or API distortion                      |
| non-inlined hot boundary blocks several optimisations  | extract cold work or specialize a local hot path                    | global inlining limits                         |
| rare escape invalidates common-path scalar replacement | construct on the rare path or pass scalars, if semantics stay clear | benchmark that never exercises the path        |
| polymorphic shared site loses inlining                 | isolate stable call sites or redesign only with profile evidence    | type checks added solely to game C2            |
| JDK upgrade changes allocation/code shape              | compare compile logs, bytes/op, CPU and tails                       | pinning an obsolete compiler heuristic forever |

The production acceptance test is not “0 B/op”. Require the same behavior, maintainable code,
an improved relevant SLO/resource metric under representative load, and acceptable
code-cache/compile-time and supported-runtime risks. Preserve constructor effects, exception
order, identity and caller contracts when moving work across paths. Report the variants actually
tested and remaining limits rather than implying an unexecuted matrix passed.

Deliver the target build/compiler, allocation site or caller/BCI and compilation identity,
observations versus mechanism hypothesis, and the smallest useful next check or justified
no-change result. An inlining change is not a measured service improvement.

## Troubleshooting

```text
Allocation or latency regression
  ↓ correlate deploy/JDK, allocation type+stack, compile id and deoptimizations
Expected call did not inline
  ↓ read the C2 verdict at the exact call site; inspect profile/size/node budget
Call inlined but allocation remains
  ↓ inspect stores/returns/identity/array/merge and escape-analysis limits
Allocation disappears in JMH only
  ↓ exercise production receiver mix, rare paths, exceptions and framework boundaries
Bytes improve but service does not
  ↓ measure CPU, GC, tails, code cache and bottleneck migration; revert complexity if no value
```

## References

- [Verifying escape analysis](verifying-escape-analysis.md) — the flags to
  confirm, the JMH, `ThreadMXBean` and JFR measurements, the hypothesis cases for
  common patterns, and the factor-isolation runs. Read before changing any
  allocation-related code.
- [From an inlining verdict to a code change](inlining-verdicts-and-fixes.md) —
  the limits with their JDK 25 defaults and what each measures, the verdict-to-fix table,
  polymorphism outcomes, why internal inlining annotations are not an application contract,
  huge-method exclusion, the cost of raising a limit, and production behavior. Read when
  a hot call was refused and the next step is unclear.
