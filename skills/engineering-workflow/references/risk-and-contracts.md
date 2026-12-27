# Risk and contracts

## Trace impact

Follow the changed input across callers, ownership and trust boundaries to persistence,
background jobs, emitted events and external effects as applicable. Check indirect consumers
such as replay, exports and old clients. Identify who can authorize each changed effect.
Record the last reversible step. A missing consumer search is a gap in coverage.

## Check compatibility

Capture the current contract and proposed delta, including defaults, errors, permissions,
ordering and retry behavior where observable. Check supported combinations against real
consumers, fixtures or contract tests. Mark unsupported combinations with the reason.

| Combination                                   | Required evidence                                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Old reader with new producer or data          | Existing clients still parse and preserve meaning, or a proven deployment barrier prevents exposure |
| New reader with old producer or retained data | Absent values, old records and replay have defined behavior                                         |
| New with new                                  | Intended result, rejection case and side effects match the approved contract                        |
| Reverted component with post-change data      | Recovery preserves invariants, or a tested forward repair is required                               |

NEVER infer compatibility from a successful build or an additive schema alone. If a break
is necessary, identify affected consumers, explicit authorization, transition order and
retirement evidence. Expand support before switching writers. Remove old support ONLY IF
old consumers, retries and rollback needs are accounted for.

## Control risk

For each material failure identify **trigger → observable signal → stop condition →
containment → recovery check**. Include denied access and partial completion when relevant.
Set limits from evidence or a decision. Do not invent a safe threshold.

Before high-risk edits, establish the intended invariant, alternative considered, proof
for the risky path and a viable recovery strategy. Before execution of a risky operation,
verify authority, target, current state, stop signal and recovery prerequisites. Hold the
affected operation if any is missing. Keep reversible preparation separate.

A source revert cannot retract a sent message or repair mutated data. Distinguish code
rollback, data restoration, reconciliation and forward repair. If an effect is uncertain,
check its durable outcome before retrying. Report residual risk and untested transitions.
