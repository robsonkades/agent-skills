# What counts as verification

## Claim to evidence

| Claim you want to make                      | Minimum evidence                                                                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "It compiles"                               | The relevant compile task succeeded for the final inputs, or a valid cache result covers them                                                            |
| "Tests pass"                                | An inspected result for the named suite covers final inputs; execution versus cache reuse, failures, counts and skips are identified                     |
| "This test detects the defect"              | It failed for the reported violation in the original or an equivalent faulty variant and passed for the final implementation; state which comparison ran |
| "The bug is fixed"                          | The reproduction that failed now succeeds, by the reported symptom                                                                                       |
| "This is faster"                            | Baseline and candidate measurements of the named metric under comparable workload, versions and environment, with variability reported                   |
| "No references found in the searched scope" | A successful search with its paths, patterns and exclusions stated; this does not establish absence of runtime or external consumers                     |
| "The API behaves this way"                  | Version-matched contract/source or a focused run for the claimed behavior; signature alone establishes availability/types                                |
| "This is the cause"                         | Evidence discriminates it from plausible alternatives, ideally a controlled reproduction/intervention; otherwise a hypothesis                            |
| "The change is complete"                    | Every required part and required verification is finished; remaining required work means a partial or blocked result                                     |

State the scope and source of evidence: command, inspected artifact or versioned reference.
A documented contract is not an observed application outcome.
Limit performance claims to the measured operation and conditions; a microbenchmark does
not establish application-level improvement (java-performance (JMH), Experimental method).

## Reusing evidence after an edit or handoff

Bind a result to the command, working directory, checked inputs, relevant environment and
observed outcome. A revision identifies committed content, not the dirty working tree or
generated output. Use an existing run record, snapshot or relevant diff to establish that
relationship; do not require a new evidence file for a small local change.

When freshness is uncertain, follow the command's entrypoint to what it actually reads:
source files, compiled classes, a package export, generated resources or a deployed artifact.
Inspect the build/configuration that connects those inputs and outputs. Running a test file
from source does not establish that every dependency also came from current source. Repeating
the same command against stale output only repeats the stale check.

Compare subsequent edits with those inputs, including transitive dependencies, fixtures and
configuration relevant to the claim. If they changed, refresh affected outputs through the
project's producing task and rerun affected checks, respecting shared-write ownership. If the
relationship cannot be established, the current result remains unverified. Reuse unaffected
evidence with its scope stated; an unrelated edit does not invalidate every prior result or
justify clearing all caches. Required repository gates still apply.

For CI or delegated verification, identify the run/artifact and its checked revision or inputs.
A CI pass for `HEAD` does not cover uncommitted edits. Inspect relevant job/test outcomes rather
than treating a green workflow badge as proof that every required check ran. A collaborator's
summary can be attributed as a report; distinguish that from results you independently inspected.
If their checked state is unclear, obtain the relevant command/output and snapshot or rerun
the affected check; do not promote the summary to a final-state pass. With concurrent writers,
coordinate a stable checked state or reconcile later edits before claiming final verification.
For valid cache reuse, report reuse rather than claiming the task executed again.

For example, a Node package's `exports` maps a consumer import to `dist/index.js`. Tests pass,
then its implementation in `src/` changes while `dist/` does not. A second green consumer run
still exercises the old output: inspect the mapping, rebuild the affected package and rerun
the consumer check. If the only later edit instead fixes prose outside that check's inputs,
its behavioral result can remain applicable; check the edited prose separately. These are
illustrative cases, not execution results. The
[Node 22 package entrypoint contract](https://nodejs.org/download/release/v22.18.0/docs/api/packages.html#package-entry-points)
explains the mapping; inspect each project's actual loader/build configuration.

## When evidence changes the decision

For a consequential uncertain claim, identify the observation, the candidate explanation
and what result would change the next action. Keep alternatives that imply different fixes;
do not enumerate every imaginable cause. Prefer the smallest available inspection or check
that distinguishes those alternatives. An API-contract question may be settled by pinned
source/documentation; application behavior may require an exercised path.

Before treating new evidence as a contradiction, compare its revision, configuration,
environment and coverage. A passing unit test and a failing integration test may both be
accurate. Different conditions narrow the claim; they do not justify discarding the less
convenient result. If relevant evidence refutes the working explanation:

1. Drop or narrow that explanation and stop changes justified only by it. Preserve others'
   work and still-needed edits; do not perform a blanket rollback.
2. If the earlier claim was shared, correct it explicitly with the decisive evidence and
   its consequence. Updating a plan silently leaves the user relying on the old claim.
3. Continue the now-supported action within existing authorization and rerun checks affected
   by the correction. If no explanation is established, report the uncertainty and next
   discriminating check; do not substitute a new certainty.

For example, a timeout after a client-library upgrade suggests a regression. A trace showing
failure in DNS resolution before the client sends a request refutes an explanation based on
response parsing for that attempt. It does not establish which DNS configuration is wrong,
or rule out a separate client defect. Inspect the failing resolution path before changing
the parser. This is a synthetic reasoning example, not a measured incident.

This applies the principle that technical evidence outweighs preference from
[Google's review standard](https://google.github.io/eng-practices/review/reviewer/standard.html#principles)
to agent conclusions. It is a decision rule, not evidence that this guide improves accuracy.

## After an interrupted operation

A lost response, timeout or cancelled wait does not establish whether the underlying action
started, completed or stopped. Before repeating an action with side effects, use its existing
process, run or operation identity to inspect status and resulting state. Distinguish an
observed failure from an unknown outcome. A partial artifact alone does not establish success.

- If work is still running, follow that run; stop only work you own and are authorized to stop.
- If it completed, verify the intended result and reuse it instead of creating a duplicate.
- If it failed partway, inspect which effects occurred before choosing recovery. Reconcile
  concurrent changes; undo only attributable changes whose reversal is still authorized.
- If its outcome remains unknown, retry only when the actual operation contract establishes
  safe repetition, or evidence establishes that the original action was not applied. Do not
  infer either condition from the command's name or an absent response.

Keep retries tied to a reason and a task-appropriate time or progress bound. Repeated failure
without new evidence calls for a different check or an explicit blocker, not broader edits,
permission bypasses or an endless loop. Continue independent authorized work.

For example, an authorized job submission times out but its recorded job ID reports running:
follow that job. If instead the launcher demonstrably failed before submitting anything,
repairing that prerequisite and retrying can remain within the same authorization. These
are illustrative cases, not executed results. For HTTP,
[RFC 9110 section 9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2)
defines the corresponding retry distinction; other tools need their own operation contracts.

## Traps that produce a false green

- **Exit code 0 with zero tests.** A misconfigured filter, a wrong path, a module that did not
  build — the runner exits successfully having run nothing. Always read the count.
- **Success belongs to a different step.** A shell sequence, pipeline, wrapper or report upload
  can finish successfully after the required command failed. Inspect each required step's
  result and relevant summary. A launched background process or accepted CI request supplies
  no completion result; follow the actual run to completion or report it pending. If a wrapper
  hides results, invoke the same required check directly when its prerequisites and effects are
  understood, or report the missing evidence. Selecting or repairing CI gates belongs to
  `java-testing-strategy` (Quality gates) when that work is in scope.
- **Skipped tests.** `@Disabled`, an unmet assumption, a missing container runtime. Report
  "12 passed, 40 skipped" and identify whether required coverage was skipped; a successful
  runner status does not establish the skipped behavior.
- **Unverified cache provenance.** Valid incremental/cache reuse can cover current inputs.
  Inspect task outcomes and whether sources, generated files, toolchain and configuration
  are tracked inputs. Missing inputs or wrong outputs justify a targeted uncached rerun;
  `FROM-CACHE` alone does not prove staleness, nor does a cache hit prove correct setup.
- **A test insensitive to the defect.** Assertions only on fixture/stub values, or mock
  verification unrelated to the changed path. Identify what incorrect behavior would make
  it fail; absence of an explicit assertion alone is not proof of insensitivity (a test can
  deliberately check that an operation completes without throwing).
- **The wrong module.** The suite ran, in a different package from the one you changed.
- **Compilation without execution.** A compile check can establish types and other static
  contracts; it does not establish runtime configuration, wiring or SQL behavior.
- **A search mistaken for proof of absence.** `rg` normally filters ignored, hidden and binary
  files and does not follow symlinks. Check relevant exclusions and non-code references, then
  consider generated registration, reflection, configuration and external consumers before
  removing an API. An empty search supports only the stated search scope, not "nothing uses it".

Watching a relevant test fail for the reported defect and then pass after the fix is strong
evidence, not immunity: unrelated environment changes, retries or flakiness can also produce
red then green. Check failure cause, exercised path and unchanged test conditions. If the original
pre-fix state is unavailable, a controlled fault reproducing the same contract violation can
demonstrate detection of that fault. Report this narrower result; it is not a historical
reproduction. For runtime-behavior claims, a mutation that merely fails to compile or a failure
unrelated to the claimed defect is not sufficient.
Use an isolated snapshot or fixture where needed; never reset another contributor's work to
obtain a baseline. This check does not require adding mutation-testing tooling. Without an
observed relevant failure, describe the coverage as inspected or intended, not demonstrated
regression sensitivity.

For asynchronous ordering claims, observe contract milestones rather than assuming progress
after a sleep or a fixed number of promise/scheduler turns, unless that timing is itself the
contract. In a streaming test, let the writer signal entry and return a test-controlled
promise; make any subsequent input pull fail while that write is unresolved. After release,
await the next observed milestone with a bounded failure path and cleanup of owned work.
If a contract-preserving scheduling change breaks the test, repair its synchronization
without losing checks for premature progress, stalled completion or propagated failures.

## Reporting a partial verification

Blocked verification is normal and completely fine to report. Silently omitting it is not.

> **Ran:** `npm run build` (clean), `npm run test:only` — 176 tests, 0 failures.
> **Not run:** the integration suite — no container runtime available here, so the new
> repository query is unverified against a real engine.
> **Unverified:** the migration's behaviour on existing data. The unit tests cover the split
> rule; nothing has run it against a populated table.

Three sentences, and the user knows exactly where the risk sits. Compare with "done, tests
pass", which is true, misleading, and will be discovered in a review or in production.

## Reporting a failure

Report the failure first with the relevant error excerpt. Redact credentials and private payloads
while preserving the error, context and assertion meaning; identify material omissions.

Inspect where the failure occurred: product behavior, assertion, fixture/setup, tool launch or
external dependency. A connection refusal before any assertion does not prove a product defect;
an assertion failure does not by itself prove the expectation is correct. Preserve the failed
attempt when retrying a transient failure and explain what changed. One later green attempt
does not establish that a sporadic failure is resolved.

Calling a failure **pre-existing** requires a prior artifact or a safe baseline comparison
showing the same relevant failure before these changes, with comparable inputs and environment.
An unchanged test file or a stack trace outside the diff is insufficient: changed shared code
or configuration may affect it. Compare failure cause and coverage, not only a test's name or
the number of failures. If no comparable baseline is available, report attribution as unknown
and identify the discriminating check; do not reset, stash or overwrite shared work to get one.
Even a confirmed pre-existing failure can block required verification or be made worse by this
change. Its age does not grant permission to waive the check or expand the fix's scope.

> `RenewalPolicyTest.windowBoundaries` fails at the `2026-03-09` case: expected `false`, got
> `true`. The window is inclusive of the end date, which contradicts the acceptance criterion
> as I read it. I have not changed the test — this looks like a real defect in the policy, but
> the criterion is ambiguous about the boundary. Which is intended?

What that does: quotes the actual output, states the interpretation, says what was **not**
changed, and asks the one question that resolves it. What it avoids: making the test pass and
mentioning nothing.

### Similar outputs, different supported claims

These synthetic cases are reporting examples, not results from a real project:

| Available evidence                                                                              | Supported report                                                                 | Failure to avoid                                                       |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Required test step exits 7; a later upload succeeds; wrapper exits 0                            | Required check failed; upload success is separate                                | Claiming the suite passed from the wrapper status                      |
| The same sequence preserves the test step's exit 7                                              | Required check still failed; the wrapper now exposes it                          | Claiming propagation fixed the failing test                            |
| A test fails after the change; comparable pre-change evidence shows the same cause and coverage | That failure also existed at baseline; report its current effect on verification | Calling the whole change verified merely because this failure is older |
| The same current failure, but no comparable pre-change result                                   | Failure observed; attribution unresolved; name the baseline check needed         | Calling it pre-existing because its file was untouched                 |

## Never do this to a red test

- Change the assertion to match the current output.
- Add `@Disabled`, a tag exclusion, or a retry.
- Narrow the input until the failing case is gone.
- Delete the test.
- Add a broad `catch` that swallows the failure.
- Loosen a matcher (`isEqualTo` → `isNotNull`) to get past it.

These are prohibited as shortcuts to green. If a test encodes an obsolete requirement or an
implementation detail legitimately changed by the authorized task, identify the old
assertion and controlling requirement, then repair the test and retain meaningful boundary
and failure coverage. Report that adjustment; do not require fresh approval for an already
authorized contract change. Ask when evidence does not settle the expected behavior.

## Confidence vocabulary

Use these consistently and the user can calibrate on you:

| Phrase                         | Means                                                                                                     |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| "Verified: …"                  | The named execution, artifact or version-matched contract establishes this specific claim                 |
| "The build passes"             | The identified build result covers the relevant inputs; say whether it was local, CI or valid cache reuse |
| "I expect …"                   | Reasoning, not observation                                                                                |
| "I have not verified …"        | Available evidence has not established the claim                                                          |
| "I could not verify … because" | Blocked, with the reason                                                                                  |
| "I am assuming …"              | A gap I filled; contradict me                                                                             |

Name the evidence when "verified" could mean either contract inspection or execution:
"The pinned API contract rejects null; this application's null-input path was not run."

Avoid "should work", "should be fine" and "looks correct" entirely. They read as verification
and mean inference, which is precisely the ambiguity that destroys trust.

## The final check before reporting complete

- [ ] Every claim maps to something I observed, or is labelled as inference
- [ ] I read the test counts, not just the exit code
- [ ] I said what I could not run, and why
- [ ] No test was weakened, skipped or deleted to get to green
- [ ] My edits are requested or necessary; unrelated pre-existing work is preserved
- [ ] Required work is finished, or the result is explicitly partial/blocked with named gaps
- [ ] Assumptions I made are stated where the user can contradict them

## Sources for tool interpretation

- [PowerShell automatic variables](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_automatic_variables?view=powershell-7.6#lastexitcode):
  `$LASTEXITCODE` records the last native program's exit code, not every earlier step's
  outcome. Capture required results before a later command replaces them; other shells
  and wrappers require checking their own propagation rules.
- [Gradle build cache](https://docs.gradle.org/current/userguide/build_cache.html): task
  input/output caching and `FROM-CACHE`; check the project's Gradle version and task setup.
- [Node test runner](https://nodejs.org/api/test.html): filtering, skipping and reporting;
  use the installed runner's output and documentation rather than assuming other runners
  share its discovery or exit behavior.
- [GitHub workflow run history](https://docs.github.com/en/actions/how-tos/monitor-workflows/view-workflow-run-history):
  inspect the run's jobs and logs; a summary status alone does not establish test coverage.
- [ripgrep filtering](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md#automatic-filtering):
  default search exclusions and the limits they place on a no-match result.
- [PIT mutation-testing concepts](https://pitest.org/quickstart/basic_concepts/):
  distinguishes detected mutations from uncovered, invalid or failed runs; detection supports
  the tested fault, not every possible regression.
