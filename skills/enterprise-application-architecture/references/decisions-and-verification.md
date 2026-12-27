# Decisions and verification

## Produce a decision someone can challenge

Use the project's ADR format if present. For a new design, supply the following compact
record in the answer. Create a file only when requested. For a review, lead with evidence,
consequence and the smallest correction for each material finding. If none survives,
state what was checked and what remains uncertain. Do not fabricate alternatives or
expand a local question into an estate-wide redesign.

| Field                   | Required content                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decision and status     | Retain, change or defer. Name the affected operation, accountable owner and what the caller observes. Mark proposals and contingent decisions explicitly.                   |
| Constraints             | Cite requirements, observed paths and measurements. Label assumptions, unknowns and the evidence that could reverse the decision.                                           |
| Alternatives            | Compare retention, the simplest viable change and the proposed complexity under the same constraints. State why each rejected alternative fails and what the choice costs.  |
| Boundaries              | Map authoritative data, writers, permitted readers, authorization, invariant and actual commit scope.                                                                       |
| Integration             | For each crossing give direction, sync or async behavior, payload, version, deadline, load bound, consistency, identity, retry owner, terminal handling and reconciliation. |
| Rollout                 | Give the first reversible increment, coexistence rules, stop signal, rollback owner, irreversible step and treatment of in-flight work.                                     |
| Operations and evidence | Include the failure matrix, alert actions, decisive tests, observed results, gaps and a measurable reconsideration trigger.                                                 |

For a narrow answer include only affected fields and failure rows. Use a diagram only
if it clarifies an ownership or sequencing decision. Label durable writes, asynchronous
handoffs and acknowledgements. Do not leave a guarantee implicit in an arrow.

## Fill a failure matrix

Account for **each real dependency** in slow, down and recovering states. Separate rows
when the outcome or recovery differs. Group dependencies only when they share the same
limits, effect semantics and recovery owner. Replace these examples with the actual path.

| Dependency and fault                   | Caller and durable state                        | Bound and containment                                                          | Recovery and owner                            | Signal and discriminating check                                                    |
| -------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------- | ---------------------------------------------------------------------------------- |
| Payment response lost after acceptance | Pending, original operation ID retained         | End wait at caller deadline. No blind charge retry.                            | Payments reconciles against provider status   | Alarm on oldest unresolved charge. Drop reply after success and verify one charge. |
| Broker unavailable after commit        | Accepted order, pending event                   | Bound backlog. Reject new work before commit if durable capacity is exhausted. | Orders resumes dispatch from durable position | Track oldest pending intent. Restart relay and verify no missing effects.          |
| Optional quote service stalls          | Explicitly unavailable quote, no invented price | Isolate concurrency and expire work within branch budget                       | Quoting probes recovery at a bounded rate     | Saturate the branch and check unrelated checkout latency and resource release.     |

For each applicable scenario, give a starting state, injected event, expected response,
durable state, effect count, resource bound and a result that would disprove the claim.

- Crash on either side of commit, dispatch, acknowledgement and checkpoint.
- Deliver concurrently, repeat after restart, reorder same-key events and replay after expiry.
- Race overlapping writers, stale plans, late success and failed compensation.
- Exercise invalid inputs, poison messages, denied alternate entry paths and mixed versions.
- Exhaust a queue or pool, lose a shared dependency, restore it under continuing traffic
  and check backlog drain, retry amplification and admission of new work.
- Roll back during coexistence. Verify restored data, pending work and old readers together.

## Make operations actionable

For each critical user outcome specify a success indicator, denominator, window, target,
alert threshold, owner and immediate response. Include pending and rejected operations.
A successful enqueue does not measure final completion. Tie thresholds to actual budgets.
If missing, state the required measurement and leave readiness conditional.

Correlate request, operation and event IDs across commits and retries without exposing
payloads, credentials or personal data. Keep high-cardinality identifiers out of metric
labels. Connect latency, errors, saturation, oldest pending work, duplicate effects,
quarantine depth and repair failures to the specific decision they trigger. Identify
who can pause admission, replay, reconcile, roll back and verify recovery.

## Close or reopen

Separate **observed**, **estimated**, **proposed** and **unverified** claims. Cite what
ran, where, and the observed result. A walkthrough is a proposed test. A local double
cannot prove provider behavior or durability. Use isolated fixtures for authorized checks.

If an invariant can fail, reject that option and return to the design. If the deciding
evidence is unavailable, state the residual risk, responsible party and smallest next
check. NEVER claim readiness while an important outcome lacks bounds, recovery or proof.
