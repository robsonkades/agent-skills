# Recover progress without skipping work

## Identify the actual consumer

Inspect broker, client and connector versions, group or subscription type, delivery handle,
progress store, retention, offset reset and commit mode. Distinguish log position, receipt
lease and channel-scoped acknowledgement. Confirm which state is restored after takeover.
**BAN** inferring completion from dispatch to a worker, an empty poll or a successful batch
transport response.

## Advance only recoverable progress

| Mechanism                            | Commit rule                                                                                                                                                       | Failure transition                                                                                                                                                                                                        |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ordered log consumer                 | Advance per partition only through the completed prefix of delivered records. Commit the next safe position. Respect legitimate numeric gaps.                     | On partial failure retain or seek unfinished work. Withholding a commit alone may leave the local cursor ahead.                                                                                                           |
| Kafka read-process-write transaction | Commit produced records and safe consumed positions in the same cluster transaction. Verify committed-only visibility and disable independent offset advancement. | On confirmed abort restore input positions for still-owned partitions. On uncertain commit follow the client recovery contract for that same transaction. Stop fenced producers. Never blindly abort an uncertain commit. |
| Visibility lease                     | Budget prefetch, queue wait, work and acknowledgement. Bound extension by useful progress and the provider limit. Check current handle and each batch result.     | Expiry permits overlap. Deduplicate at the effect owner. A failed extension cannot establish exclusivity.                                                                                                                 |
| Stateful stream                      | Bind source positions, operator state and sink commit to a recoverable checkpoint or enforce repeat-safe sink effects.                                            | Restore a compatible checkpoint, replay and reconcile visible effects. Never include an external API in an engine guarantee without evidence.                                                                             |

For delivered offsets 8, 11, 12 with 8 and 12 complete, 11 remains unfinished. Do not advance
past 11. Retain completion in delivery order. A new assignment invalidates old completion
callbacks. A commit response lost after an effect leaves progress uncertain, even when that
effect is confirmed.

## Contain intake and ownership changes

1. Reserve capacity before pulling or use bounded broker credit. Count prefetched, active,
   parked, retried and uncertain work. Pause intake before exhaustion and maintain required
   group liveness. Check actual poll intervals under load, revocation and shutdown.
2. On revoke stop dispatch, drain within budget and commit only authorized progress. On lost
   ownership fence stale effects and recover from authoritative positions. Never let a late
   callback regress progress or acknowledge a successor's work.
3. Define poison-record behavior per key. Block, park durably or explicitly tolerate a gap.
   Preserve replay identity. Quarantine before advancing when loss is forbidden.
4. For windows and joins define event-time source, watermark advancement, idle partitions,
   allowed lateness, correction output and eviction. Bound state and skew. TTL eviction that
   discards a valid late match changes the result contract.

## Verify

Crash before effect, after effect and during commit. Rebalance with unfinished earlier work,
expire a lease while its worker runs, restore an old checkpoint and resume an idle partition
with late data. Check gaps, duplicate effects and state retention. Separate source lag,
checkpoint age, restore time, net drain and time to visible sink recovery.
