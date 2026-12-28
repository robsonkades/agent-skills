# Specify observable replication guarantees

## Preconditions

For each operation name the authoritative history, key range, durability point, read path,
client/session scope and maximum tolerated staleness or loss. Trace caches, projections,
fallbacks and transaction snapshots. Decide which acknowledged writes must survive failover.

## Calculate the actual quorum

- For fixed equal-weight voting membership use `q = floor(N / 2) + 1`. Tolerating `f`
  unavailable voters requires at least `2f + 1` configured voters with a communicating
  durable quorum. Exclude learners. Check correlated losses by location, including leader
  reachability, storage latency and remaining capacity.
- For membership changes check every intermediate configuration and catch-up rule.
  Apply the deployed protocol for joint, weighted or hierarchical quorums.
- `R + W > N` guarantees overlap only within the same fixed per-key replica set. With
  `N=3, W=2, R=2`, a partially replicated later write may appear in one read and vanish
  in the next. Require a version, concurrent-write and read protocol before promising
  linearizability. **BAN** treating fallback replicas or independent reads as a shared snapshot.

## Define each partition direction

| Path                           | Required decision and evidence                                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quorum reachable               | Identify who may commit, what survives promotion and which read validates current authority.                                                                              |
| Quorum lost                    | Reject new consensus commits. Specify fail-fast, bounded wait or explicitly permitted stale reads per operation.                                                          |
| Disconnected writers allowed   | Show the invariant survives concurrent writes and merge. Bound conflicts and specify repair. Disallow concurrent allocation of the same scarce right.                     |
| Client isolated after dispatch | Preserve unknown writes. Trace actual failover endpoints before interpreting success.                                                                                     |
| Healing or restore             | Fence the old history, reconcile committed prefixes, rebuild missing state and verify catch-up before admitting traffic. Never shrink membership to manufacture a quorum. |

## Enforce visibility

1. For read-your-writes carry a trusted commit/dependency token scoped to its history.
   Wait within budget for a **fully applied** watermark, then open a fresh snapshot. Fall back
   to a proven current path or reject. Cover monotonic reads with the highest observed token
   where required. A routing delay or session affinity cannot prove visibility.
2. For multi-source reads specify a coherent cut or expose independent versions. Measure
   end-to-end visibility including upstream lag, cache age, invalidation and delayed fills.
   An eventual convergence claim supplies no finite bound.
3. Fence stale fills, deletes and session saves with retained versions or generation changes.
   Race revocation against delayed saves. Define the unavailable-store response per operation.
   Rebuild from a consistent snapshot plus a gap-free change stream. Resnapshot on lost history.
4. Bound aggregate origin calls on misses and cache-node loss. Coalesce compatible loads,
   cap distinct keys and stagger warm-up. Never serve stale authorization past its allowed bound.

## Verify

Lag one replica, switch clients, isolate minority reads and writes, lose a commit response,
promote, then heal. Capture invocation and return histories **during** the split. Check allowed
values, acknowledged-write survival, denied writes, session guarantees and recovery time.
A converged final snapshot cannot establish earlier safety.
