# Adopt or review one standard

1. Locate the binding clause, ADR or contract. Record version, effective date, scope and
   decision authority. Verify the named edition if conformance is claimed. A summary,
   repeated practice or proposed amendment cannot establish an obligation.
2. Write one falsifiable rule per independently failing outcome. Split acceptance from
   completion, recovery time from data loss, and normal from degraded operation when the
   obligations differ. Preserve mandatory scenarios even when priorities change.
3. Define which subjects must be examined, allowed exclusions and how to detect missing
   inputs. For a metric, pin units, start/end events, workload, window, statistic, minimum
   sample size and treatment of failures. For a structural rule, pin edge direction,
   graph type and allowed targets. NEVER invent a threshold.
4. Apply the authorized severity and action point. Preserve a remediation deadline as
   such. An obligation to repair in 14 days does not itself forbid introduction today.
   Mark a new severity or interpretation **PROPOSED** until authorized.
5. Attach a check, failure response, accountable owner and reconsideration signal.
   Reject adoption as an enforced standard if any of these is missing. Record the
   gap, its impact and the next verification. Keep an existing obligation in force.

## Severity and evidence

| Tier         | Observed violation                                                                      | Missing, stale or unusable evidence                                |
| ------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `HARD BLOCK` | Stop the named merge, release or transition unless the exact failure has a valid waiver | Withhold clearance until verified                                  |
| `WARN`       | Report the affected subject, owner and corrective action or dated reassessment          | Report the gap and assign follow-up without inventing a hard block |
| `ADVISORY`   | Give the evidence and smallest useful improvement                                       | Limit the claim and identify what could settle it                  |

A hard block requires a binding prohibition or required prerequisite with a defined
action point. Use WARN for an authorized nonblocking response and ADVISORY for a
recommendation. If the policy leaves the consequence ambiguous, surface the ambiguity.
Do not demote a mandatory control to get a green build.

## Minimum standard

```text
ID / policy source / authority / effective scope
Required behavior / observable violation / exclusions
Population / threshold or predicate / evidence freshness
Check command or residual rubric / CI stage or cadence
Severity / action on failure or absent evidence / owner
Waivable? / authorized role / revisit trigger
```

Example proposal for an accepted boundary rule. Block a new production import from
`orders.domain` to `persistence` on the candidate PR. Compare exact edges against the
protected baseline. Require both module outputs and fail the coverage check if either
is missing. Route violations to the module owner. Obtain the policy's waiver eligibility
before recognizing any exception. This checks only the declared import graph.
