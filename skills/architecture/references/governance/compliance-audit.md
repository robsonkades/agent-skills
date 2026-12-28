# Audit compliance and drift

## Establish the comparison

1. Pin the requested boundary and candidate revision, artifact or environment. Locate the
   authoritative rules, current ADRs, effective cohorts, waiver records and accepted baseline.
   Trace the implementation, build configuration, job triggers, exclusions and recent results.
2. Enumerate expected standards before reading the scanner output. Join by rule ID and scope.
   A report containing only passing rules can omit a required rule. If no binding inventory
   exists, report the gap and proposed controls separately. NEVER certify an empty inventory.
3. Resolve applicability from contract, version and activation evidence. Cite exclusions.
   Where authority conflicts, preserve both sources and identify the decision needed.
4. Compare expected modules, consumers and execution sites with what actually ran.
   Record missing modules even when another module passed. Check skips, broad suppressions,
   changed thresholds, altered baselines, nonblocking jobs and stale cached reports.

## Evaluate each applicable rule

| Observation                                                                       | Raw result     | Required action                          |
| --------------------------------------------------------------------------------- | -------------- | ---------------------------------------- |
| Reproduced forbidden edge, behavior or breached threshold                         | FAIL           | Identify exact offender and blast radius |
| Verified complete applicable population satisfies predicate                       | PASS           | Cite matching run, scope and evidence    |
| Skipped job, wrong revision, missing target, stale feed, empty scan or tool error | INCONCLUSIVE   | Specify missing input or rerun           |
| Scope demonstrably excludes the subject                                           | NOT_APPLICABLE | Cite scope condition and evidence        |

A confirmed violation survives partial coverage. Report FAIL plus the unknown remainder.
If the standard requires the job itself to run, a skipped job can fail that separate
requirement while the underlying architectural property remains inconclusive.

- Compare candidate and baseline **identities** under the same rule configuration.
  Separate new, existing, resolved and unobservable violations. For an absolute prohibition
  evaluate all violations. For a no-new rule retain existing debt in the report.
- Match waivers to individual failures only after evaluating the raw rule. Verify the
  signed-off scope, authority, risk, active date and compensating evidence. Restore the
  original consequence for invalid or expired waivers. No waiver covers missing execution.
- Inspect both directions of drift. Code can violate an effective decision. A check can
  enforce an obsolete or weaker rule. Cite the difference and fix the offending side.
  An undocumented convention cannot silently replace an accepted ADR.

## Return the decision

Apply the verdict order in `references/governance.md` under Output contract. Identify the smallest change and the command or fixture that
will demonstrate closure. Keep the scope of an audit limited to its inspected population.

```text
Verdict | revision | population expected / examined | evidence limits
ID and policy source | tier | result | expected vs observed | location or edge
Impact | new/existing | waiver disposition | remedy | owner | rerun
```

Example. A PR removes `A → B` and introduces `E → F`. With an accepted no-new constraint
the count stays constant and the new edge fails. Show its source location, the dependency
target and the exact check to rerun. If the baseline contains totals only, withhold the
no-new conclusion until comparable identities are recovered.
