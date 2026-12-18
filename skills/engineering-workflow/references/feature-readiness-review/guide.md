# Feature Readiness Review

## Purpose

This guide checks three transitions: accepting the feature baseline, starting dependent
implementation, and declaring completion. It looks for missing authority, unresolved prerequisites,
and unsupported completion claims at those transitions.

Starting implementation with an unresolved blocking question produces work that has to be
undone, and the cost is not the code — it is the decisions that were quietly made to fill the
gap and then depended on. Declaring completion on a green build produces a feature that
compiles, passes its own tests, and does something other than what was agreed.

Each gate has a stop condition and a return owner; “not ready” without where to return is incomplete.

A review request authorizes investigation and a gate result, not automatic edits to the reviewed
code, baseline, persisted records or approval state. Reuse any authority already granted to fix or
update those artifacts; do not ask again merely because a gate is being run. With findings-only
scope, propose the corrections in the report. With authorized corrections, change only the affected
scope and recheck it before reporting a new result.

Bind each gate result to the reviewed scope, stage and material conditions supporting it.
Reconsider affected conclusions when requirements, candidate, contracts, configuration,
dependencies, data or workload change, or when new evidence contradicts a supporting assumption.
An unchanged commit alone does not establish unchanged conditions. Explain which prior evidence
still applies and which claims need rechecking; retain unaffected results and existing authority.

Use status summaries and evidence IDs to locate claims, then inspect the supporting accepted
record, artifact or result. Agreement between summaries is not independent support. When a source
cannot be inspected, identify the affected claim and missing evidence rather than endorsing its label.

Apply [Agent discipline](../coding-agent-discipline/guide.md) to evidence claims and check execution. Use [Code review](../code-review/guide.md) when an
unresolved finding needs defect or design investigation, and `java-testing-strategy` (Quality gates) when the required checks
themselves need selection or repair. Those two are conditional companions; their absence alone is
not a failed feature criterion. Reuse available project checks and accepted evidence. If needed
expertise or a check remains unavailable, keep the affected item OPEN or unverified, name the needed
result and return owner, and continue reviewing independent criteria within the authorized scope.

## Gate 0 — definition intake

Validate the exact Product Definition plus required Engineering Analysis revisions, or the Tech Feature
revision. Establish accountable owners, depth, persistence, authority, traceability, and valid `GAP-*`
items before dependent implementation is treated as authorized. Reuse accepted revisions and
authority already established in the session; inline evidence is sufficient for an appropriately
small feature. Missing dossier files or formal IDs alone do not require renewed approval or block
discovery. A raw idea returns to
[Collaborative definition](../collaborative-feature-definition/guide.md).

Check that accepted gaps remain valid for the reviewed revision, stage and resource set.
Reassess affected scope when an expiry or reopen condition is met; prior acceptance does not
erase declared blockers or establish current readiness.

For Gates 0 and 1, use the [gate result rules](../feature-lifecycle/artefact-contract.md).
Return `PASS` when prerequisites for the reviewed scope hold. If proceeding relies on valid
accepted gaps, use `PASS WITH ACCEPTED GAPS` only where those gaps permit that stage and scope.
An outstanding required review leaves the gate pending. Name the missing reviewer or evidence.
For a failed intake, identify the affected IDs and return to Product for intent or business
criteria, to Engineering for technical decisions, or to decomposition for an undeliverable unit.

## Gate 1 — before implementation

Run the checklist in `references/feature-readiness-review/readiness-checklist.md`. Each item is PASS, N/A with a reason,
or OPEN.

```text
IF any item is OPEN and blocking
THEN stop the dependent resources. Report affected IDs, evidence needed and return owner;
     continue authorized independent work. Stop everything only for a shared prerequisite.

IF an item is OPEN and non-blocking
THEN explain why the reviewed work can proceed, who owns the item and where it becomes
a prerequisite, if anywhere. Do not describe an unresolved item as an accepted gap
without the applicable decision.

IF an item is N/A
THEN say why. "N/A" without a reason is the same as unchecked.
```

Readiness checks that the necessary decisions and planned validations exist. It does not require
implementation evidence before implementation or establish that the feature is DONE.

## Gate 2 — at completion

Identify the accepted baseline, implementation candidate (commit, index or working-tree snapshot),
resource set and completion stage being judged. If deployment or production observation is Required,
an implementation-only result cannot satisfy it. If those activities are outside the accepted scope,
do not invent them as blockers or imply that this review has established production readiness.

Run the review in `references/feature-readiness-review/completion-review.md`. It answers one question in twelve parts:
**is this the feature that was agreed, and is the claim that it is done supported by something
that was observed?**

Two important findings require the accepted baseline and traceability evidence alongside the diff;
reuse a code review that already established them:

- **Something in the diff that no resource names** — scope that entered without a decision.
- **Something in Required scope that no resource covers** — the feature is incomplete, and the
  green build says nothing about it.

## Completion criteria

A feature is complete when all of these hold. Not most of them:

```text
Every Required scope item is implemented
AND every resource is DONE, SKIPPED with a reason, or CANCELLED with a reason
AND every DONE resource has relevant passing validation that was run and read
AND every applicable acceptance criterion is satisfied, with what checked it
AND every applicable BAC-* and TC-* traces through RES-* to observed passing EV-*
AND every changed CT-* matches its accepted authoritative version
AND every significant decision is recorded, and the records match what was built
AND every HIGH-impact risk is avoided with evidence, mitigated with verified controls,
    or linked to a valid GAP-* accepted by its accountable owner
AND no blocking question is open
AND the feature-attributable diff contains nothing that no resource names
AND the plan, progress and log are current
```

Compilation and a green build establish only the properties and modules actually checked.
Apply the project's required checks; a documentation-only feature need not acquire a Java build.
Accepted gaps retain their unverified status and cannot make an unmet Required criterion satisfied
or a resource DONE. An authorized scope amendment changes the reviewed baseline explicitly.
SKIPPED and CANCELLED are terminal resource states, not evidence that their Required obligations
were met: trace equivalent accepted coverage or an authorized scope revision. A replacement with
unverified acceptance still leaves that obligation open.

## Decision rules

```text
IF a Required scope item has no resource
THEN the feature is not complete, whatever the build says.

IF a resource is DONE with missing, failed, stale or insufficient validation
THEN it is not supported as DONE. Run the relevant validation when authorized or
     report the actual incomplete or blocked state; a planned EV is not observed evidence.

IF the diff contains a change no resource names
THEN establish whether it belongs to this feature, pre-existing work or another contributor.
     Classify feature changes as missed impact or added scope; preserve others' edits.

IF a decision was taken during implementation and never recorded
THEN report the missing record and its owner. If record updates are authorized, add it
     marked as recorded retrospectively; otherwise propose the entry in the finding.
     Retrospective documentation does not itself establish acceptance of the decision.

IF an acceptance criterion cannot be checked
THEN distinguish ambiguity from missing tools, access or evidence. Report it as unverified;
     resolve meaning with the accountable authority if needed. Do not rewrite accepted
     criteria to match the implementation or weaken them to obtain a pass.

IF something could not be verified
THEN say so in the completion report. An unverified item reported is a known gap;
     an unverified item omitted is a false claim.

IF the feature is complete but a follow-up is obvious
THEN record it as future work. Do not implement it and call it part of this feature.
```

## Constraints

- **This is not a code review.** Defects, design and readability belong to a review of the diff;
  this gate checks the feature against what was agreed.
- **Do not pass an item because it is probably fine.** PASS means checked.
- **Separate failure from missing evidence.** A known violation is failed; unavailable or
  insufficient evidence is unverified. Neither supports a pass for a Required criterion. Name the
  material evidence needed and its affected claims; missing evidence alone does not prove a defect.
- **Make the outcome and material gaps prominent.** State how failures and unavailable checks
  affect completion alongside what passed; give limitations detail proportionate to their impact.

## Output

Gates 0 and 1: reviewed revisions, checklist with supporting source locators, open items, affected IDs,
and one normalized result:
`PASS`, `PASS WITH ACCEPTED GAPS`, `RETURN TO PRODUCT`, `RETURN TO ENGINEERING`, or
`DECOMPOSE BEFORE PROCEEDING`.

State which resource set the result covers, what remains blocked, and what independent work is
clear to start. A subset PASS does not pass the whole feature or authorize deployment/publication.

Gate 2:

```text
Feature      <name>
Reviewed     <accepted baseline, candidate revision/snapshot, resource set and completion stage>
Complete     yes | no

Requirements   <each BAC/TC/SC item -> the RES-* that satisfy it>
Not covered    <anything Required with no resource>
Scope          <anything in the diff that no resource names>
Validation     <EV-* with inspected result locators; what did not run, and why>
Acceptance     <each BAC/TC-* -> EV-*>
Recheck        <material conditions or contrary evidence that reopen affected conclusions, if any>
Decisions      <recorded; any recorded retrospectively, marked as such>
Risks          <avoided | mitigated | accepted | open, with evidence and authority where needed>
Follow-ups     <future work, with what it waits on>
Unverified     <everything that could not be checked>
```

If `Complete` is no, that is the headline, and the report says exactly what remains.
A `Complete: yes` result is an evidence judgment for that reviewed scope, not authorization to
deploy, publish or change an external approval state. Light/Inline work may state the reviewed
scope and evidence concisely without creating dossier files or formal IDs.
