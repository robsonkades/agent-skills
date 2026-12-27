# Coverage gaps and register validation

For each protected outcome mark covered, partial, pending definition or uncovered.
List the observed population and blind spots. Preserve every mandatory outcome
individually. A composite score cannot erase a failure.

- Automate the measurable portion first. Use a manual rubric only for irreducible judgment.
  Specify sample selection, disqualifying examples, reviewer, cadence, dated verdict,
  evidence link and escalation. A stale review or missing outcome leaves assurance open.
- For an uncovered concern identify exposure, owner, review date and trigger. If a required
  control is absent, retain the applicable failure or gap. A record of risk grants no waiver.
- Verify the actual response separately, including the evidence revision, exclusions,
  responsible owner and action taken. Never infer acceptance from an assigned owner.

## Optional metadata format

Reuse an adequate local register. This UTF-8 JSON example is evaluated on **2026-09-05**.
Use separate entries for separate checks. T means triggered automation, C runtime automation,
M manual assessment and none an uncovered concern. These are execution modes, independent of
the severity and the result.

```json
{
  "reviewed": "2026-09-01",
  "entries": [
    {
      "id": "FF-01",
      "characteristic": "dependency direction",
      "governance": "T",
      "metric": "new forbidden production edges",
      "threshold": "zero under ARCH-DEP-001",
      "site": "PR test phase",
      "consequence": "block merge",
      "owner": "orders lead",
      "review": "2027-02-01"
    },
    {
      "id": "FF-02",
      "characteristic": "domain ownership",
      "governance": "M",
      "metric": "changed domain rules sampled under rubric R-3",
      "criterion": "identify conflicting sources of authority and record evidence",
      "cadence": "monthly",
      "lastVerdict": "2026-08-04",
      "consequence": "owner resolves conflicting rules",
      "owner": "domain lead",
      "review": "2027-02-01"
    },
    {
      "id": "GAP-01",
      "characteristic": "offline consumers",
      "governance": "none",
      "risk": "rollback clients outside the tested version matrix",
      "owner": "release lead",
      "review": "2027-02-01",
      "trigger": "next supported client change"
    }
  ]
}
```

Every entry needs a nonblank characteristic, owner, recognized mode and current review
date. T/C require metric, threshold, site and consequence. M requires metric, criterion,
cadence, lastVerdict and consequence. The none mode requires risk. Supplied IDs must be
unique nonblank strings. Existing ID-less registers remain readable.

Dates use real YYYY-MM-DD UTC days. Review dates are inclusive. Manual verdicts must
exist and cannot be future-dated. Maximum elapsed days including grace are weekly 8,
fortnightly 15, monthly 32, quarterly 94, half-yearly 185 and annually 367. Optional
root reviewed must be no later than today and at most 367 days old.

## Run from the installed skill root

Use Node.js 22.18+ and a regular UTF-8 JSON file. Duplicate keys invalidate the input,
including keys that differ only by JSON escape sequences.

```sh
node scripts/check-governance-register.mjs path/to/register.json
node scripts/check-governance-register.mjs path/to/register.json --today=2026-09-05
node --test scripts/check-governance-register.test.mjs
```

Reserve the clock override for fixtures. Check current UTC on edits and on schedule.
Exit 0 validates metadata only, even with uncovered risks. Exit 1 reports stale or invalid
entries. Exit 2 means usage, read, encoding, syntax or root-shape error. Redact sensitive
diagnostics. If the helper cannot run, disclose the missing execution and inspect the fields.

NEVER use this exit status to clear a release. It cannot authenticate approval, verify
execution or enforce an exception. Validate waivers through the separate waiver procedure.
