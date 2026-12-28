# Detect and close drift

Use a baseline **ONLY IF** the policy permits existing violations. Protect it from
candidate edits. Never add a new failure to the baseline to earn a passing check.

## Compare equivalent evidence

1. Pin rule, tool version, source sets, exclusions and counting unit on both revisions.
   Include all expected outputs. If scope changed, reconstruct both sets on comparable
   inputs or mark the affected delta inconclusive.
2. Use stable violation identities, for example `[rule, origin, dependencyTarget]`.
   Retain a source location for remediation. A line shift alone need not create drift.
   Where the rule counts individual call sites, include the member or site identity.
3. Compare raw findings before waivers. Treat recurrences of resolved findings as new
   once the authorized baseline has removed them. Keep deletion of a module separate
   from loss of observation.

```text
new        = current − baseline
existing   = current ∩ baseline
resolved   = baseline − current     only over verified common coverage
unobserved = subjects with unmatched inputs or missing coverage
```

| Binding policy       | Failing condition                                             |
| -------------------- | ------------------------------------------------------------- |
| Absolute prohibition | Any current forbidden identity                                |
| No new violations    | At least one new identity, including a same-count replacement |
| Count ceiling        | Count above the authorized maximum using its specified unit   |
| Reduction deadline   | Remaining comparable debt exceeds the target when due         |

A stable count cannot distinguish the first two policies. A no-new rule alone sets no
repayment deadline. Never infer permission to keep current violations from a count alone.

## Close the finding

- Target the smallest responsible import, dependency, contract or rule defect. If the
  guard is wrong, reproduce its false result before correcting it. Retain the original
  obligation. Escalate design work separately.
- Verify an unchanged baseline, a pure addition, a same-count swap, a missing output
  and a resolved violation that returns. Confirm the recorded identity and gate response.
- For staged remediation require an owner, measurable checkpoint, remaining exposure
  and next check. A debt ticket cannot authorize a breach.
- Update a protected baseline only through the accepted change path with the exact diff,
  rationale and validation. Report new, existing, resolved, unobserved and waived separately.
