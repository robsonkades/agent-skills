# Decide whether the change worked

## Predeclare the decision

Define the outcome, direction, unit, affected population, correctness oracle,
minimum useful effect and guardrail limits before inspecting the candidate result.
Use the request, SLO, budget or a justified decision threshold. If none exists,
report the measured contrast and request the missing decision boundary before
acceptance. NEVER invent a universal percent gain, noise band or duration.

Write down the current revision, candidate, one changed mechanism, predicted
signal and what would falsify it. Split independent changes. When factors must
change together, name the bundle and limit attribution to it.

## Reproduce comparable work

1. Find the actual build, launcher, load driver and data fixture. Record exact
   commands, inputs, seeds, revisions, JDK, flags, CPU/memory limits, collector,
   topology, agents and environment. Redact credentials. Label unresolved
   placeholders and commands that have not run.
2. Match operation mix, payloads, concurrency, arrival process, cache state,
   lifecycle and dependency health. Separate cold, ramp and warm conditions.
   After a restart include a restarted control. Check shared-resource interference
   between canary and control.
3. Pick an independent experimental unit such as a fresh JVM fork or deployment
   trial. Block on host or time and randomize order where feasible. Plan repetitions
   and the stopping rule from pilot variance and desired precision. Retain failures,
   timeouts, exclusions and per-trial results. Never cherry-pick the best run.
4. Establish a common clock and equal measurement windows. Compare unprofiled
   outcomes and use matched instrumented runs to check the mechanism. If profiling
   changes the outcome materially, lower overhead or limit the claim.
5. Recheck correctness, completed useful work and the original path after the
   intervention. Stop and roll back the authorized experiment on a safety or
   correctness breach. Check for shifted cost, including RSS and GC CPU.

## Validate latency and load

- For external arrivals compare scheduled starts, actual starts, start delay,
  drops and terminal outcomes. A closed client that waits for a response before
  issuing more work can hide stalls under open demand. Check generator saturation.
  Do not infer coordinated omission from a large maximum or a high percentile alone.
- Keep successes, errors, retries, cancellations, timeouts and in-flight work
  visible. Faster successful requests can coincide with more dropped work.
  Match the offered rate and verify achieved goodput.
- Recompute percentiles from raw samples or compatible merged histograms. Check
  bucket resolution, counts and stability of the tail. NEVER average per-pod p99s,
  add stage percentiles or subtract a GC percentile from endpoint p99.
- Follow individual slow requests through waits and overlaps. Compare controls
  of the same class and load. Test whether a pause or blocked worker leaves a
  queue that outlasts the event.
- Normalize CPU seconds and allocated bytes by comparable work. Preserve totals.
  Record post-GC occupancy and peak RSS/cgroup charge over the relevant lifecycle.

## Evaluate the contrast

For a lower-is-better metric use `baseline - candidate` for improvement. Reverse
the subtraction for higher-is-better metrics. Report both absolute endpoints,
units and treatment contrast. Give relative change only with a meaningful nonzero
baseline. Check the guardrails independently.

Estimate uncertainty from the actual design, for example by resampling paired
trial differences across independent blocks. One run with many requests or one
fork with many iterations cannot estimate between-run variation. Compare the
contrast interval to the useful-effect threshold. Two separate error bars do
not establish the uncertainty of their difference.

| Evidence                                                                                      | Verdict                                    |
| --------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Current outcome already meets the objective with appropriate margin                           | `NO_CHANGE`                                |
| Mechanism established, no intervention requested or justified                                 | `DIAGNOSED`                                |
| Justified change has no completed comparison yet                                              | `PROPOSED`                                 |
| Required data, access or representative workload missing                                      | `BLOCKED` with the missing check           |
| Invalid comparison, unresolved guardrail, conflicting signals or interval straddles threshold | `INCONCLUSIVE` with the next discriminator |
| Correctness or guardrail violation, or credible upper bound below required gain               | `REJECTED` with rollback action            |
| Credible lower bound clears the threshold under valid conditions and all guardrails pass      | `VERIFIED` at that scope only              |

A safety violation overrides a gain. Separate the measured treatment effect from
the mechanism explanation. If the target stack did not move as predicted, reopen
attribution. A local JMH win cannot verify a service outcome.

For CI, fail closed on missing cases, incompatible baselines or changed units.
Calibrate rerun and regression thresholds with repeated unchanged builds and
known injected regressions. Preserve raw artifacts and baseline provenance.
Never promote a failed or inconclusive candidate as the new baseline.
