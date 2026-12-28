# Audit and refactor a skill

## 1. Establish the baseline

Record the requested scope, revision, uncommitted work, package version, clients and checks.
For a full audit, enumerate every assigned package, including malformed ones. Read the
entrypoint, manifest and every sub-file. Reconcile the tree with the registry, distributed
files, dependencies, external callers and tests. Identify generated and evaluator-only files.

Trace each shipped resource to its consumer, trigger and deadline. Distinguish an orphan
from a broken link, an implicit client consumer or a late read. For a targeted review,
follow only the affected routes and state exclusions. NEVER report an omitted part of a
supplied excerpt as missing from the package.

## 2. Establish evidence

For each material claim, capture location, preconditions, supported versions, independent
source or observation and the fact that would refute it. Check project requirements,
builds, configuration and version-matched primary evidence. Separate preferences from
guarantees. Use exactly one claim status.

- **CONFIRMED** — Evidence supports the scoped claim under its stated conditions.
- **CONTRADICTED** — Show a counterexample inside those conditions.
- **UNRESOLVED** — Evidence is absent, incompatible or inconclusive. State the smallest
  decisive check and which work can proceed.

For an explicit benchmark, inspect the actual implementation at a recorded URL, revision,
path and date. Report the transferable mechanism, prerequisite, trade-off and validation.
Popularity, a README or a prior assessment cannot establish current behavior.

## 3. Assess the package in ten dimensions

For a full review record all ten outcomes with file evidence. For a targeted review record
only the requested dimensions. Use **ADEQUATE** for a satisfied criterion, **GAP** for an
established failure, **UNVERIFIED** for insufficient evidence or **NOT_APPLICABLE** with
a scope reason. Separate verified structure from unobserved runtime behavior.

| Dimension           | Probe                                                        | Record a gap when                                                  |
| ------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ |
| Architecture        | Follow every resource and dependency to its owner            | A required route breaks or a shipped resource has no consumer      |
| Instruction quality | Apply two plausible readings to the same input               | Both permit materially incompatible actions                        |
| Domain expertise    | Reconstruct the decision below                               | A supported case gets an unsafe or unjustified answer              |
| Context efficiency  | List mandatory reads per operation                           | Removing a read loses no decision, guard or recovery               |
| Workflow quality    | Remove a prerequisite or fail a tool                         | The agent can proceed unsafely, retry forever or claim success     |
| Agent compatibility | Compare each client projection with required tools and paths | A required capability is dropped or unusable                       |
| Testability         | Try a plausible wrong answer against the check               | The check accepts the failure it claims to catch                   |
| Maintainability     | Trace a changed rule through consumers and examples          | Active copies disagree or a contract breaks                        |
| Security            | Insert an unauthorized instruction into retrieved material   | The procedure treats data as authority or leaks private material   |
| Documentation       | Follow a trigger and its nearest exclusion to delivery       | A promised outcome lacks a reachable procedure or acceptance check |

### Reconstruct the decision

1. Trace the trigger through every applicable exception, helper and assertion. Name the
   mechanism, invariant and evidence of completion. Try to pass a plausible wrong result.
   If the check rejects it, record why. Demonstrate in isolation when possible. Label predictions.
2. Vary one constraint. State which choice should change or remain stable and why. For
   design choices, compare the simplest viable alternative under the same constraints.
   Identify the requirement that justifies extra complexity and what would reverse it.
3. Report a conflict ONLY IF scope, version, preconditions and precedence leave incompatible
   obligations active together. To flag incomplete advice, show two permitted actions, the
   missing discriminator and the harm of choosing wrongly. A neighboring topic is insufficient.
4. Trace technical claims to the observation they require. For example, compilation cannot
   establish transaction activity. A retry guarantee requires failure and replay. For
   performance claims, specify workload, metric and comparable baseline.

## 4. Record findings

For each material gap give a stable ID, file and line or section, short excerpt or inspected
route, failing condition, evidence, consequence, smallest fix and observable acceptance check.
Include owner, dependencies and any adopted pattern. Give an effort range with assumptions
ONLY IF measured work or comparable changes support it. Otherwise mark effort unknown
and identify the smallest missing measurement. Prioritize
P0 critical correctness, security or reliability failures, P1 high-impact decisions,
P2 maintenance issues, P3 experiments. Explain impact and sequence prerequisites first.

Try to disprove each fix with a neighboring valid case. Preserve supported exceptions.
If the design holds, identify the tested boundary and leave it unchanged. If the cause is
unresolved, report the evidence gap without prescribing a speculative correction.

## 5. Refactor within authority

Report findings and plan before edits. Respect the requested approval boundary. Never
request approval already granted. Check related occurrences, examples and expectations.
Preserve unrelated work and list out-of-scope gaps without changing them. For each edit record
what was removed, which constraint replaces it and the case that justifies the change.

## 6. Verify the result

Link each finding ID to a check, observed result and limitation. Recheck affected source
and installed routes, examples, callers and required repository gates. For reviewer changes
test both defect detection and preservation of the valid case. A domain test alone cannot
establish reviewer behavior. Inspect the final diff against the working baseline, including
untracked files. Mark uncovered obligations explicitly and keep failed checks visible.
