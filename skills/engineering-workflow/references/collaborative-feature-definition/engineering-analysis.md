# Engineering Analysis for a Product Feature

Read this only after a Product Feature's business definition has been accepted and handed to an
identified architect or senior engineer. This is a companion artefact: preserve the product baseline
and link decisions back to it.

## Required structure

```markdown
# Engineering Analysis: <Product Feature title>

Status: Not started | In progress | Blocked on product decision | Complete
Engineering owner: <architect or senior engineer>
Input feature revision: <immutable identifier or date>
Engineering-analysis revision: <immutable identifier or date>
Workshop depth: Light | Standard | Deep
Depth drivers: <evidence supporting the selected depth>
Reviewed product owner: <person or accountable role>

## Engineering summary

<Feasibility, recommended direction, principal impacts, and whether product intent must be reopened.>

## Context and evidence

<Relevant current architecture, code, contracts, telemetry, incidents, standards, and sources.>

## Premises and constraints

<Label each item: imposed constraint, evidenced fact, proposed premise, or assumption with falsifier.>

## Feasibility questions and PoCs

<For each uncertainty: EXP-* from Feasibility experiment, including decision, hypothesis,
threshold, evidence, conclusion, owner and cleanup. Prototype code is not production design.>

## Options and engineering decisions

<Options considered, trade-offs, decision owner, rationale, reversibility, and reopening trigger.>

## ADRs

<Required ADRs with status and links, or a reason each consequential choice does not warrant one.>

## Contracts

### APIs and integrations

<CT-* from Feature contracts: consumers/providers, semantics, failures, security,
idempotency, evolution, compatibility, ownership and authoritative specification.>

### Events and data

<CT-* for schemas, semantics, ordering/delivery, ownership, retention, migration, compatibility and
authoritative specification.>

### Operational and security contracts

<SLOs, capacity envelope, telemetry, alerts, access boundaries, audit, support and recovery obligations.>

## Delivery and lifecycle

<Dependencies, sequencing, migration, deployment, feature control, rollback, cleanup and recovery.>

## Technical criteria

<Identified, measurable criteria with verification and traceability to product acceptance, risk, or
engineering necessity.>

## Traceability

<Map BAC/rules/risks to engineering decisions, contracts and TC items; distinguish planned verification
from executed EV evidence and link the latter only when available.>

## Decision authority

<For each consequential decision: ID, accountable owner, consulted roles, status and source.>

## Risks and unresolved questions

<RISK-* with signal, consequence, mitigation/fallback or GAP-*; blockers are explicit.>

## Accepted gaps

<None, or GAP items with reason, consequence, authorized owner, expiry, reopening trigger and blocked
phases/resources (or none with reason).>

## Engineering decomposition

<None with reason, or independently valuable/testable TF-* with their acceptance and dependencies.
Capture necessary enabling work as a dependency or delivery constraint; define RES-* during later
authorized lifecycle planning, not as delivery tasks in this definition workshop.>

## Readiness conclusion

<Complete | blocked, with missing evidence/decision, owner, and next action.>

## Revision history and approval

<Revision, semantic change and impact, stale downstream items, approval owner/date and status.>

## Independent validation

<Not run, or normalized Feature lifecycle status, reasons, affected IDs and validation revision.>
```

## Decision rules

- Begin from the accepted business-definition revision. If it is mutable or unidentified, stop and
  repair the handoff before making contracts.
- Compare the simplest viable change with materially different approaches when the decision warrants
  it, using the same business acceptance, contract obligations and operating conditions. Include
  integration, migration and support costs; state what evidence would change the recommendation.
  Unknown feasibility stays unresolved, and an already authoritative choice needs reconsideration only
  when new evidence invalidates its premise. Do not manufacture alternatives for a routine choice.
- A PoC answers one material uncertainty. State the decision its result will change before running it;
  time-boxing alone does not make an experiment useful. Distinguish a requested experiment plan
  (`Not run`, conclusion pending) from an authorized bounded execution using
  [Feasibility experiment](../feature-feasibility-experiment/guide.md). The latter may supply evidence needed for final validation;
  requiring that validation first would make the prerequisite circular. Preserve the target
  configuration, record actual results and limitations, and keep prototype shortcuts and cleanup
  explicit. A passing PoC does not approve production promotion or complete the feature. This
  prototype/production distinction is also described in
  [GOV.UK's alpha guidance](https://www.gov.uk/service-manual/agile-delivery/how-the-alpha-phase-works).
- Use `architecture-governance` (Decision records) for a consequential, cross-boundary, costly-to-reverse choice.
  Link the ADR instead of duplicating its complete rationale here.
- A contract must name ownership and failure semantics, not only the happy-path shape. Keep the
  authoritative OpenAPI, AsyncAPI, schema, or equivalent artefact linked rather than copying a version
  that will drift.
- Trace every technical criterion and decision to `BAC-*`, a numbered business rule, a risk, or a
  stated engineering necessity. Untraced design is either speculative or missing its justification.
- If engineering needs a product trade-off, set status to `Blocked on product decision`, state the
  affected rule or criterion, options and consequences, and return that question to the product owner.
  Continue independent analysis. If the owner changes the definition, resume dependent work against
  the new accepted revision and reassess its traced consequences. If the owner confirms the existing
  meaning, record that source and retain the product revision; resolve the remaining engineering
  uncertainty without reopening unrelated product decisions. Confirmation of intent is not proof
  of feasibility.

## Technical criterion format

```text
TC-01   Under <load/failure/environment>, <measurable technical property> holds.
        Trace: <BAC-ID, business rule, risk, or engineering necessity>
        Verify: <test, benchmark, experiment, inspection, or runbook exercise>
```

## Engineering-stage closure

Analysis may finish only when:

- its architect or senior-engineer owner and accepted input feature revision are identified;
- premises distinguish evidence, imposed constraints, proposals, and assumptions;
- decision-relevant feasibility unknowns have sufficient evidence or an accepted non-blocking gap;
  use [Feasibility experiment](../feature-feasibility-experiment/guide.md) when existing evidence cannot settle them, with a decision,
  success condition, owner, and actual result if executed;
- consequential decisions have linked ADRs or a recorded reason why an ADR is unnecessary;
- affected API, event, data, security, and operational contracts use [Feature contracts](../feature-contract-definition/guide.md),
  with ownership, acceptance status, and any remaining gap explicit;
- technical criteria, migration, observability, rollout, rollback, and compatibility are addressed
  where applicable;
- every engineering decision traces to a product rule, acceptance criterion, risk, or stated technical
  necessity;
- engineering has not silently rewritten product intent; any changed product decision has been
  accepted by its owner and the analysis has been reconciled with that revision.

Linked artefacts need an owner and usable status; these closure checks do not require implementation
or delivery evidence that belongs to a later phase. A requested experiment or resolution plan may be
complete while the analysis remains open. An authorized experiment can run before final validation
under the PoC decision rule above.

A planned PoC, draft ADR, or unspecified contract remains unresolved; listing it does not establish
feasibility or acceptance. Naming a contract `Blocked` does not make it acceptable. If it blocks the
current stage, keep the analysis open. Closing with an
unresolved item requires the complete `GAP-*` record and accountable acceptance defined in `guide.md`,
with an explicit reason it does not block this stage. That permits submitting the accepted snapshot
as `Ready for validation`, with validation `Not run`; it does not approve the next lifecycle phase.
[Feature lifecycle](../feature-lifecycle/guide.md) then independently decides whether the proposed gap is valid and non-blocking
for that phase. A rejection reopens the affected analysis; do not invent its agreement to close the
workshop or demand its result before submitting the snapshot for review.
