# Designing a performance comparison

Read this reference when planning or assessing a treatment comparison. Select the sections
that affect the decision: experimental units and analysis below, or [production and staging](#production-or-staging)
when choosing an environment, bounding collection impact or assessing a canary.
For initial characterisation, hypothesis selection and payoff bounds, use
[methods and failure modes](methods-and-failure-modes.md). An observation can still be reported
when a defensible comparison is unavailable; state its attribution limits.

## Experimental design, the minimum

Jain, _The Art of Computer Systems Performance Analysis_ (1991), Part IV, is the reference.
The parts a production measurement cannot skip:

- **A defensible comparator.** Prefer a contemporaneous unchanged treatment with comparable
  load and placement. A same-host crossover, restarted control or justified historical design may
  answer another question; account for drift, carry-over and shared-resource interference. When
  no credible counterfactual exists, report the observation and attribution limit.
- **Experimental unit and replication.** Millions of requests from one process run do not
  replicate process startup, host placement or run-level drift. Name the independent unit.
  Choose the number of units or runs from observed variance and the precision or power needed
  to detect the predeclared practical effect. “Three runs” is a useful pilot, not a universal
  inferential minimum. [Latency statistics](../latency-statistics/guide.md) owns quantile uncertainty and dependence.
- **Allocation, randomisation and blocking.** Randomise treatment order or traffic assignment
  when feasible. If time drift is expected, block comparable A/B observations within time
  windows; deterministic ABAB is vulnerable to periodicity and carry-over. Record the scheme.
- **Assignment versus analysed population.** Follow router/assignment records and exposure
  logs through telemetry export, joins and analysis filters. For randomised comparisons,
  check observed assignment-unit counts against the planned split; a 50/50 user assignment
  does not require equal request counts. An unexplained sample-ratio mismatch is a data-quality
  signal to diagnose before attributing the contrast, not a specific cause.
  Balanced counts can still hide selective loss: discarding slow outcomes from one arm can
  improve its recorded latency without speeding up those requests. Reconcile observations
  with independent request/outcome counters or sequence records where available; inspect
  loss by arm and cohort, and whether treatment changes inclusion in the analysis.
  A longer run or forcing equal arm sizes does not fix that selection. Correct the
  collection/selection mechanism and reanalyse sufficient retained data, or qualify the affected
  conclusion. Keep independently supported metrics; a broken latency export need not invalidate
  an unaffected server-side correctness result.
- **Treatment exposure and interference.** Inspect routing, cache ownership and shared queues,
  databases or quotas before treating requests or pods as independent assignments. A change
  that lowers shared backend demand can improve control latency too; cache eviction or extra
  work can harm both arms. The measured contrast at that rollout fraction can therefore differ
  from the effect of moving the whole workload to the treatment. More requests or a longer run
  do not remove this interference.
  If it matters to the decision, compare independently assigned resource groups with comparable
  load and capacity, checking that no relevant shared bottleneck remains. Assigning whole groups
  reduces the number of independent units; copying infrastructure must not give one arm more
  capacity per request. Request allocation remains useful when spillovers are negligible for
  the stated question, or when the mixed-rollout effect is itself the target.
- **Switching a shared system over time.** When isolation is impractical and a treatment is
  safely reversible, randomised time blocks on the whole affected system may answer the
  question. Design for carry-over: queued work, warmed caches or persistent state can retain the
  previous treatment's effect. Justify transition handling and block duration from state
  evolution; analyse blocks with their temporal dependence. Do not assume a flag makes a change
  reversible, discard transitions users experience, or force a production switchback without a
  safe exposure budget. If neither design is credible, report the limited contrast and what
  would resolve it rather than claiming a full-rollout effect.
- **Warm-up and state evolution.** Tiered-compilation decisions depend on counters, profiles,
  code-cache pressure and policy; one invocation threshold is not a portable warm-up clock.
  Define the state being studied—cold start, ramp, or sustained service—and use observable
  criteria such as compilation activity, cache occupancy, allocation rate and throughput.
  Do not silently discard a ramp if startup is part of the SLO. A metric that keeps moving may
  be the production phenomenon (leak, cache fill, queue growth), not “noise” to trim away.
- **Decision rule before data.** Define the smallest effect worth shipping, error costs,
  confidence or credible interval (or another uncertainty method), and stopping rule.
  Overlapping marginal confidence intervals do not by themselves test the paired treatment
  difference; analyse the contrast the design created. “Not demonstrated” is not “equal”.
- **One factor at a time, unless factors interact.** Changing one variable per run simplifies
  attribution under controlled conditions, but does not eliminate confounding. It cannot see an interaction — heap size and
  GC thread count, pool size and timeout — and Jain's argument for a `2^k` factorial design is
  exactly that case: every combination of `k` two-level factors, `2^k` runs, replicated, from
  which main effects and interactions are both estimated. Use it when two knobs are suspected
  of interacting; do not improvise it by changing two things and reasoning afterwards.

## Production or staging

The investigation splits into observation and experiment, and they belong in different places.

**Observe in production within a budget.** The symptom is there, but observation is an
intervention. Oracle describes `default.jfc` as typically below 1% overhead and a standard
time-fixed profiling recording as below 2% for most applications—not as guarantees.
Lower thresholds, stack traces, heap statistics, high event volume, disk retention and export
can change CPU, pause, storage and privacy risk. Pilot on one representative instance, monitor
overhead and stop conditions, and retain a comparable unprofiled instance. A healthy neighbour
is a useful comparator, not automatically a control: placement, traffic and shard ownership may
differ.

**Experiment where exposure is controlled, stating the gap.** Staging can allow a variable to change
and load to be replayed. It is a model of production, and every model must state what it does not
reproduce; the four that most often decide a performance result are data volume (a plan that
scans 1,000 rows and one that scans 50,000,000 are different plans), access pattern (hot keys,
lock convoys, cache hit rate), concurrency (contention is non-linear in thread count) and
process uptime (JIT state, heap fragmentation, leaked state). A staging result is reportable
with those differences and their consequences stated. Choose open arrivals or closed
population load to match the production question; an independent arrival schedule still
requires checking dropped/late starts and client capacity against a production-shaped dataset ([Load testing](../load-testing/guide.md)).

**Canary as a possible experiment.** A canary supplies real load and bounded exposure, but the
build is not necessarily its only difference. Routing, node, zone, shard, dependency saturation,
JIT profile, caches and connections can all differ, while shared dependencies create
interference between arms. Randomise eligible traffic where possible, restart a control under
the same policy, stratify by important dimensions, define ramp/cold-start treatment explicitly,
and test for guardrail regressions as well as the target metric.

## Primary and authoritative references

- [Oracle JDK 25: Flight Recorder configurations](https://docs.oracle.com/en/java/javase/25/jfapi/flight-recorder-configurations.html)
  — the typical `default.jfc` overhead estimate and the distinction from `profile.jfc`.
- [Oracle JDK 25: troubleshoot performance issues with JFR](https://docs.oracle.com/en/java/javase/25/troubleshoot/troubleshoot-performance-issues-using-jfr.html)
  — application-dependent overhead, event thresholds and production cautions.
- [Oracle JDK 25 `java` launcher](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html#advanced-runtime-options-for-java)
  — `default.jfc`, `profile.jfc`, event settings and recording controls.
- [NIST/SEMATECH: choosing an experimental design](https://www.itl.nist.gov/div898/handbook/pri/section3/pri3.htm)
  — randomisation, blocking, factorial designs and design selection.
- [Microsoft ExP: pre-experiment engineering design](https://www.microsoft.com/en-us/research/articles/patterns-of-trustworthy-experimentation-pre-experiment-stage/)
  — shared infrastructure and cache choices can leak treatment effects into control.
- [Microsoft ExP: diagnosing sample-ratio mismatch](https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/)
  — assignment, execution, log processing and analysis can change the retained population.
- [Dmitriev et al.: A Dirty Dozen—metric interpretation pitfalls (KDD 2017)](https://www.microsoft.com/en-us/research/wp-content/uploads/2020/08/2017-08-KDDMetricInterpretationPitfalls.pdf)
  — sections 5.1 and 5.3 distinguish population changes and telemetry-loss bias; unaffected
  server-side evidence can remain valid.
- [Bojinov, Simchi-Levi and Zhao: Design and Analysis of Switchback Experiments](https://arxiv.org/abs/2009.00148)
  — randomised time treatments and the importance of carry-over assumptions.
