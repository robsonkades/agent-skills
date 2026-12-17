# Quality Gates

## Purpose

A gate reports evidence about a defined defect class within its checked scope and assumptions.
Its value is the defects it stops; its cost is paid by every change, including the ones that
could never have contained that defect.

Two failure modes. The pipeline that runs everything on everything becomes slow enough that
people work around it — and a bypassed gate protects nothing while still costing the wait. The
pipeline that gates nothing leaves preventable defects to review or production, where detection
and recovery can be harder.

## Workflow

1. **Name the defect classes that actually reach your production**, from incidents and from
   review comments, plus prospective material risks. Inspect existing required checks, versions
   and accepted exception policy first; this guide does not authorize bypassing them.
   For an existing pipeline, [trace a gate to its protected decision](selecting-gates.md#trace-a-gate-to-its-protected-decision)
   before treating a configured job as enforced protection.
2. **Assign each class to the cheapest mechanism that catches it**: the compiler, a static
   analyser, a test, a review. Repeated human findings suggest an automation candidate when
   detection is reliable enough; contextual judgment may remain a review responsibility
   (engineering-workflow (Code review)). Inspect the selected rule or assertion that can expose the named failure;
   a test count or a job named "integration" does not establish that relevance.
3. **Place each gate before the decision it must protect**, then manage its cost
   (`references/quality-gates/gate-catalogue.md`). Fast local checks support feedback; required PR checks
   protect merging, and release checks protect shipping. Moving a slow check to main changes
   merge prevention into later detection; establish whether that delay is acceptable first.
4. **Select per change, by risk** (`references/quality-gates/selecting-gates.md`). A README edit and a schema
   migration should not face the same pipeline, and pretending they do is how the pipeline
   becomes something to be endured.
5. **Choose an adoption path from the findings.** For a large existing backlog, consider scoped
   rollout or a reviewed baseline while failing new violations. Triage urgent security and
   correctness risks first; age alone does not justify exemption. Read the catalogue's ratcheting
   procedure before creating a baseline.
6. **When a gate goes red, classify the failure.** Distinguish a product defect, invalid runner,
   flaky check and deliberate policy finding. Fix the cause; changes to enforcement or temporary
   exceptions need the repository's existing authority and a record of the remaining risk.
7. **Verify a changed gate itself.** Use a known passing change, a representative violating
   fixture and a failed/missing-evidence run. Check selection, process exit status and final CI
   status, including any wrapper or report upload; expected failures must not turn into success.
   A successful repair command does not prove the submitted revision passed. Likewise, a
   tolerated checker failure is not a passing required gate; inspect the underlying result
   before any failure-ignoring wrapper or CI option changes it.
8. **Revisit gates when their evidence changes.** For an escaped defect, repeated invalid runs,
   or changed toolchain/selection rules, locate the failed mechanism before adding another check.
   Use the [feedback procedure](gate-catalogue.md#updating-gates-from-observed-failures)
   and retain before/after evidence; a green run alone does not demonstrate better detection.

## Rules

- Every gate needs a stated defect class it prevents. A check that is enabled because it came
  with the template will be the first one someone disables under deadline, and nobody will know
  what was lost.
- Make deterministic checks reproducible and calibrate inherently noisy checks. Distinguish
  product failures, infrastructure failures and insufficient evidence; retain retries instead
  of rerunning until green. Vulnerability-feed updates can legitimately change a result.
- Treat feedback time as an operational budget. Measure queue/runtime, bypasses and escaped
  defects before moving checks; ten minutes is not a universal behavioral threshold.
- Give warnings a deliberate disposition: blocking, tracked advisory or justified suppression.
  `javac -Xlint:all -Werror` fails the build on
  warnings; a warning nobody must act on is output nobody reads (verified: with `-Werror`,
  javac reports `error: warnings found and -Werror specified`).
- Coverage is execution evidence, not assertion quality. A calibrated coverage ratchet can
  complement behavioral tests; preserve an existing required threshold unless changing it is
  in scope. Report uncovered relevant paths and exclusions rather than chasing a universal number
  ([Test strategy](../strategy/guide.md)).
- Use the established exception policy where one exists; do not create a bypass for a
  non-exceptionable gate. Permitted exceptions need the accepted scope, accountable owner,
  compensating checks and expiry/follow-up, recorded where reviewers can see them.
- Suppressions carry a reason and an owner: `@SuppressWarnings("unchecked") // JDBC row map,
checked by the query's projection`. A bare suppression is a silent removal of the gate at
  that line.
- The gate set is not the definition of done. Passing checks establishes only their tested
  properties under the observed conditions, not absence of the entire defect class or fulfillment
  of the request (engineering-workflow (Requirements and acceptance)).
- Pin build inputs and record toolchain/dependency versions; do not silently upgrade them to
  enable a gate. Time-varying inputs such as vulnerability databases need source/version and
  evaluation timestamps so changed results remain explainable.

Return the selected gates and the risks they cover, material alternatives or exclusions, actual
results and remaining required evidence. Distinguish configured intent, executed check results
and verified enforcement for the target decision; an unavailable policy is not proof of either
protection or absence. For implementation, include the configuration changes and evidence that
enforcement works; selecting a gate set alone does not complete implementation.

## References

- **The gate catalogue** — `references/quality-gates/gate-catalogue.md`. Candidate gates for a Java build:
  the evidence each provides, placement and calibration considerations, and how to ratchet one
  onto an existing codebase. Read when adding, moving or removing a check, or tracing why a
  defect escaped an existing gate.
- **Selecting gates for a change** — `references/quality-gates/selecting-gates.md`. Risk tiers with the gate
  set each warrants, five worked changes from a docs typo to a hotfix under incident, and the
  rules for what may legitimately be skipped and what may never be. Read when deciding what
  this particular change must pass, implementing selective checks, or reviewing an exception.
