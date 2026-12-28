# Preserve effects through redelivery

## Establish identity and effect ownership

Draw publication intent → broker acceptance → consumer progress → durable effect → visible
result in actual execution order. Record recovery source and acknowledgement evidence for each.
Default to at-least-once delivery with repeat-safe transitions for required work. Name the
retention, recovery and availability assumptions. Permit loss **ONLY IF** explicitly accepted.
**NEVER** claim transport uniqueness, deduplicate by delivery handle or use payload equality
as intent identity.

## Commit the publication obligation

1. When every committed change must publish, commit state and outbox entry in one transaction,
   use a durable CDC stream of the required committed change, or prove equivalent enlistment.
   **BAN** independent save/send, after-commit callbacks alone and in-memory publication queues.
   Verify rollback rules, actual connection scope and unique event ID through producer retries.
2. Resume from durable progress. Coordinate competing relays by atomic claim, partition
   ownership or the CDC protocol. Bound retries and retention. Cover source-log expiry,
   bootstrap continuity and concurrent changes during snapshot capture.
3. Retire intent only after required routing, durable confirmation and any enclosing commit.
   A buffered send or confirmed but unroutable message cannot satisfy that condition.
   A crash after publish can republish. Preserve event ID, key and sequence through recovery.

## Apply once within a named scope

Bind a stable intent ID to tenant, operation and canonical fingerprint. Derive distinct stable
IDs for separate downstream effects. Authorize before replaying results. Reject a conflicting
fingerprint without mutation or disclosure. For a local effect use one atomic transaction
for unique claim, mutation and retained result or checkpoint. **BAN** check-then-insert,
evictable deduplication for durable promises and early ack of required work.

| Durable state and observation                   | Next action                                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Absent                                          | Atomically claim. Persist remote intent before dispatch.                                                                 |
| Pending, concurrent equivalent request          | Return the documented pending result or bounded wait. Do not launch an independent effect.                               |
| Timeout, crash or indeterminate response        | Store or recover as unknown. Query authoritative status. Reuse the same key only under a still-valid provider guarantee. |
| Proven terminal result                          | Persist it and replay the agreed outcome. Separate response equivalence from business effect.                            |
| Provider has no safe retry or conclusive lookup | Stop redispatch, retain evidence and assign reconciliation with an escalation deadline.                                  |

Retain evidence through the longest end-to-end path including offline delay, retry, retention,
backup restore and manual redrive. Never expire unresolved intents merely because a TTL elapsed.
Beyond the provider's window use durable business uniqueness, reconcile or block replay.
For a 24-hour provider key and seven-day redrive, a lost reply on day one cannot authorize
a second debit on day two. Bound **arrival** of every attempt, including a paused worker's
late send. Without that bound or conclusive provider evidence, retain the original unknown
and block redispatch. A local epoch cannot invalidate a request already outside the ledger.

For settlement feeds check cutoff, completeness, finality and delivery delay before
treating absence as failure. Budget reconciliation through the last possible late
posting and repair. Recover abandoned relay claims. Validate envelope, scope, version,
size and identity before mutation. For cumulative offsets advance only across completed
prefixes or durably track gaps. Never lose an earlier unfinished effect to a faster one.

## Quarantine and verify

Distinguish invalid payload, transient failure, environmental outage and unresolved effect.
Quarantine poison work durably with protected original bytes or a recoverable reference,
identity, schema and evidence. Couple transfer and source progress atomically or make transfer
repeat-safe before advancing. On failed quarantine preserve progress and bound intake. Redrive
only after repair, compatibility, authorization, retention and ordering checks.

For publication, acknowledgement or deduplication changes **read and run**
`assets/DeliveryRecoveryChecks.java` per the failure-injection
instructions. Also race equal and conflicting requests at the real store. Crash at each commit
and ack boundary. Compare event identities, committed effects, pending work and replay responses.
