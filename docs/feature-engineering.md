# Delivering a feature

Start with the [workflow and mandatory routes](../skills/engineering-workflow/SKILL.md).
The requested endpoint determines when to stop. Risk determines what evidence is needed.
For previous package names, see the [migration map](engineering-workflow.md).

## Choose the next action

| Request                     | Required decision                                                                                                                                                | Evidence to return                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Correct a typo in help text | Confirm it is local and behavior-neutral                                                                                                                         | Exact diff and relevant rendering or text check                                       |
| Define “cancel an order”    | [Resolve the boundary](../skills/engineering-workflow/references/scoping.md) between pending and shipped orders                                                  | Observable result for both states, including prohibited side effects                  |
| Plan a rollout              | [Order slices](../skills/engineering-workflow/references/planning.md) by compatibility and recovery                                                              | Preconditions, stop conditions and checks. Leave implementation untouched.            |
| Change an event field       | [Compare options](../skills/engineering-workflow/references/decisions.md) and [trace consumers](../skills/engineering-workflow/references/risk-and-contracts.md) | Old and new reader behavior, replay, rollout order and rollback limit                 |
| Fix a failing check         | [Isolate the cause](../skills/engineering-workflow/references/debugging/guide.md) before proposing a correction                                                  | Discriminator before and after the fix, unaffected neighbor and remaining uncertainty |
| Resume interrupted work     | [Reconcile evidence](../skills/engineering-workflow/references/handoff.md) with the current candidate                                                            | Last proven outcome and next safe action. Check unknown writes before retrying.       |

## Example of a changed constraint

A cancellation must emit one event for a pending order and none for a shipped order.
A new rule permits cancellation after shipment only for an authorized operator. Reopen the
permission decision and its dependent checks. Preserve the original prohibition for all
other callers. Recheck retries against an already cancelled order. A passing test from
before the rule changed cannot establish the new behavior.

For implementation, [verify the final candidate](../skills/engineering-workflow/references/verification.md).
For a [PR draft](../skills/engineering-workflow/references/pull-request.md), identify what
was actually checked and what remains untested. For a [review](../skills/engineering-workflow/references/code-review/guide.md),
compare the requested revisions and cite the trigger and effect of each supported finding.
The [maintainer cases](../evals/engineering-workflow.md) are outside the installed skill.
