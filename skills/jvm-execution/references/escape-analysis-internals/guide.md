# Escape Analysis Internals

## Purpose

Explain why a specific object was not eliminated, using the mechanism rather than folklore.
The failure this guide prevents is chasing the wrong target: tuning bytecode escape-analysis
limits toward ArgEscape in the hope of removing an allocation. In current C2, ArgEscape is not
eligible for scalar replacement; it can make monitor elimination possible, but even that remains
subject to the surrounding lock shape and compiler policy.

Escape classification is the fixed point of edge propagation over a connection graph, and
macro expansion then removes an `AllocateNode` or lowers the surviving allocation. Dead-code and
macro cleanup can also discard an allocation whose result has no surviving use, independently of
EA. That is one reason a zero-allocation microbenchmark needs an EA-disabled control and emitted-
code/compiler-log evidence.

Use [Inlining and allocation](../jit-inlining-and-escape-analysis/guide.md) for introductory design and measurement trade-offs,
and [C2 graph](../c2-sea-of-nodes/guide.md) for other C2 phases. These are optional companions; this procedure and
its local references support the EA investigation. If a named companion is unavailable,
retain the evidence and state the unresolved adjacent question without claiming a handoff ran.

## Workflow

1. **Confirm the baseline is not the explanation.** Record vendor, full JDK build, compiler,
   tiering and effective flags; this material targets HotSpot C2, chiefly JDK 25. Reuse
   established compiler evidence. For a confirmed Graal target, stop these C2 steps and hand off
   detailed partial-EA diagnosis to [Graal JIT](../graalvm-jit/guide.md), carrying the known build/settings, allocation
   site, available evidence and remaining gaps. For C2, check
   `DoEscapeAnalysis`, `EliminateAllocations` and `EliminateLocks` with unlocked
   `-XX:+PrintFlagsFinal`; inspect `ReduceAllocationMerges` only where available (JDK 22+).
   Inspect the build's compiler release/target separately from the running VM; bytecode shape
   can differ even with the same `javac` version. Preserve the project's target rather than
   upgrading it. Check diagnostics against the exact VM.
2. **Establish that allocation is really happening, then that EA is the mechanism.**
   Validate the counter/event, measured threads, execution window and operation denominator.
   Partial bytes/op can reflect execution frequency, mixed tiers or other allocations; full
   object size is not a prerequisite for investigation. Reject unavailable counter values
   before subtraction. At a valid zero, rerun
   with `-XX:-DoEscapeAnalysis`: still zero means EA dependence was not demonstrated. Inspect
   dead-code removal, caching, untaken paths and measurement scope before attributing a mechanism.
3. **Ask the compiler before theorising.** On the target HotSpot product build,
   `-XX:+UnlockDiagnosticVMOptions -XX:+LogCompilation` writes `<eliminate_allocation>`,
   `<eliminate_boxing>` and `<eliminate_lock>` for their respective transformations in C2 tasks.
   Join compile IDs to installed C2 nmethods and match the allocation's method/BCI and inline
   context. Read failures, retries and diagnostic repetitions inside the task before attributing
   an elimination to installed code: discarded attempts and uninstalled `RepeatCompilation`
   passes can share its compile ID. Task success and the last parse do not identify the installing
   attempt. Global flag values do not establish the retry's options; absence alone is inconclusive.
   See `references/escape-analysis-internals/diagnosing-elimination.md`.
4. **Find the inlining boundary.** `-XX:+PrintInlining`, tier-4 tree — is there a refusal on
   the chain that carries the object? Take bytecode size from the matched callee's
   `PrintInlining` entry or class-file `Code.code_length`; use `javap -c -p` to inspect the
   instructions. Instruction count and last bytecode offset are not byte length.
5. **Decide which state is achievable, then set the expectation accordingly.** A callee that
   fits within `MaxBCEAEstimateSize` and receives a successful non-escaping BCEA summary
   can leave its argument ArgEscape — that
   can enable lock elision, not scalar replacement across that call. NoEscape is necessary for
   scalar replacement, but not sufficient: identity-sensitive uses, array/field limits, unsafe
   access, merges, and other graph shapes can still preserve the allocation.
6. **If everything was inlined, match the shape** against the "why did this allocation
   survive" table — a merge with an unsupported user, an identity hash, a non-constant array
   index, a field or array limit, a taken rare branch — then trace the escaping edge to its
   sink. See `references/escape-analysis-internals/connection-graph.md`.
7. **When optimization is in scope, target allocations that matter to the workload.** Retain an adequate
   design within its budgets. Lifetime relocation, hot/cold splitting or inlining changes
   must preserve constructor effects, exception order, identity and caller contracts;
   semantic retention cannot be tuned away. Raising `MaxBCEAEstimateSize` is only a candidate
   for lock elision. Compare the relevant alternative and repeat steps 2 and 3 on the same load.
8. **Investigate rematerialisation cost separately**, with `-Xlog:deoptimization=debug` or
   `jdk.Deoptimization` over the relevant execution window. A controlled harness can probe a
   trap and its rematerialisation; steady-state JMH scores do not establish production event
   frequency or aggregate cost. On the JDK 25 baseline these signals cover
   uncommon traps, not all dependency invalidations; use the appropriate compilation/dependency
   evidence from [Deoptimization](../deoptimization/guide.md). Reuse available evidence and the authorized capture budget.

## Rules

- ArgEscape is not eligible for scalar replacement in the examined C2 implementation.
  An object argument to an ordinary non-inlined Java call is at least ArgEscape; inlining
  can remove that boundary. Intrinsics and specially modelled runtime operations need their
  own graph analysis; do not apply the ordinary-call rule to every source-level invocation.
- The analysis is flow-insensitive over the **compiled** graph. A branch that stores the
  object marks it for every path **when that store is present in the compiled graph**. Profiles
  may instead lead C2 to replace a sufficiently unlikely branch with an uncommon trap; “taken
  once” versus “never” is not the portable decision boundary. Inspect the graph/log and trap
  history. Constructing the object inside the escaping branch often restores the common path,
  but validate changed allocation, code size, and deoptimization behavior.
- Merges are no longer categorically rejected. JDK 22 added reduction for supported Phis over
  allocations (JDK-8287061); JDK 23 added nullable cases (JDK-8316991). Eligible user shapes are
  narrow—principally supported field loads, safepoint debug use, constant/null comparisons, and
  guarded casts. Calls, stores, class/identity-sensitive access, arrays, or other unsupported uses
  can still block reduction; confirm against the target release and log.
- `MaxBCEAEstimateSize` (default 150) measures **bytecode bytes of the non-inlined callee**,
  not object size. Raising it extends the summary to larger callees without inlining them;
  its ceiling is ArgEscape, so the real benefit is lock elision across the inlining boundary.
- No EA flag measures "object size" in the usual sense. `EliminateAllocationArraySizeLimit`
  (64) counts array elements and `EliminateAllocationFieldsLimit` (512, diagnostic) counts
  fields; both are refusals to hold that many scalars live at every safepoint, not a bug.
- `PrintEscapeAnalysis`, `PrintEliminateAllocations` and `PrintEliminateLocks` are `develop`
  flags: a product JVM refuses to start on them, and `PrintEscapeAnalysis` is not a
  `CompileCommand` option on the examined build — both `option,C::m,PrintEscapeAnalysis` and
  `PrintEscapeAnalysis,C::m` report `Unrecognized option`. On Temurin 25.0.3 both exited 1
  before `-version` ran; check exit status and actual execution on the target VM. There is no
  per-method form even on a debug build. `LogCompilation` is the product-build substitute.
  The debug dump defaults to NoEscape allocation/boxing candidates and may be skipped by
  early returns; missing output does not classify an object or establish elimination.
  Read the coverage limits in `references/escape-analysis-internals/diagnosing-elimination.md` before interpreting it.
- For allocation evidence in production use `jdk.ObjectAllocationSample`.
  `jdk.ObjectAllocationInNewTLAB` and `jdk.ObjectAllocationOutsideTLAB` are `enabled=false`
  in **both** `default.jfc` and `profile.jfc` on JDK 25 (JDK-8257602), so a zero count from
  them proves nothing unless the event was enabled by name. Even `ObjectAllocationSample` is
  throttled sampling: aggregate its `weight` by site/type over comparable windows, not event
  counts. Corroborate the C2 mechanism separately; in the lab, JMH `-prof gc` remains the
  primary metric.
- Scalar replacement is not stack allocation. C2 decomposes the object into scalars;
  Graal's partial EA decides **when** to materialise on the heap, per path. Do not describe
  either as "stack allocation", and do not describe Graal's partial escape analysis as a
  more sophisticated version of C2's — it is a different technique, run iteratively
  interleaved with inlining rather than after parse-time inlining settles.
- Rematerialisation cost per event grows with the number and shape of virtual objects live at
  the deoptimizing safepoint; total cost also grows with deoptimization rate. Count allocation,
  field restoration, frame reconstruction, and downstream GC alongside recompilation.
  `-XX:+TraceDeoptimization` can expose objects on a controlled test run when supported.
- Not every call boundary is worth attacking. If the callee retains the object in escaping
  state, inlining cannot erase that semantic escape. Distinguish actual retention from an
  ArgEscape argument whose callee only reads fields; assess code size and workload benefit
  before trying to inline the latter.
- Project Valhalla may reduce identity and flattening costs structurally, but do not design from
  an EA draft as if it were a shipped guarantee. Recheck JEP status and the deployed release;
  JDK 17, 21, and 25 code still depends on existing object and EA behavior.
- Label any speedup figure taken from a composite or third-party case as such. Measure
  `gc.alloc.rate.norm` before and after on the same load rather than inferring it.

Deliver the allocation site/compile ID, observed allocation rate, supported mechanism or remaining
hypothesis, and the smallest confirming check. Missing compiler/runtime evidence means a conditional
diagnosis, not a flag recommendation.

## References

- [The connection graph](connection-graph.md) — node and edge kinds, the
  propagation path from parse to escape state with the iterative loop and its bailout, what
  BCEA can and cannot buy, reducible merges and their exact user rules, the three exits from
  macro expansion including the unused-allocation yank, boxing and string concatenation,
  lock elision kinds, the rematerialisation mechanism, and how Graal's per-path
  materialisation differs. Read when explaining why a specific object received the state it
  did.
- [Diagnosing a failed elimination](diagnosing-elimination.md) — the procedure
  with its EA-off control, the "why did this allocation survive" table with measured
  results on 25.0.3, the flag table by class, what `CompileCommand` does not accept, reading
  `LogCompilation`'s allocation, boxing and lock elimination elements, the corrected JFR
  event matrix, lock elision timings, and the checklists. Read while running an
  investigation.
- [HotSpot C2 escape analysis source, JDK 25](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/opto/escape.cpp)
- [JDK-8287061: allocation-merge rematerialization](https://bugs.openjdk.org/browse/JDK-8287061)
- [Project Valhalla status](https://openjdk.org/projects/valhalla/)
