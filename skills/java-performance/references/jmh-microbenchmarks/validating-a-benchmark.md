# Validating a benchmark

Validation is an argument that the harness measured the intended population and can distinguish
the decision-relevant effect. It is not a checklist of universal fork counts or error percentages.
Apply the relevant sections to the claim under review, reuse adequate existing evidence and
distinguish an experiment plan from its results. A source-contract question need not launch a run.

## Confirm selection and completed coverage

Follow the actual launcher to its benchmark artifact, include/exclude filters, parameter overrides
and effective options. Use that artifact's discovery output (`-l`/`-lp` in JMH 1.37) to check the
methods and parameter values, then inspect the run header/raw results for the executed mode,
threads, JVM/arguments, forks and iterations. Source annotations or a different freshly built JAR
do not establish what a saved result measured. Discovery lists intended work; it does not prove
that the work completed.

Reconcile the selected method/parameter/mode/thread configurations and planned fork observations
with the completed result records and full failure log. Distinguish an intentionally excluded case
from a selected case that failed or never produced a measurement. Missing data is not a zero cost,
and averaging only surviving cases can change the input population of a comparison.

In JMH 1.37, `FAIL_ON_ERROR` defaults to `false`; a failed benchmark can be omitted while other
cases finish and the CLI exits successfully. For a strict run, use `-foe true` or the programmatic
`shouldFailOnError(true)` option, and propagate the launcher's actual failure status. Still check
selection and result coverage: fail-on-error cannot detect a case excluded by the wrong filter.
An intentional exploratory sweep may continue through failures, but preserve those failures and
mark its result incomplete for the originally selected population. Do not apply a blanket
fail-fast rule when partial diagnostic results are the requested artifact.

Validate a required failure policy with one controlled throwing benchmark in a disposable copy;
check exit status, log and result coverage, then retain or remove the probe outside the decision
experiment. A successful control does not validate timing quality. Hand automated completeness
gates and baseline acceptance to [CI regressions](../performance-regression-ci/guide.md) with the selected-case specification
and failure evidence.

These behaviors are defined by the JMH 1.37
[defaults](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/runner/Defaults.java),
[failure handling](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/runner/Runner.java),
[CLI options](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/runner/options/CommandLineOptions.java)
and [CLI exit behavior](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/Main.java).

## Semantic oracle and boundary

Before timing, establish semantic equivalence with relevant correctness evidence: test
results/invariants against a trusted implementation and cover material boundary and failure cases.
Passing those cases supports the exercised contract; it does not prove equivalence for all inputs.
A fast wrong implementation is not evidence of a valid replacement.

Create a boundary ledger:

| Work item             | Production frequency/owner | Baseline | Candidate | Measured/excluded reason |
| --------------------- | -------------------------- | -------- | --------- | ------------------------ |
| input construction    |                            |          |           |                          |
| conversion/validation |                            |          |           |                          |
| core operation        |                            |          |           |                          |
| allocation/copy       |                            |          |           |                          |
| result consumption    |                            |          |           |                          |
| cleanup/reset         |                            |          |           |                          |

If an excluded cost changes between variants or is not amortized in production, redesign the
boundary. Setup outside timing still affects cache, heap, type profile, and contention state.

For asynchronous APIs, distinguish enqueue/dispatch, completion and end-to-end response as
different operations. Returning a handle does not wait for the work. Ensure outstanding tasks
do not accumulate across iterations or forks, and preserve exception/cancellation semantics.

### Destructive inputs: decide what reset means

Suppose a benchmark sorts the same array repeatedly. Trial setup supplies fresh data only for
the first call; iteration setup supplies it only for the first call of each iteration. Neither
models a stream of unsorted arrays. The official per-invocation setup sample demonstrates this
failure and the overhead of moving the copy into invocation setup.

- If the real operation must preserve the caller's array, time the complete preserving operation
  (for example, copy plus sort) for both variants and verify that the original remains unchanged.
  Excluding a required copy changes the cost being compared.
- If the question is explicitly sort-only on already owned, unsorted inputs, a copy-plus-sort
  result answers a broader question. Consider a bounded pool of fresh inputs or a justified
  invocation fixture, accounting for memory footprint, cache preconditioning and timing overhead.
  Check that no input is reused after mutation; do not subtract an independently timed copy to
  manufacture sort-only latency.
- If mutation itself is the intended workload, retain it but define the starting state and
  trajectory. For example, a fixed-count growth experiment may use a single-shot batch with
  iteration reset; a time-based loop otherwise visits different sizes as its speed changes.

Validate the sequence of input states outside the decision timing run. A sorted output alone
does not show that every call received representative input.

### Check the batching denominator

Distinguish the operations inside one benchmark method from JMH's batch of method calls:

| Configuration                                                                               | Meaning of the reported time                           |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| One method processes exactly N elements, default `batchSize`, `@OperationsPerInvocation(N)` | Amortized time per element in that compiled loop       |
| `SingleShotTime`, `batchSize = B`, default operations-per-invocation                        | Time for B method calls, reported as one operation     |
| N varies by `@Param` or early exit, one fixed operations-per-invocation value               | Cannot generally label the score per completed element |

For variable work, report per-invocation/batch results or derive a separate normalization from
the actual count with its assumptions and units stated. Do not confuse attempted with completed
operations. Preserve raw scores and configuration so the transformation is auditable.

JMH 1.37's sample-time harness divides a sampled batch duration by operations-per-invocation
before recording it. That creates a distribution of normalized batch durations, not observations
of individual elements. A batch mean can hide one slow element; dividing its p99 cannot recover
the element p99. Choose the observation boundary required by the question.

## Anti-optimization controls

Select controls that distinguish the material threats to validity; no single control establishes
every aspect of validity. Add another only when it resolves a relevant uncertainty:

1. Return/consume the semantic result and mutate inputs as production does.
2. Compare generated machine code or compilation logs when folding/elimination/inlining matters.
3. Change problem size and compare with expected complexity, including fixed-cost regions.
4. Insert a known extra operation whose effect should be visible.
5. Run an empty/no-op diagnostic to identify clock/harness floor, without blindly subtracting it.
6. Confirm secondary counters move consistently with the hypothesis.

Unexpected controls invalidate the current explanation, not automatically the harness.

## Lifecycle evidence

Preserve verbose/raw output per fork and inspect:

```text
warm-up and measurement score trajectory
compilation/deoptimization during each phase
GC/allocation/heap occupancy and pauses
CPU frequency/throttling/steal and competing work
fork order, process start, temperature and host changes
```

Plateau-looking throughput alone does not prove stable compiled state. Compilation in measurement
may also be intentional for a lifecycle benchmark; state which lifecycle is being estimated.

For cold runs, specify which layer is reset. A new JVM does not clear the OS page cache or a
remote service's cache; SingleShotTime does not automatically time JVM startup or setup.

## Comparison design

Define the experimental unit before analysis. Usually a fresh fork/process run is closer to an
independent unit than an iteration inside one fork. Decide whether baseline and candidate are run
in randomized blocks, paired within a controlled block, distributed across workers with worker as
a factor, or compared as an explicit factorial JDK/hardware experiment.

Avoid “all baseline, then all candidate” when drift can alias with the change. Preserve failed and
timed-out runs; declare exclusion rules before observing scores.

Report:

```text
ratio or difference per fork/block
practical regression/improvement/equivalence thresholds
interval/model and assumptions
independent units versus within-unit iterations
raw distribution, drift, bimodality, and exclusions
```

JMH's displayed error describes its aggregation; it does not replace experimental design.
Interval overlap is not an equivalence test. Equivalence needs predeclared margins and a suitable
test or interval.

## Environment and provenance

Record at minimum:

```yaml
benchmark_source_commit: ''
artifact_digest: ''
jmh_version: ''
jdk_vendor_version_build: ''
jvm_args: []
mode_unit_threads_operations_per_invocation: ''
warmup_measurement_forks: ''
params_and_input_generation: ''
host_cpu_topology_memory_os_kernel: ''
container_cgroup_cpuset_limits: ''
power_frequency_turbo_smt_numa_controls: ''
profilers_and_agents: []
run_order_and_randomization: ''
raw_result_artifact: ''
```

Container quota/cpuset, NUMA placement, security mitigations, JDK build, and profiler can all
change the result. “Same instance type” is insufficient provenance.

## Diagnostic trees

### Implausibly fast or flat across input sizes

```text
result unobserved / input constant / work hoisted / loop partly eliminated
  -> return/consume, vary state, inspect compilation, add positive work control
wrong operations-per-invocation denominator
  -> compare raw batch time and annotation arithmetic
timer/harness floor dominates
  -> enlarge legitimate work batch and test scaling without changing semantics
```

### Forks form separate clusters

```text
different compilation/type profiles/deoptimization
  -> compilation/JFR/assembly evidence per fork
host placement/frequency/NUMA/noisy neighbor
  -> OS counters and controlled blocks
GC/heap lifecycle differs
  -> allocation/GC/occupancy evidence
unordered workload or mutable fixture drift
  -> seed/order/state audit
```

Do not average clusters away before explaining them.

### Allocation metric surprises

```text
zero/near zero
  -> escape/scalar replacement, rounding, denominator, profiler support
larger than expected
  -> boxing, copies, exception/logging, fixture leakage, compiler path
time improves but allocation worsens
  -> decide using CPU/GC/live-set/production impact; neither metric dominates universally
```

### Profiler changes the winner

```text
profiler overhead interacts with variant
  -> unprofiled decision run plus separate diagnostic run
different compilation or event engine
  -> compare compilation/environment and profiler configuration
insufficient samples or symbol quality
  -> adequacy/loss/unknown-frame validation
```

## Publishing claim

Use the fields relevant to the reported result. A local mechanism claim need not promise
production impact or another benchmark layer; unresolved evidence can support an explicitly
inconclusive conclusion. For system-impact claims, include external validation or mark it pending.

```text
Under [JDK/JMH/hardware/OS/JVM flags], for [input/state/thread topology] and boundary
[included work], candidate changed [metric/unit] by [effect interval] versus baseline across
[independent units/blocks]. The practical threshold was [threshold]. Controls [list] behaved as
expected. This supports [narrow decision], not [load/queueing/GC/retention/etc.]. Next-layer
validation [result or pending].
```

For automation, hand raw results, provenance, experimental-unit identity, thresholds,
inconclusive behavior, retry budget, and baseline governance to [CI regressions](../performance-regression-ci/guide.md).

## Review cases

These are reproducible review inputs, not executed agent evaluations:

- A Scope.Thread fixture stores a reference to a static mutable map and claims isolation.
  Require an alias/state-topology audit; fail if distinct fixture instances prove no contention.
- A benchmark returns a CompletableFuture from an executor and claims completion latency.
  Identify dispatch-only timing and outstanding-task lifecycle; fail if Blackhole alone is
  offered as a completion barrier.
- Separate Param values each select one implementation, but production mixes three receivers.
  Require a mixed-call-site case or a bounded specialization claim; fail if separate trials
  are treated as equivalent to the production mix.
- SingleShotTime with a fresh fork is presented as JVM launch-to-readiness time.
  Identify excluded phases and propose an external measurement; fail if the mode alone proves it.

## Authoritative references

- [OpenJDK JMH repository](https://github.com/openjdk/jmh)
- [JMH samples](https://github.com/openjdk/jmh/tree/master/jmh-samples/src/main/java/org/openjdk/jmh/samples)
- [JMH annotation APIs](https://javadoc.io/doc/org.openjdk.jmh/jmh-core/latest/org/openjdk/jmh/annotations/package-summary.html)
- [JMH 1.37 `Level` warnings](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/annotations/Level.java)
- [JMH statistics implementation](https://github.com/openjdk/jmh/tree/master/jmh-core/src/main/java/org/openjdk/jmh/util)
- [JMH 1.37 scope contract](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/annotations/Scope.java)
- [JMH 1.37 per-invocation setup sample](https://github.com/openjdk/jmh/blob/1.37/jmh-samples/src/main/java/org/openjdk/jmh/samples/JMHSample_38_PerInvokeSetup.java)
- [JMH 1.37 GC profiler](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/profile/GCProfiler.java)
  — iteration snapshot windows and operation normalization.
- [JMH 1.37 Param contract](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/annotations/Param.java)
  — trial parameterization rather than a per-invocation input distribution.
- [JMH 1.37 batch-size sample](https://github.com/openjdk/jmh/blob/1.37/jmh-samples/src/main/java/org/openjdk/jmh/samples/JMHSample_26_BatchSize.java)
  — fixed-count mutation and single-shot batch units.
- [JMH 1.37 operations-per-invocation contract](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/annotations/OperationsPerInvocation.java)
- [JMH 1.37 generated measurement loops](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/generators/core/BenchmarkGenerator.java)
  — batch/operation normalization and the observation boundary of sample-time results.
