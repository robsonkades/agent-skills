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

## Close the delivery gaps

1. Persist the change and required event together. A rollback must leave neither.
   Keep the event ID stable on resend. Distinguish operation ID, event ID and ordering key.
   One operation can legitimately emit several facts.
2. Dispatch committed work with bounded claims, abandoned-claim recovery and a durable
   cursor or delivery record. Record success only after the required destination
   acknowledgement. A crash between acceptance and recording success can republish.
3. Validate envelope, scope, supported version, payload bounds and identity before
   applying an effect. Atomically claim the consumer-scoped event ID with the business
   mutation and any new outgoing intent. A prior existence check alone loses a race.
4. Acknowledge after durable completion or confirmed durable quarantine. With cumulative
   offsets, advance only across a contiguous completed prefix or retain recoverable gaps.
   A fast later handler must never erase unfinished earlier work.
5. For remote effects use the provider's confirmed repeat-safety contract or reconcile
   by stable business reference. A local inbox cannot atomically cover another owner's
   charge, shipment or notification. NEVER promise exactly-once business effects based
   on broker settings.

## Specify repeat safety per consumer and external call

- Define key issuer, tenant or principal, operation, canonical request fingerprint,
  authoritative store, concurrency behavior, expiry and replay response. Preserve identity
  across client retries, relay restarts, compensation and redrive. Give distinct effects
  distinct keys. For a naturally repeat-safe operation, show why repetition preserves
  **all** effects and whether a key is unnecessary.
- Same key and different intent must fail without mutation. Concurrent equivalent requests
  share one winner. Return pending or the stored authorized result. Do not leak results
  across callers. Resolve abandoned in-progress claims without blindly reissuing effects.
- Cover the longest permitted retry and replay horizon, including restored backups and
  manual redrive. If deduplication expires earlier, fence old requests or reconcile them.
  A newly generated key cannot resolve a previous uncertain outcome.
- On timeout after possible acceptance, persist **unknown**, query authoritative status
  and reconcile. Repeat only under a verified same-key guarantee still in force. Without
  safe lookup or repetition, escalate the unresolved operation and withhold final success.
  For settlement feeds, verify cutoff, completeness, finality and delivery delay before
  treating an absent entry as proof of failure. Budget reconciliation from original
  acceptance through the last possible late posting and repair.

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
