# Decide and enforce exceptions

1. Classify the request. A local compromise **within** policy needs only its real cost,
   owner and observable revisit trigger. An uncovered concern is a gap. A suppression,
   skipped obligation or accepted violation requires the waiver path. A debt ticket,
   deadline or unreviewed baseline change grants no exception.
2. Confirm the standard permits exceptions and the approver has authority for this scope.
   NEVER waive a non-waivable obligation. Reuse documented acceptance within its actual
   limits. Do not invent authority or accept risk on someone's behalf.
3. Require the exact rule and offending identity, owner, reason, residual risk, explicit
   risk acceptance, approver and dated evidence, compensating control, remediation,
   tracking reference, issue date and finite expiry. Reject blanket patterns and
   scope expansion. Check the compensating control on the same candidate.
4. Report **PROPOSED** when approval is pending, **REJECTED** for an invalid request,
   **EXPIRED** after the last valid UTC day, **ACTIVE** only when every condition holds,
   or **CLOSED** when removal is verified. Only ACTIVE can change a failure's consequence.
   Keep the raw failure visible. An invalid request leaves the original rule in force.
5. **BAN** automatic renewal. Reassess current exposure, remaining remediation and the
   compensating check. Require a new ID, fresh authority evidence and new interval.
   Never extend an existing record in place. Remove expired or resolved records from
   the active ledger through the approved change path. Preserve history.

## Optional executable format for hard blocks

Use the repository's equivalent control when it enforces these conditions. Otherwise,
supply two separate UTF-8 JSON documents with unique keys. Example on **2026-09-05**.

**Protected policy and active waivers**

```json
{
  "standards": [{ "id": "ARCH-DEP-001", "waivable": true, "approvers": ["architecture-owner"] }],
  "waivers": [
    {
      "id": "WAV-024",
      "standard": "ARCH-DEP-001",
      "scope": {
        "source": "orders.domain.LegacyOrder",
        "target": "legacy.persistence.OrderEntity"
      },
      "owner": "orders-team",
      "reason": "Legacy reader must remain until client migration",
      "risk": "Domain remains coupled to the retired storage format",
      "riskAccepted": true,
      "approvedBy": "architecture-owner",
      "approvalEvidence": "ADR-042#WAV-024",
      "compensatingControl": "legacy-roundtrip",
      "remediation": "Remove direct dependency after client migration",
      "trackingIssue": "ARCH-318",
      "issued": "2026-09-01",
      "expires": "2026-09-30"
    }
  ]
}
```

**Raw report from the trusted collector**

```json
{
  "revision": "candidate-7",
  "checks": [
    {
      "standard": "ARCH-DEP-001",
      "complete": true,
      "examined": 24,
      "verifiedControls": ["legacy-roundtrip"],
      "findings": [
        { "source": "orders.domain.LegacyOrder", "target": "legacy.persistence.OrderEntity" }
      ]
    }
  ]
}
```

- Include every applicable hard rule, even with no findings. Use an empty waivers array
  when none are active. Mark non-waivable rules false with an empty approvers array.
  IDs use ASCII letters, digits, periods, underscores and hyphens, starting alphanumeric.
  Use one unique evidence reference per grant, including a fragment when approval is shared.
  Scopes are exact, case-sensitive pairs without wildcards or whitespace.
- Build the report from unsuppressed observations. Require one complete check and positive
  examined count per rule. Set complete only after comparing expected and observed subjects.
  List only compensating checks independently verified on this revision. Do not turn a
  collection error into an empty findings list.
- Protect the policy, collector, checker and revision input from the change being assessed.
  Verify approval provenance, effective scope, control execution and inventory independently.
  Do not let a PR self-authorize a ledger, silently remove a rule or assert its own coverage.

From the installed skill root with Node.js 22.18+ and built-ins only, run the first
command daily, the second on policy changes against the trusted previous snapshot,
and the third on the merge or release candidate.

```sh
node scripts/check-waivers.mjs policy.json
node scripts/check-waivers.mjs policy.json --previous=previous.json
node scripts/check-waivers.mjs policy.json report.json --revision=candidate-7
node --test scripts/check-waivers.test.mjs
```

Dates are inclusive UTC YYYY-MM-DD. Use `--today=2026-09-05` only for fixtures.
Exit 0 covers the supplied records and, when provided, the report comparison.
Exit 1 blocks on an invalid ledger, unsupported failure or inadequate report.
Exit 2 signals usage, unreadable input, invalid JSON or root schema. Propagate both
nonzero exits. A policy-only run cannot clear a candidate. Previous-snapshot comparison
detects edits and approval reuse against that snapshot. Check older history for reused
retired IDs and evidence. If verification is unavailable, withhold the exception.
