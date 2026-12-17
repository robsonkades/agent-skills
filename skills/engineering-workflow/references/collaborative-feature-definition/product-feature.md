# Product Feature document

Read this only after classifying the artefact as a Product Feature.

## Required structure

Use this structure for a proposal being pursued. For an accepted decision not to pursue it, use the
compact `Not proceeding` closure record in `guide.md`; do not fill an abandoned feature's empty fields.

```markdown
# <Feature title in domain language>

Type: Product Feature
Status: Draft | In discovery | Business definition agreed | Engineering analysis pending |
Ready for validation | Validated
Product owner: <person or accountable role>
Business-definition revision: <identifier or date>
Workshop depth: Light | Standard | Deep
Depth drivers: <evidence supporting the selected depth>

## Objective

<One clear desired change, beneficiary, and reason it matters.>

## Problem and evidence

<Current problem/opportunity, affected audience, observed evidence and baseline.>

## Value and expected outcome

<What becomes possible or improves; distinguish evidenced value from an expected benefit. Name the
outcome measure or review method where material, preserving unknown baselines and proposed targets.>

## Detailed description

<End-to-end behavior and workflow from the user's/business perspective.>

## Scope

### In scope

### Out of scope

### Future or optional

## Business rules and examples

<Numbered rules, examples, boundaries, permissions and calculations.>

## Failure and edge behavior

<Invalid input, unavailability, duplicate/retry, concurrency, cancellation and partial success.>

## Dependencies and constraints

<Other teams/systems, policy, legal/security, data, compatibility, deadline if authoritative.>

## Known engineering constraints and dependencies

<Externally imposed constraints and known dependencies only. Mark their source and authority. Do not
define solution contracts, architecture, or implementation premises here.>

## Business acceptance criteria

<Observable outcomes and rules, each with verification.>

## Traceability

<Map OBJ/BR items to BAC items; identify any objective or rule that is not yet verifiable.>

## Engineering analysis handoff

Required: Yes | No | To assess
Status: Not started | Pending owner | In progress | Complete | Not required
Engineering owner: <identified architect or senior engineer; apply the authorship rule in guide.md>
Authorship exception: <None, or explicit authorization source and scope for one person in both roles>
Reason: <trigger for analysis, or accountable engineering rationale for not requiring it>
Analysis: <link or embedded companion section when complete>

## Assumptions, decisions and open questions

<Each assumption has a falsifier; each decision has owner/source; each question has impact.>

## Decision authority

<For each consequential decision: ID, accountable owner, consulted roles, status and source.>

## Risks

<Failure event, signal, mitigation or acceptance owner.>

## Accepted gaps

<None, or GAP items with reason, consequence, authorized owner, expiry, reopening trigger and blocked
phases/resources (or none with reason).>

## Decomposition

<None with reason, or child Features/Tech Features with dependency and independent acceptance.>

## Revision history and approval

<Revision, semantic change and impact, stale downstream items, approval owner/date and status.>

## Independent validation

<Not run, or normalized Feature lifecycle status, reasons, affected IDs and validation revision.>
```

## Product-specific decisions

The objective is not a solution. “Add push notifications” becomes the intended behavior and outcome;
the delivery channel belongs in rules or a decision only if already authoritative.

Value must name a beneficiary and a change. Revenue is not the only value: reduced completion time,
fewer errors, access to a capability, lower operational burden, or compliance with an established
obligation can qualify when observable.

For an unproven benefit that drives the decision, record how it will be assessed: measure or review
method, relevant population, known baseline, target and its authority, observation period, and owner
of the follow-up decision. Keep unknowns explicit and scale this record to the claim; do not invent
a numeric target or require a new experiment when applicable evidence is sufficient. This follows
the distinction between delivered features and demonstrated value in the
[Evidence-Based Management Guide, May 2024](https://scrumorg-website-prod.s3.amazonaws.com/drupal/2024-05/Evidence%20Based%20Management%20Guide%202024.pdf).

For example, verifying that users can save and resume a draft establishes that behavior for the
tested conditions. It does not establish the separate hypothesis that fewer users will abandon the
process. Record that expected benefit and its assessment separately; a planned observation is not
evidence that the benefit occurred. Do not remove an outcome criterion the product owner explicitly
requires, or add one as a release gate without that authority.

Describe the happy path and the decisions at boundaries. Screen-by-screen prose is useful only when UI
sequence is itself part of the behavior; implementation component inventories belong to later planning.

## Criteria format

Use stable identifiers:

```text
BAC-01  Given <relevant state>, when <business event>, then <observable result>.
        Verify: <test, demonstration, metric, or authorized review>
```

Given/When/Then is optional. A declarative rule is better when no event sequence exists. Keep technical
mechanisms out of BAC items unless the mechanism is itself a contractual product requirement. Technical
criteria are added by the engineering-analysis owner, not guessed during product definition.

## Product-stage closure

The product-definition stage may finish when:

- the objective states one desired change and why it matters;
- product value, beneficiary, behavior, rules, boundaries, failure cases, and exclusions agree;
- business acceptance is observable and names verification;
- assumptions, dependencies, risks, and unresolved product questions are visible; remaining gaps meet
  the accountable acceptance rule in `guide.md` and do not block this stage;
- the need for engineering analysis is recorded as `Required`, or `Not required` with an accountable
  engineering owner and rationale;
- the accountable product owner accepts the business definition and hands it off without making
  engineering decisions during the product stage.

Require engineering analysis when the feature introduces or materially changes an API, event, schema,
integration, security boundary, architectural decision, migration, operational model, or significant
non-functional target, or when feasibility must be proven. The engineer may also require it after
initial review. Product cannot waive it alone. `To assess` keeps this decision open; it is not a
not-required rationale.

When analysis is required, the Product Feature is `Business definition agreed — engineering analysis
pending`; it is not yet ready for final validation. Record the engineering owner, or `Pending owner`
if unassigned. An absent engineering owner blocks engineering analysis, not acceptance of an otherwise
complete business definition. Do not invent the owner or their acceptance.

## Handoff rule

During product definition, the author may describe the outcome a contract must enable, known consumers,
business data, and compatibility promises. Endpoints, payloads, schemas, protocols, storage, deployment
topology, and architectural patterns belong to engineering analysis. Capture those as engineering
questions and end the product stage with a versioned, accepted baseline. This separation still applies
when one person is explicitly authorized to hold both roles.

If engineering finds that the baseline is infeasible, disproportionately costly, or internally
contradictory, it proposes the consequence and reopens only the affected product decision. It does not
edit business intent or acceptance unilaterally.

## Decomposition examples

Good children expose separately usable outcomes, such as “customer can save a draft” followed by
“customer can submit a saved draft.” Each can be accepted independently.

A frontend child and backend child are not independent product features when neither works alone. Keep
them under one feature and note their dependency; later authorized lifecycle planning defines the
implementation resources.
