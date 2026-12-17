# JVM GC Tuning

## Purpose

Determine **whether GC contributes to the reported constraint**, then **whether the
collector or heap policy should change**. Allocation, retained state, collector policy
and resource pressure are competing explanations; none is the default diagnosis. For a
new service, choose an initial policy and the measurements needed to validate it.

## Workflow

Inspect the project's runtime vendor/update, image, effective flags and resource limits.
The HotSpot JDK 25 observations in the reference are an authoring baseline, not portable Java
guarantees or authorization to upgrade the target. Integrated or targeted JEPs do not
establish availability in a deployed GA build. Reuse available artifacts; when measurements
are missing, state the hypothesis and smallest discriminating capture or experiment.

Use [GC fundamentals](../gc-fundamentals/guide.md), [GC logs](../gc-log-analysis/guide.md), [JVM memory regions](../jvm-memory-regions/guide.md) and `jvm-execution` (Class loading)
for deeper mechanism attribution, log parsing, native-memory accounting or loader-retention
diagnosis when that question arises. If a companion is unavailable, reuse verified supplied
metrics or state the missing evidence and next bounded capture; keep the related tuning decision
conditional. An unparsed log or an unmeasured native budget does not establish a sizing result.

1. **Define the objective and test GC's contribution.** For latency, align GC/safepoint
   intervals with affected requests, queue depth, CPU and throughput. Temporal overlap
   routes the investigation; matched unaffected windows and recovery behavior help
   establish causality. For throughput or footprint, examine GC CPU/cycles or heap
   occupancy and residency. New-service sizing remains provisional until measured.
2. **Separate duration, frequency and concurrent cost.** Duration decomposes into roots,
   remembered sets, copying, reference processing, scheduling and collector phases.
   Frequency depends on allocation, young sizing and triggers. Concurrent CPU/barriers can
   reduce throughput without a long pause.
3. **Reconcile the logged pause with the pause the client felt.** A discrepancy means the
   event alone is insufficient; [GC fundamentals](../gc-fundamentals/guide.md) covers Time-To-SafePoint and
   `jvm-platform` (Linux diagnostics) covers throttling and page faults.
4. **Compare allocation, retention and capacity explanations.** At comparable arrival
   rates in a stable system, `N = λ × R` predicts more in-flight requests as residence
   time rises. Check whether retained request state rose with dependency delay; the
   relationship alone does not identify the cause. Choose the lever that addresses the
   observed mechanism, distinguishing immediate mitigation from an ownership or code fix.
5. **Size the heap and container explicitly**, choosing fixed versus elastic initial heap
   from startup, residency, density and SLO evidence, with non-heap/untracked margin.
6. **Compare collector candidates only when justified** by the workload's objective and
   constraints. Include retaining the current collector; its measured costs and change
   risk matter more than a default designation.
7. **Re-measure with the method that produced the baseline.** Judge the declared objective
   (pauses, concurrent CPU, useful throughput or footprint) and its guardrails. Compare offered
   load, completed useful work, errors, timeouts and rejected work as well as latency: a lower
   p99 from serving fewer requests does not establish an improvement. Revert a
   change that misses its prediction or causes a material regression.

## Rules

- Require matching diagnostic evidence before presenting tuning flags as a fix; a copied
  flag list is not evidence. For a new service, state the initial policy as a hypothesis
  and define the measurements that would justify retaining it.
- Choose the least risky lever that addresses the measured mechanism. Allocation/lifetime
  changes can be architecturally larger than a collector switch, while one flag can be more
  dangerous than either; there is no universal order by “size.”
- `-Xmx` is not the container limit. Metaspace, code cache, thread stacks and direct
  buffers live outside it and still count against the cgroup. Before increasing the heap for
  an OOM or process exit, distinguish a Java-heap allocation failure from a native allocation
  failure or an external memory kill; an exit code alone does not establish the cause. Pass
  the exact error/termination evidence, effective heap settings and aligned memory/limit data
  to [JVM memory regions](../jvm-memory-regions/guide.md) for a feasible total-memory budget. If unavailable, keep heap growth
  conditional on measured non-heap headroom; do not infer that more heap repairs every OOM.
- In a container, fixed `-Xms = -Xmx` trades predictable heap ergonomics/no growth for
  earlier commitment and usually higher residency pressure; variable heap trades warm-up
  variability for footprint elasticity. Identify the actual container/parent limit and charged
  consumers before budgeting page cache or sidecars; separate container limits are not one shared
  heap allowance. `AlwaysPreTouch` moves page population to startup and can
  expose an undersized cgroup early, but raises startup/RSS and does not prevent swap or
  later faults. Measure the selected policy; do not combine these flags by ritual.
- Default collector selection is release/build-specific. Verify effective selection with
  startup logs or `VM.flags`; explicitly name a collector when fleet-wide intent must not
  depend on ergonomics. Consult the reference's release evidence before carrying a default
  assumption across an upgrade.
- For G1, `MaxGCPauseMillis` is a target, not a guarantee. Lowering it often selects less young/CSet
  work and increases frequency; promotion changes only if lifetime/survivor policy makes it
  so. Raising it is a throughput candidate, not a rule—validate tails, pause share and CPU.
- A rising post-reclamation floor means more retained state under those conditions. It may
  be a leak, cache, workload/cardinality change or legitimate working set; name the ownership
  contract before declaring a defect. No collector removes strongly reachable state.
- Unplanned G1 Full GC on a latency-sensitive path warrants investigation. Acceptance
  depends on the declared deadline, frequency and recovery budget; Parallel/Serial full
  collections may be normal for a batch workload. Read the cause first: explicit application
  or diagnostic requests do not establish heap exhaustion; trace the caller before changing
  capacity or suppressing explicit GC (see the reference). An evacuation failure means objects
  could not be moved as planned; inspect the logged reason, usable to-space, live set,
  promotion spike, pinning, humongous topology and reserve before choosing heap growth.
- Prefer fewer tuning overrides: they may constrain adaptive policy or create maintenance
  assumptions. Diagnostic flags and adaptive targets do not all disable heuristics.
- Do not carry collector comparisons across releases without checking mode and flag lifecycle.
  An inherited option such as `-XX:+ZGenerational` can change from a startup warning to a
  startup failure. Read the reference's release/mode evidence and check the exact target
  build; integrated changes for an unreleased JDK do not establish behavior in a deployed GA build.

## Output

Return the objective and target environment, observed evidence versus remaining hypotheses,
the justified change or no-change decision, and its validation result or next experiment.
For a sizing proposal, include the heap policy and non-heap margin; for a measured change,
include effective flags, relevant before/after metrics and rollback criteria. Keep a simple
triage answer to the finding and next discriminating check.

## References

- [Collector selection and heap sizing](collector-and-heap.md) — the choice
  table by heap size, CPU count, latency requirement and throughput, the GC-thread
  ergonomics measured on JDK 25, sizing the heap from a measured live set, and the
  container headroom calculation. Also owns the release/mode evidence and obsolete-flag
  observations. Read when GC pause, frequency or concurrent cost is implicated, when comparing
  collectors or upgrades, or when choosing a heap size for a new service.
