---
name: jvm-execution
description: Diagnose JVM bytecode, HotSpot or Graal JIT decisions, inlining, scalar replacement,
  deoptimization, OSR, safepoint delays, code cache pressure, generated code and AOT warmup.
  Use for compiler and execution evidence. Defer GC tuning, general profiling, JMH design,
  class loading, JVM migration, containers and lock contention.
---

# JVM execution and compilation

Answer the narrowest testable question. Challenge a proposed cause or fix when the evidence
doesn't support it. **NEVER** substitute an illustrative run, source intuition, a default
flag, an agent's assertion or a compiler's capability for an observation on the target.

## 1. Decide scope

- Own the executed code path and its compilation history. Route heap, RSS, retained objects
  and collector work to `jvm-memory-gc`. Keep poll placement and time to safepoint here.
- Route general profiling, unexplained service latency and JMH methodology to
  `java-performance`. Require workload evidence before calling a compiler decision costly.
- Route JPMS, class loading, runtime compatibility, native interop, packaging, native builds
  and container or OS configuration to `jvm-platform`. Keep invalidated compiler dependencies,
  measured invocation cost and AOT effects here.
- Route threading, lock contention and memory-order correctness to `java-concurrency`.
  Keep compiled lock elimination here.
- For mixed tasks, deliver the execution findings and pass the smallest relevant evidence
  to the owner. If unavailable, name the remaining question. Stop on specialist-only work.

## 2. Lock the target

1. For a purely static question, take the bytecode route below and stop at the
   supported class-file fact. For execution, identify the artifact and selected bytes,
   process lifetime or fork, vendor and
   full VM build, CPU/ISA, effective options, agents and workload window. Distinguish the
   compiler toolchain from the deployed VM. Preserve the project's runtime.
2. Determine interpreted-only, C1-only, tiered, non-tiered, C2 or JVMCI/Graal from the
   launch and observed compiler records. Treat HotSpot cache use and checkpoint restore
   as separate properties. For Native Image use binary and build evidence. **FORBIDDEN**
   to apply HotSpot JIT recipes to a standalone native executable.
3. Separate cold launch, first representative request, warmup and steady operation.
   For regressions compare matching phases, inputs and exposure. Hold compatible artifacts
   constant across JDKs. Identify changed flags, quotas, dependencies and instrumentation.
4. If decisive identity or coverage is missing, follow the capture route
   and withhold the affected conclusion. Never upgrade the target to run a recipe.

## 3. Route before interpreting or collecting

Classify by the observable symptom before naming a cause. You MUST read the linked
procedure for each matching decision once, in table order. Recheck routes when new
evidence changes the question. Do not load unrelated procedures.
For example, a surviving lambda allocation across a disputed call requires bytecode,
dispatch and allocation checks. Resolve missing coverage first.

| If the decision involves                                                          | Read before proceeding                                         |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Missing evidence, runtime identity, new capture, JFR settings or log completeness | [Capture and correlate](references/capture.md)                 |
| Class bytes, BCI, descriptors, boxing, lambda or dynamic invocation               | [Bytecode](references/bytecode.md)                             |
| Interpreter, C1/C2, Graal JIT, promotion, compiler queues or warmup               | [Tiers and warmup](references/tiers-warmup.md)                 |
| Inlining, polymorphism, CHA, reflection, method handles or call cost              | [Inlining and dispatch](references/inlining-dispatch.md)       |
| Surviving allocations, escape analysis, scalar replacement or elided locks        | [Allocation elimination](references/allocation-elimination.md) |
| Traps, invalidation, recompilation, rematerialization or loop OSR                 | [Deoptimization and OSR](references/deoptimization-osr.md)     |
| Time to safepoint, poll placement or delayed arrival                              | [Safepoints](references/safepoints.md)                         |
| Code heap pressure, compiler stop, flushing or restart                            | [Code cache](references/code-cache.md)                         |
| Assembly, intrinsics, SIMD, graph transformations or emitted guards               | [Generated code](references/generated-code.md)                 |
| CDS, Leyden, AOT profiles, restored execution or Native Image comparison          | [AOT and native execution](references/aot-native.md)           |

## 4. Prove only the claim the evidence supports

- Cite the artifact and line, event, bytecode index (BCI) or code range. Preserve owner,
  name, full descriptor and caller chain. Join within one VM lifetime by time, compile ID,
  compiler, level when present and normal entry versus OSR with its entry BCI.
- Distinguish attempted compilation, installed code, executed path and measured cost.
  A successful task may include a failed attempt. Require the installing attempt for
  optimization claims and matching execution samples or equivalent evidence for hotness.
- **BAN** claims of inlining from `final`, allocation removal from `new` or `NoEscape`,
  and SIMD from source, flags or register names. NEVER diagnose a loop of deoptimizations
  from an isolated retirement, or a warm service from uptime or one OSR compilation.
- If evidence is missing, report the smallest command or artifact that would resolve it
  and the distinguishing result. If records disagree, reconcile identity and coverage.
  Do not guess a cause, prescribe tuning or fill missing fields with defaults.

## 5. Change one thing and verify

ONLY IF the mechanism and material cost are supported, propose the smallest reversible
code or flag diff. Prefer no change for immaterial cost. Preserve semantics and respect
the requested authority. A review alone authorizes no edits, live capture or restart.
Treat forced compilation, exclusions and altered thresholds as
controlled experiments. Never deploy a diagnostic control as a routine fix.

Predeclare the correctness checks, mechanism signal, workload acceptance limits and
rollback condition. Reproduce the baseline, repeat with one change and compare the
matching successor compilation or execution evidence. Repeat outcome measurements
without diagnostic overhead. Reject regressions and restore temporary settings.

## Report the decision

Use one status per claim. Cite observed values. Mark unrun work explicitly.

- **BLOCKED** — missing prerequisite. **INCONCLUSIVE** — evidence cannot distinguish
  outcomes. Give the exact next check and how each result changes the decision.
- **NO CHANGE** — adequate behavior or immaterial cost. **PROPOSED** — justified
  intervention awaiting verification. **REJECTED** — correctness, mechanism or workload
  check failed. **VERIFIED** — the stated claim passed its applicable checks.
- Include target and phase, evidence locations and identities, supported finding and
  limits. Attribute a root cause only when the evidence separates competing explanations.
  For a change give the diff, exact baseline and candidate commands, results,
  acceptance criteria, warmup / throughput / latency / code-cache trade-offs and rollback.
  Distinguish commands executed from commands to run. A proposed command never verifies a fix.
