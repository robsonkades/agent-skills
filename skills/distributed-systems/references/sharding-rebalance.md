# Move ownership without losing writes

## Preconditions

Identify the routing authority and every path that reads or mutates a key, including indexes,
repairs and background jobs. Prove the capacity or locality constraint before adding shards.
Measure offered and completed work, bytes, CPU, wait and latency by owner and hot key.
Distinguish one hot key from uneven range placement and fleet-wide overload.

## Choose the repair

- For a hot read key bound replication or cache load under the declared stale-read policy.
  For a hot write key **BAN** salting unless split updates preserve the invariant, order
  and a verified merge. Extra partitions alone cannot split a serialized operation.
- For placement skew freeze key encoding, normalization, hash, weights, tie-breaking and
  failure-domain rules. Verify golden key → primary → ordered replica vectors across clients.
  Recalculate moved keys, traffic and storage, including temporary copies and rebuild costs.
- For multi-key writes, uniqueness and secondary indexes identify an enforceable owner or
  explicit recovery protocol. Validate scatter reads and pagination against the actual
  coverage and snapshot contract. Never infer disjoint ownership from server identity.

## Persist a restartable migration

| State    | Required transition                                                                                  | Failure response                                                                                            |
| -------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Plan     | Record old and proposed maps, epoch, ranges, authority and abort limits. Check destination headroom. | Reject conflicting moves. Keep the old map active.                                                          |
| Copy     | Snapshot a consistent cut and capture subsequent mutations including deletes and key changes.        | Resume from verified progress. Recapture after a log gap.                                                   |
| Catch up | Apply changes repeat-safely. Bound bytes, concurrency and lag. Compare contents at a common cut.     | Pause on saturation, divergent state or endangered retention.                                               |
| Transfer | Quiesce or fence old writes, drain through a final barrier, verify and activate the new owner.       | Reject stale epochs even through cached routes. Reconcile in-flight unknowns.                               |
| Retire   | Verify visibility, late requests, rollback horizon and client convergence.                           | Retain recoverable evidence. Reverse through a new epoch and catch-up, never by restoring an old map alone. |

Use a supported store transition where available. **FORBIDDEN** to rely on independent
application dual writes or simultaneous cache invalidation. Specify bounded redirects, retries
and behavior while clients disagree about the map. Routing alone cannot fence a writer.

## Verify

Kill the mover after each transition. Delay an old write past cutover, delete during copy,
isolate the map service and read via a stale client. Reconcile accepted writes, resurrected
deletes, duplicate effects, per-range coverage and cross-shard results. Record movement,
remaining capacity, recovery time and the last safe abort point.
