# Recover independent commits

## Decide the atomic boundary

List every writer, durable store, irreversible action, observation window and required terminal
outcome. Identify which partial states are forbidden even briefly. **BAN** promising atomicity
from a method annotation, a compensating action or a chain of successful calls.

| Condition                                             | Required choice                                                                                                   |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| One legitimate transaction owns all effects           | Keep it. Verify rollback, isolation and durable commit on the real path.                                          |
| Only durable message intent must accompany the write  | Use atomic publication intent and verify relay recovery.                                                          |
| Atomic visibility or commit across stores is required | Establish supported enlistment, isolation and recovery for every participant. If impossible, report the conflict. |
| Intermediate states are allowed                       | Define reservations, saga steps, compensation, accepted pending age and forward repair.                           |

For XA or another prepare/commit protocol identify durable decision authority, participant
identities, lock retention and in-doubt resolution. Interrupt after prepare and lose the
coordinator. Restore its decision log before resolving participants. Never infer rollback
from elapsed time. Reconcile any heuristic outcome. Verify what readers can observe separately.

## Encode recovery before invoking participants

Persist unique business intent, plan version, stable step and effect IDs, current ownership
epoch, expected state, deadlines and participant evidence. Serialize transitions with an
atomic version/epoch predicate. Recover recorded definitions across deployment changes.

1. Before the irreversible pivot, reserve or perform steps with verified business compensation.
   Prevent another workflow consuming a reservation needed after the pivot. A last-minute
   status check cannot protect a reservation that expires during the call.
2. Persist dispatch intent, then invoke with the same participant operation ID on safe retry.
   Accepted or queued means pending. Only confirmed completion permits advancement.
3. On ambiguous completion, query and reconcile. Preserve dependent resources while unresolved.
   **NEVER** race compensation against a late irreversible success. Escalate by a bounded
   deadline while keeping unresolved obligations discoverable.
4. On resolved pre-pivot rejection, compensate completed steps in dependency-safe order.
   Persist compensation intent and outcome separately. Make it repeat-safe. Preserve unrelated
   concurrent changes. Failed compensation remains pending repair.
5. After a committed pivot permit only feasible forward completion or explicitly accepted
   forward repair. A post-pivot step can lack compensation. Prove it can still succeed or
   identify the accepted alternative outcome and owner before crossing the pivot.

## Verify

Crash on both sides of each durable transition. Replay initiation, return asynchronous
acceptance, delay the pivot beyond a reservation deadline, lose a compensation reply and
resume an old coordinator after takeover. Restore an old plan after a deployment. Check each
participant's authoritative effect and the visible intermediate states. Measure time to
completion, compensated state or owned repair against the recovery and key-retention limits.
