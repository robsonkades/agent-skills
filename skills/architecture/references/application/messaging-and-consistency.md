# Messaging and consistency

## Identify what must survive

For each transition record the operation ID, authoritative state, required effects,
last durable evidence, allowed intermediate state, completion signal and recovery owner.
Walk the timeline through process loss immediately before and after every durable step.

| Required outcome                                    | Minimum acceptable contract                                                                                                                                |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Only local state must commit                        | One verified atomic unit. Avoid a broker.                                                                                                                  |
| An optional follow-up may be lost                   | State who accepts the loss and why correctness survives. Bound the work.                                                                                   |
| Every committed change must eventually be published | Commit state and publication intent together. Use an outbox, durable change data capture (CDC) of the relevant committed change, or a verified equivalent. |
| Another owner must perform an effect                | Persist intent before dispatch, correlate the remote result and reconcile ambiguous completion. Expose pending or failed status.                           |
| No partial state may become visible                 | Keep the decision in one authority or demonstrate an atomic protocol covering every participant and its recovery. Reject eventual repair as a substitute.  |

**FORBIDDEN** to rely on independent database and broker writes in either order.
An after-commit callback, in-memory queue or producer retry loop leaves a crash gap.
For CDC, show how the committed change preserves the business fact, stable identity,
ordering key, delete semantics and schema version. Define durable offsets, retention
through outages and resynchronization if the log position is lost. A row change alone
may omit the intent or payload a subscriber needs.

## Establish the delivery boundary

For publication, remote effects or redelivery apply `references/distributed.md` before
designing the protocol. Record the operation, event IDs, distinct effects, ordering key,
allowable loss and the authoritative evidence for pending, completed or unknown outcomes.
One operation can emit several facts. For naturally repeat-safe operations justify why
every effect survives repetition without a key.

## Establish order and terminal handling

Define the key, required order at **effect commit**, gap policy and maximum lag.
Reverse two distinct same-key completions. A newer full snapshot may supersede an older
one only when skipped transitions have no required side effects. For deltas, sequence
or buffer within bounds, recover missing predecessors and quarantine unresolved gaps.
Avoid blocking unrelated keys. Do not turn a quarantined predecessor into silent data loss.

Classify business rejection, transient outage, malformed input, incompatible version and
unknown outcome separately. Apply one bounded retry policy with backoff and jitter to
eligible failures. For poison or exhausted work specify the dead-letter queue (DLQ) or
durable equivalent, retained context, redaction, access, retention, alert and named owner.
If quarantine fails, preserve recoverability and pause intake within capacity. Redrive
only after repair, with original identity, ordering checks, rate limits, stop criteria
and verified effect counts. Never loop a DLQ into its source automatically.

## Recover multistep work

For each independently committed step give its durable state, timeout, next action,
repeat-safe compensation or forward repair, and escalation deadline. Persist progress
before advancing. Handle late success racing cancellation and a crash during compensation.
A refund is a separate effect with its own identity. Define what the caller sees until
the outcome is reconciled and who owns stuck work.

Verify rollback, crash before dispatch, duplicate acceptance, crash after local effect
before acknowledgement, concurrent duplicates, out-of-order delivery and replay after
expiry. Assert final business state, pending work and effect counts independently.
