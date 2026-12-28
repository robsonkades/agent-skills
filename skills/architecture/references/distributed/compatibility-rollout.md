# Protect mixed versions and retained history

## Enumerate reachable pairs

Inventory deployed and rollback callers, intermediaries, handlers, schemas, durable records,
cached responses, snapshots, archives, DLQs and restored backups. List every writer → reader
pair that can meet during rollout, rollback or replay. Omit a pair **ONLY IF** deployment or
retention evidence excludes it. Include semantic defaults, keys, authorization and effects.

## Reject misleading compatibility signals

| Change                                     | Check before promotion                                                                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| API error, enum or retry hint              | Exercise unknown values through old clients. Do not turn an unknown remote outcome into rejection or automatic replay.                              |
| Field omitted, renamed or defaulted        | Compare old and new business results for absent, null, zero and explicit values. Reject silent reinterpretation.                                    |
| Protobuf field or presence change          | Preserve field numbers and reserve retired identities. Check binary and JSON paths separately, including unknown-field loss through intermediaries. |
| Avro reader or writer change               | Resolve historical bytes with the actual writer schema and each reachable reader. Verify defaults, unions, logical units and generated conversions. |
| JSON or registry policy change             | Verify effective subject, compatibility scope and history. Exercise real validators and mappings, including unknown properties and enum handling.   |
| Key, time unit, ID or partitioner change   | Verify stable identity, dedup lookup, ordering, placement and replay. Require a migration barrier where mapping changes.                            |
| Stream state or workflow definition change | Restore old checkpoints and in-flight steps. Keep readers and recovery handlers until their obligations end.                                        |

**BAN** equating a registry pass, a clean build or zero recent traffic with safe retirement.
A rollback binary may be unable to read newly committed state.

## Gate the transition

1. Expand the compatible readers and enforcement paths first where required. Keep old writes
   valid. Gate new production of incompatible values on demonstrated consumer readiness.
2. Backfill from a consistent cut with bounded work, durable progress and concurrent-change
   capture. Reconcile counts, contents and effects. For independent writes specify recovery.
3. Compare exposed and control cohorts by version, workload and failure domain. Set minimum
   evidence, maximum exposure, observation period and abort thresholds before shifting traffic.
   Count pending and delayed effects. Insufficient evidence blocks promotion.
4. Stop hazardous writes on a failing gate. Roll back only when the prior code can interpret
   current data and resume work safely. Otherwise contain and repair forward.
5. Retire the old path only after the longest supported replay and rollback horizon or a
   proven conversion. Preserve schema lookup and compatibility for retained history.

## Verify

Replay representative historical bytes through the actual serializers and handlers. Exercise
both reachable deployment orders, a retry across versions, interrupted backfill, rollback and
restore. Report the pair matrix, resulting effects, incompatible cases, stop decision and
remaining retention obligations.
