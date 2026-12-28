# Enforce order through replay

## Establish the ordering contract

Name the entity or stream, mapping epoch, authoritative sequence source and the exact
observation requiring order. Trace producer admission, append, delivery, parallel completion,
sink commit and downstream visibility separately. **NEVER** derive business order from
arrival time, sorted timestamps, a trace ID or one consumer assignment.

At-least-once permits duplicate delivery. It says nothing about order. Test duplicate-only,
reorder-only and combined histories independently wherever the transport or execution permits.

## Choose and enforce one application rule per effect

| Contract                       | Atomic application rule                                                                                                                   | On missing or late data                                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Every transition matters       | Require the authoritative predecessor and unique event ID. A contiguous sequence permits `v == current + 1` only within its source epoch. | Park gaps within byte, age and count limits. Replay missing transitions or reconcile. Never skip silently.      |
| Complete replaceable snapshots | Accept a newer authoritative version. Check equal-version content and retain delete watermarks.                                           | Reject stale fills. Quarantine conflicts. Prove intermediate notifications can be omitted.                      |
| Causal dependency              | Carry and validate predecessor context across services.                                                                                   | Wait within budget, fetch dependencies or expose an incomplete result. Concurrent versions may be incomparable. |
| Convergent state               | Demonstrate associative, commutative merge and duplicate safety or atomic deduplication.                                                  | Preserve merge metadata through compaction, expiry and rebuild. Test forgotten tombstones.                      |

**BAN** using maximum version alone to process deltas. A higher balance snapshot may supersede
a prior balance, while a second credit cannot replace the first. Timestamp winner selection
requires explicit acceptance of lost updates, uncertainty and tie handling. It cannot prove
causality. Guard each external effect even when final stored state converges.

## Move or rebuild history

1. Inspect actual key bytes, partitioner and partition count for every producer. During
   remapping, seal the old epoch, drain to a recorded barrier or enforce an equivalent
   handoff. Include retries, parked keys and straggling workers.
2. For authoritative event logs, atomically check expected stream version and command ID on
   append. After conflict reload and recheck identity before deciding again.
3. Restore a verified snapshot with its matching epoch and position. Replay to a declared
   cut, reconcile gaps and join live input without loss. Keep effect dispatch disabled or
   safely deduplicated during rebuild. Preserve historical schema readers and delete semantics.
4. Switch readers only after comparing visible results and required effects at the same
   position. Keep the rollback target current or block rollback.

## Verify

Enumerate small permitted histories or retain generated seeds, fixtures and failing traces.
Test two producers racing, duplicate v1 after v2, v3 before v2, conflicting equal versions,
a missing predecessor, deletion followed by delayed fill and restart across an epoch change.
Compare incremental processing with a cold rebuild. Check every required intermediate effect,
gap age, parked-key capacity and disposition after the recovery deadline.
