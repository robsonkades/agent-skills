# Verification

## Readiness

Before acting, match each requested outcome, negative constraint and material risk to a
check capable of disproving it. Confirm prerequisites, intended target, permitted effects
and applicable repository gates. Hold only dependent steps when a prerequisite is absent.
A named reviewer, planned check or approval is never proof of execution.

| Change                | Minimum relevant proof in addition to required repository checks                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text or metadata      | Inspect rendered or consumed value and affected links, schema or packaging as applicable                                                                  |
| Behavior              | Exercise the changed branch and a boundary or failure case. Check forbidden side effects. Build affected artifacts when compilation or packaging matters. |
| Defect                | Preserve the original failing signal or isolation evidence. Repeat the discriminator after the fix and check a neighbor.                                  |
| Boundary or migration | Check supported version combinations, partial failure and recovery against representative safe inputs. Report any untested transition.                    |

## Run and inspect

1. Establish candidate identity, including dirty inputs, generated files and dependencies.
   Determine what the command selects. Rebuild stale dependencies before testing consumers.
2. Run the narrow discriminator first, then affected integration, build and repository gates.
   Inspect output for the expected target, cases executed, failures, skips and final exit
   status. For asynchronous checks confirm the finished job and revision.
3. Zero matching tests, an excluded path, a successful wrapper hiding failure, or a pass on
   stale inputs gives no proof for the missing target. Correct selection or report the gap.
   Disclose cached results and their input match. A static inspection proves only static claims.
4. On an unexpected failure enter debugging. Preserve the original result across retries.
   Compare a clean baseline if safe before calling it pre-existing. NEVER delete, skip,
   weaken or rewrite a valid check to get a pass. A blocked gate stays visible even if
   a narrower check passes.

## Agent discipline

Inspect the final scope against the initial state and the requested comparison. In a Git
worktree examine `git status --short --untracked-files=all`, `git diff` and
`git diff --cached`. Read new files separately. Inspect branch commits too if in scope.
Check for accidental omissions, formatting churn, generated drift, confidential data,
contract changes and unrequested behavior. Compare against pre-existing hunks before
attributing or removing anything. Whitespace checks alone cannot establish correctness.

If the candidate changed after testing, identify invalidated results, rerun those gates
and inspect the final diff again. For each acceptance condition link the actual observation
to that candidate. Report remaining gaps without converting them into passes.

## Implementation evidence

- Exact changed paths and purpose, including generated or new files. Identify exclusions.
- Outcome → check or exact command run → observed result, including relevant case counts,
  edge behavior, skips and which candidate was checked. Redact sensitive arguments.
- Diff inspected and scope confirmed, or gap. State what failed or was untested, why,
  remaining risk or trade-off, and the smallest next check or decision.
