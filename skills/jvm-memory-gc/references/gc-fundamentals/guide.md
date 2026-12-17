# GC Fundamentals

## Purpose

Supply the mechanism behind GC symptoms, so a diagnosis explains rather than describes.
The failure this prevents is tuning a collector before distinguishing workload retention,
collector phase work and resource availability. A collector regression or misconfiguration
remains a candidate when the evidence supports it.

GC reachability is not the same as business usefulness or source-code scope. Losing the relevant
root paths makes an object eligible for reclamation, subject to reference-processing rules;
it does not promise immediate reclamation or closure of a file/socket. Read the reachability
boundary in `references/gc-fundamentals/collector-mechanisms.md` when those lifetimes are being conflated.

## Workflow

1. **Identify the target, then separate pause duration from frequency.** Inspect the exact
   Java build, collector/mode, effective heap/CPU limits and flags. Reuse supplied logs and
   accepted outcome budgets; the JDK 25 examples do not authorize a project upgrade. Duration can reflect
   live data, phase work or scheduling; frequency can reflect allocation, young capacity,
   triggers or changed ergonomics. Compare like-for-like windows before choosing a cause.
2. **Ask what survived, then inspect the non-copy work.** The evacuation component tracks
   surviving objects (and their shape) much more closely than allocated bytes. A large
   mostly-dead Eden can therefore be cheap to reclaim, but root scanning, remembered-set
   work, reference processing, worker imbalance and page effects can still dominate; do
   not infer total pause time from mortality alone.
3. **Read the phases before the total.** A young pause is root scanning, remembered-set
   scanning, copying and reference processing, and each grows for a different reason.
   `-Xlog:gc+phases=debug` names the one that grew; the mapping from phase to cause is in
   `references/gc-fundamentals/collector-mechanisms.md`.
4. **Check survival in this workload.** Caches, pools and retained requests can increase
   survival, but their presence alone does not establish failure of the generational hypothesis.
5. **Reconcile the reported pause with the observed one.** The GC log's pause does **not**
   include Time-To-SafePoint. If the log says 16 ms and the client felt 200 ms, the
   GC event alone does not explain the observation — correlate `-Xlog:safepoint`, request
   traces and host scheduling. On 25, bulk operations with sparse polls (a large
   `arraycopy` or array zeroing), VM transitions and CPU starvation remain relevant;
   counted-loop polling depends on collector/compiler flags, not Java version alone.
   Distinguish ordinary native execution from FFM critical downcalls: even
   `Linker.Option.critical(false)` can delay synchronization on this HotSpot baseline.
   G1's JNI region pinning does not resolve that separate mechanism; see the safepoint reference.
6. **Look upstream before touching a flag.** Under stable throughput and bounded steady-state
   conditions, `N = λ × R` relates average requests in flight to mean residence time. Slower
   downstream calls can retain more objects, unless admission/cancellation changes throughput.
7. **Match the symptom to a mechanism** with the table in
   `references/gc-fundamentals/diagnosis-and-versions.md`, then hand off to the skill that owns the fix.

## Rules

- The generational hypothesis is an empirical observation, not a theorem. Most objects die
  young — except where your design says otherwise.
- Evacuation depends on surviving object count, bytes, reference shape, bandwidth and workers.
  Smaller objects can reduce frequency and copy/cache costs without reducing traversal count.
  Compare the same collector phase under the same workload before attributing a change to
  object layout; a Full GC timing does not establish young-evacuation cost.
- The three base algorithms are mark-sweep (does not move and can fragment), mark-compact
  (relocates to reduce fragmentation) and copying (compacts its destination, reserves space).
  Real tracing collectors select or combine them; Epsilon deliberately does not collect.
- Reference stores may execute write barriers that maintain the
  card table or remembered set. Through 25, G1 uses an SATB pre-barrier plus a filtered,
  queued post-barrier; its cost relative to a simple card mark depends on the workload and
  must be measured. JEP 522 (JDK 26) replaces the queue with a second card table. The
  concurrent collectors are not
  "load barriers instead": generational ZGC and generational Shenandoah carry store
  barriers as well.
- Promoted objects remain in old until that collector's old-space reclamation reaches them.
  Remembered old-to-young edges can keep young referents alive even when the old source is
  dead (nepotism); not every old object adds work to every young collection.
- Post-mark occupancy is not exact live data. SATB can retain objects that died after the
  snapshot and treats newly allocated areas conservatively, but intervening young collections
  and staged reclamation matter. Floating garbage is not equal to one cycle's allocations.
  Compare equivalent post-reclamation points; do not force a production Full GC just to sample.
- Short pause is a requirement, not a universal virtue. ZGC and Shenandoah move much GC
  work out of the stop-the-world path in exchange for barriers, concurrent CPU and heap
  headroom for the cycle to outrun allocation. For batch work with no latency SLO,
  Parallel is a candidate because its stop-the-world design can maximize throughput; only
  a representative run establishes which collector delivers more useful work per hour.
- `MaxGCPauseMillis` is a target, not a guarantee — and **lowering it can make everything
  worse**: under G1 adaptive sizing it can shrink young capacity, increase frequency and
  promotion pressure. Verify the effect rather than treating it as an inevitable chain.
- A generational young collection need not scan the whole heap, but its pause is not
  independent of heap size: ergonomics may enlarge the young generation, root and
  remembered-set structures can grow, and more survivors or old-to-young edges add work.
  Full-heap stop-the-world work has a stronger live-set/heap dependency. ZGC and
  Shenandoah reduce that dependency for normal concurrent cycles. ZGC can stall allocating
  mutators; Shenandoah can degenerate or fall back to Full GC. These are different mechanisms.
- Unplanned Full GC should be absent from the steady-state latency budget of an online
  service; an explicit maintenance or batch collection may be acceptable if it is outside
  the SLO and measured. On 25 G1 logs an evacuation
  failure as `(Evacuation Failure: Allocation)` when evacuation could not obtain destination
  space. Distinguish destination demand, usable reserve, allocation restrictions and pinned
  regions; do not infer zero free regions or humongous contiguity failure from the label alone.
- On the JDK 25 baseline, **ZGC is generational by definition** — `-XX:+ZGenerational` no
  longer selects a mode (obsolete and ignored with a warning on 25; JEP 490) — and
  **generational Shenandoah is product** (JEP 521).
  Revalidate older comparisons where collector mode, barriers, status or workload assumptions
  changed; retain still-applicable mechanisms and measurements with their original scope.
- **Separate integrated changes from release availability and local validation.** Use the
  [version map](diagnosis-and-versions.md) for later JDK changes and their source
  status. Verify the actual vendor build and effective flags; newer JEP status does not
  change this guide's JDK 25 baseline.

## Output

Report the observed collector phase/symptom, supported candidate mechanism, competing cause,
next discriminating check or supported no-change decision, and owning skill when needed.
Adequate behavior within accepted budgets does not require new collection or tuning.
State when logs or workload evidence are
missing; do not infer causation from a phase name or run an intrusive diagnostic automatically.

Use companion skills when the evidence reaches their specialty. Pass the target build,
collector/mode, relevant phase and measurements, and the unresolved question. If a companion
is unavailable, provide the mechanism and smallest safe discriminating check supported here;
keep specialized attribution or tuning conditional rather than inventing its result.

## References

- [Collector mechanisms](collector-mechanisms.md) — the algorithms, the
  tri-colour invariants, generations and promotion, the anatomy of a young pause with the
  25.0.3 phase names, barriers per collector, allocation, humongous objects, reference
  processing, what the concurrent collectors trade, and the landscape table. Read when the
  question is _why_ a collection costs what it costs.
- [Safepoints and Time-To-SafePoint](safepoints.md) — what a safepoint is, why
  TTSP is excluded from the reported pause, the 25 log line, and the causes of high TTSP
  with measurements that distinguish them. Read when the pause the client felt does not match
  the pause in the log.
- [Diagnosis and versions](diagnosis-and-versions.md) — the symptom → mechanism
  → how to distinguish → what to measure → owner table, the JDK 9–28 collector timeline
  with JEP status and validation boundaries, and the flag lifecycle. Read when a symptom is in hand and the next
  step is unclear, or when a document about GC predates the JDK in production.
