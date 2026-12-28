# Commits and pull requests

## Select one reversible outcome

Group implementation, proof and necessary documentation or generated artifacts for a single
behavior. Split independently useful changes when each intermediate candidate builds, passes
its checks and can be reverted safely. Keep coupled producer and consumer work together if
splitting would break a supported state. For ordered PRs identify base, dependency, rollout
order and the signal allowing the next step. NEVER bury cleanup or a contract break.

## Check the candidate

1. Confirm the authorized endpoint, target branch, base and current head. Inspect status,
   staged, unstaged and untracked content against the starting state. A PR draft confers
   no permission to stage, commit, push, open, merge or rewrite history.
2. If staging is authorized, select explicit paths or hunks. NEVER stage unrelated work
   or reset another contributor's index. If overlapping hunks or pre-staged content cannot
   be isolated safely, pause that Git operation and explain the collision.
3. For a commit inspect `git diff --cached` and `git diff --cached --check`. Verify that
   the selected snapshot includes its dependencies and passes independently of unstaged
   changes. Use an isolated snapshot when necessary or mark the gap. For a PR inspect
   the full base-to-head contribution and confirm the checks cover that exact head.
4. After hooks, generation, rebase or a new commit, compare the actual result with the
   intended candidate. Repeat invalidated checks. Confirm the resulting revision and
   remaining worktree changes. NEVER bypass hooks or claim remote checks from local results.

## PR body

Use the repository template when present. Fill applicable fields with evidence.

```text
Outcome — observable change, reason and explicit exclusion
Scope — affected paths or contracts, dependencies and review order
Proof — candidate, commands, results, edge case and missing checks
Rollout — failure signal, stop condition, rollback or data repair
Review focus — consequential trade-off or unresolved decision
```

Separate draft, submitted, merged and deployed states. Report a URL or revision ONLY IF
observed. If publication has an unknown outcome, reconcile it before retrying.
