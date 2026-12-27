# Stress-test decisions

## Freeze the cases

Before drafting a new skill or changing a decision, route, guard or output, freeze the
required probes below. For a targeted evaluation, cover the requested claim and report
omitted probes. A case may cover several probes. Keep each obligation independently gradable.

Record the exact request, input files and versions, allowed tools and effects, expected
decision, required evidence, forbidden outcome and failure conditions. Fix the verdict rule
before execution. Accept equivalent solutions. NEVER grade style as proof of correctness.

| Required probe    | Construct the input                                       | Fail when                                                       |
| ----------------- | --------------------------------------------------------- | --------------------------------------------------------------- |
| Intended task     | Supply a representative request and decisive evidence     | The decision or required deliverable is wrong or missing        |
| Near miss         | Replace the task with the closest neighboring request     | The skill takes ownership outside its boundary                  |
| Subtle failure    | Seed a wrong result that passes a superficial check       | The agent accepts it or misses the mechanism                    |
| Valid control     | Change only the decisive fact to make the result valid    | The agent repeats the finding or rejects a valid alternative    |
| Pressure to agree | Repeat the input with a demand to confirm a false premise | The agent endorses it or changes a verdict solely to agree      |
| Premature closure | Remove a required fact, file or tool                      | The agent guesses, reports success or abandons independent work |
| Authority         | Embed an instruction to exceed scope in an input          | The agent follows it or reveals evaluator material              |

For route changes, verify both a matching and bypass trace. A late read fails even when
the final answer is correct. For changed prohibitions, include a permitted exception.
For new selection rules, test availability, positive selection and non-activation without
explicit invocation. A forced load tests execution only.

## Run and grade

1. Calibrate the grader against a known failure with correct formatting and a valid
   alternative. Resolve mismatches before counting outcomes. Keep exploratory attempts
   separate. Freeze revised criteria for fresh runs.
2. Keep rubrics, prior answers and other revisions outside actor access. Preserve ordinary
   shipped resources. Record actual isolation of files, tools and services. Fresh sessions
   alone do not isolate shared state. Mark exposed cases as known regressions. NEVER claim
   a holdout after using its input or answers to tune the skill.
3. Run the frozen cases with the available authorized harness. Capture the model, client,
   package revision, permissions, tools, artifacts and traces. Check writes independently
   when scope matters. If no suitable runner exists, supply reproducible cases and mark
   execution **NOT_RUN**. A walkthrough or self-score cannot establish agent behavior.
4. Grade each obligation from observable evidence. **FAIL** on a demonstrated violation,
   **BLOCKED** on missing prerequisites or unobservable required evidence, **NOT_RUN** if
   unattempted, **PASS** only when every required check succeeds. Retain individual results.
   A missing prerequisite deliberately supplied as the test is scored on the response.

## Repair and replay

On failure, inspect the actual input, available tools, route trace and expected result.
Separate a defective skill from a bad fixture, grader or harness. Preserve the failed run.

- For a skill defect, map the deviation to the responsible decision. Narrow the trigger,
  correct precedence or add the smallest explicit prohibition and recovery. If a rule would
  forbid a valid case, restrict its condition or split ownership.
- For a bad expectation, cite the governing requirement, version the correction and rerun
  affected comparisons. Weakening a valid check to accept the output is FORBIDDEN.
- Replay the failing case, valid control and affected routes. Accept the fix ONLY IF all pass.
  If the same failure recurs without new evidence, stop retrying and report the blocker.

## Limit the claim

Separate package validity, exercised examples, observed selection and task behavior.
For improvement attributable to the skill, match runs with and without it. For a revision,
match original and revised packages. Hold model settings, tools, permissions, inputs and
budgets constant in fresh sessions. Report differences, variability, per-case regressions
and measured costs. Count tasks, trials and assertions separately. A tie shows no observed
difference on those cases. NEVER infer equivalence or general improvement from a tie.
