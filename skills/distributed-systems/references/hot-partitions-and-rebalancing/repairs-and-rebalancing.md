# Repairs, and moving a partition safely

## The repairs, with their prices

| Repair                  | Selected when                                                                   | Price                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Request coalescing      | Concurrent reads whose shared result meets every caller's contract              | Shared failure/latency/cancellation; identity and per-caller freshness                                   |
| Cache in front of key   | Read-hot, value tolerates a TTL's staleness                                     | Staleness, invalidation, memory — [Caching strategies](../caching-strategies/guide.md) owns the decision |
| Read replica of a shard | Read-hot and replica consistency/lag satisfies the read contract                | Lag and stale routing become observable — [Consistency models](../consistency-models/guide.md)           |
| Key salting             | Write-hot single key, reads rare or aggregate                                   | Full-key reads fan out; known-item reads may route directly                                              |
| Dedicated shard         | One named, persistently large or hot tenant; the set is small and slow-changing | An operational special case in routing, capacity and runbooks                                            |
| Composite shard key     | One tenant is too large for any shard and its data subdivides naturally         | A migration — [Sharding and partitioning](../sharding-and-partitioning/guide.md)                         |
| Partition split         | Store supports online split and the hot region is a contiguous range            | A move while serving; see below                                                                          |
| Scoped admission        | Dominant key/tenant, or aggregate pressure on a shard, index or owner           | Rejected work and fairness — [Admission and shedding](../rate-limiting-and-load-shedding/guide.md)       |

Coalescing can remove burst duplication without retaining completed results, but it is not free:
one slow request delays all waiters and one failure fans out to all of them. Include tenant,
authorization scope, consistency level and representation in the key; decide whether one
waiter's cancellation cancels shared work; bound waiter count and execution time.

Matching consistency labels do not prove compatible read points. A dispatched read may have
selected its snapshot before a later caller arrives. For linearizable reads, join it only if
its read point is known to satisfy the later invocation; otherwise issue a fresh read. For
session or bounded-staleness contracts, validate each caller's minimum position or freshness
bound rather than treating the shared operation's start time as that caller's start time.

Controlled counterexample: read A captures v1 and stalls before delivery; a write of v2 then
acknowledges; read B starts afterwards and joins A's pending result. Returning v1 can be valid
for A but violates B's linearizable contract. If B instead explicitly permits a snapshot of
that age and has no stronger session requirement, sharing can be valid after checking the
actual bound. Test this late-join case separately from ordinary simultaneous reads; see the
[strong/stale read distinction](https://docs.cloud.google.com/spanner/docs/reads), applying
the actual target store's guarantees.

Admission scope follows the bottleneck: a dominant key or tenant can justify a focused limit,
but several individually compliant keys can still overload their shared owner. Protect the
owner's aggregate work/concurrency budget where needed, without assuming unused capacity on
another node is available to this request. Combine that protection with required tenant fairness;
do not infer recovery from a lower skew ratio after rejecting useful work.

## Salting, written out

Split one logical key into S bucket keys only if its operations can be partitioned without
breaking required invariants. These are partial Java 17-compatible snippets: `stableHash`,
`store`, `Entry` and key encoding are application-defined; S must be positive and the layout
and hash stable across writers, readers and retries. They illustrate one established salted
layout, not the migration from an existing unsalted key or between layouts.

```java
// Write: a stable entity/event id gives deterministic retry routing. Random selection needs
// the chosen bucket to be persisted with the idempotency record.
int bucket = Math.floorMod(stableHash(eventId), SPLIT_FACTOR);
String writeKey = key + '#' + bucket;

// Full-key read: sequential, bounded example; store.get returns a non-null bounded list.
// A known entity id can instead route directly to its calculated bucket.
List<Entry> merged = IntStream.range(0, SPLIT_FACTOR)
        .mapToObj(i -> store.get(key + '#' + i))
        .flatMap(List::stream)
        .toList();
```

Consequences to accept before shipping it:

- **Full-key reads require S bucket queries**, including pagination where needed. The
  sequential snippet accumulates service times; concurrent fan-out approaches the slowest
  branch plus coordination only with enough concurrency. Bound concurrency, result bytes,
  deadlines and partial-failure behavior. Known-item reads may calculate one bucket.
- **Buckets are not physical partitions.** The store's routing determines where each bucket
  lives; distinct keys can share a shard, and a suffix ignored by the routing key adds no
  distribution. Verify placement or observed load against capacity before crediting salting
  with extra headroom. S is not a promise of S-fold throughput.
- **Derived writes must also fit.** Inspect secondary-index keys and capacity for each affected
  write path. A salted base-table key can still feed the same unsalted index hotspot. Index
  sharding has its own query fan-out, ordering/uniqueness and migration costs; confirm the
  constrained resource using [the detection guidance](detecting-skew.md) before changing layouts.
- **Enabling or disabling salting also changes the layout.** Version the routing metadata
  for each affected key, including its salted/unsalted mode and S. Migrate with a safe cutover,
  or explicitly read all coexisting layouts while preserving the required merge semantics;
  suppress duplicate copies by stable entry identity where needed. A reader using only the
  new layout can miss old data. Keep each operation's original route and idempotency outcome
  resolvable rather than recomputing a timed-out retry under the new configuration. Prevent
  incompatible writers from continuing on a retired layout. Retire it only after data is
  reconciled and the supported client/retry window is handled. Coexistence increases read
  and operational costs; a configuration toggle alone does not implement this transition.
- **Independent entries or mergeable updates are required.** Counters, event streams and append-only lists
  can have defined merges, but global ordering, uniqueness and atomic aggregate checks no
  longer come for free. A single mutable value does not: S copies can disagree.
- **Retries must return to the same bucket.** Randomly choosing again can duplicate an event
  across buckets and defeats per-bucket idempotency. Persist the choice or derive it from a
  stable operation/entity identifier. Stable routing alone does not suppress a duplicate
  append or increment: preserve the operation's natural or enforced repeat semantics
  ([Idempotency](../idempotency/guide.md)). A timed-out attempt may already have applied; retain its original layout
  and outcome evidence when reconciling or retrying across a move.
- **Salt selectively.** Configure the identified hot keys, but apply additions and removals
  through the layout transition above. Avoid charging every read the fan-out to fix one key.

## Moving a partition while it serves

The correctness problem in a live migration is the **double-ownership window**: an interval
during which both the old and the new owner believe they own the partition. A write committed only at the old owner after target activation may be absent from the
serving state even if retained in the source log. Durable logging alone is not reconciliation.

Illustrative single-authority protocol; use the store's supported migration mechanism and
verify equivalent guarantees rather than layering an incompatible custom epoch scheme.

Define read routing at each phase too: inspect client/proxy map caches, read replicas and
direct source endpoints. A write fence does not stop a retained source from returning old
values after target activation. Preserve the accepted contract ([Consistency models](../consistency-models/guide.md)): use
supported redirection or freshness/session-position checks where required. Serving an older
copy can remain valid for a permitted stale-read contract, but establish its data freshness,
not just the age of the routing map. Retention alone supplies no evidence of post-cutover
progress; route elsewhere or reject when the required freshness or session position cannot
be established.

Sequence:

1. **Bump the shard map to version v+1**, with the partition marked _migrating_, old owner
   still authoritative. Clients keep reading and writing to the old owner.
2. **Bulk-copy the partition**, throttled, from a consistent snapshot. Record the snapshot
   position.
3. **Stream the changes since the snapshot** and measure backlog, incoming change rate and
   target apply rate. A stable lag alone is not cutover readiness: budget the final write
   drain, catch-up, verification and publication within the permitted interruption window.
   Backlog divided by apply rate estimates catch-up after arrivals stop, under that rate
   assumption; live catch-up depends on the net apply-minus-arrival rate. Leave headroom for
   variability and delay cutover if the supported bound does not fit.
4. **Establish the cutover fence.** Stop admission at the old epoch (or use a store-supported
   atomic ownership transition), drain accepted writes and persist the final change
   position. Clients may observe retryable errors, deadline expiry or latency; a short freeze
   does not guarantee success, so preserve idempotency and remaining deadlines.
5. **Apply through the final change position**, then verify equivalent state at that cut
   (row counts and a checksum over the same key range and representation, not a spot check).
6. **Publish version v+2** with the new owner authoritative. Every commit path validates the
   current ownership epoch; the old owner rejects all mutations for the moved partition,
   including a request carrying a newer map but routed to the wrong endpoint. A paused client
   or owner must be unable to commit. The general mechanism is
   [Locks and leases](../distributed-locks-and-leases/guide.md).
7. **Unfreeze, reconcile, and retain the source under quarantine.** Delete it only after the
   rollback window and restore evidence pass. The old copy is not automatically a rollback:
   after cutover it lacks new writes. Roll back by assigning a new epoch and reverse-copying
   or replaying the post-cutover log, never by reactivating v+1.

Stop-the-world migration — reject writes, copy, resume — is the correct choice when the
partition is small enough for the agreed maintenance/degraded-service budget and lost
availability is acceptable. It is simpler than live migration, but client timeouts do not
make it transparent. Choose deliberately; every live state needs an epoch check and a
restartable, idempotent transition.

## Throttling and hysteresis

- **Throttle the copy in bytes or rows per second** and treat it as production load against
  both the source and the target. An unthrottled rebalance can cause a second incident.
  After completion or abort, restore temporary throttles according
  to their owner and the store's supported protocol; do not remove unrelated limits. Kafka
  4.3's reassignment tool removes its reassignment throttles when `--verify` confirms the
  reassignment has completed; leaving them behind can throttle ordinary replication.
  Check the deployed tool/version.
- **Cap concurrent moves** using the store's supported replica-transition protocol and
  required healthy-copy/quorum/failure-domain budget. One replica at a time is a conservative
  policy, not a universal implementation requirement.
- **Control rebalance churn.** Reuse adequate controller behavior; sustained triggers,
  cool-downs and a projected improvement margin can prevent chasing noisy skew. Evaluate
  copy cost and SLO headroom as well as balance, rather than requiring one controller design.
- **Give the balancer a rate limit on its own decisions**, and an off switch that an operator
  can reach without a deploy. Define safe pause/abort behavior for moves already in progress;
  stopping new decisions does not settle their ownership transitions.

## Proving the repair

- Replay the incident's traffic shape — the recorded per-key distribution, not a uniform
  load — against the repaired system when existing evidence is insufficient. Evaluate
  per-shard headroom and the declared request/SLO/admission contract, including offered,
  admitted, completed, rejected and timed-out work. A lower max/mean caused by dropping work
  is not recovery; a tolerable intentionally skewed distribution need not become uniform.
  Uniform traffic alone misses intrinsic popularity skew and cannot establish that its
  repair works, though it can still reveal placement or capacity imbalance.
- For the migration path, inject the failure that matters: pause a client between reading the
  shard map and issuing its write, complete the cut-over, then release it. Assert it cannot commit under stale authority: reject it or safely reroute with epoch and
  idempotency checks. A migration test that does not include a stale writer has not tested the fencing.
- Exercise stale read routing separately using an isolated key with no competing writes:
  cache the old route, complete cutover, acknowledge a changed value at the target, then begin
  the read. A linearizable read must see that value; an overlapping read is a different case.
  For permitted bounded-stale reads, check
  both allowed and expired freshness, including the supported redirect/rejection behavior.
- Crash and restart the controller after every state transition. Resume from a durable
  migration record without repeating destructive steps; verify that source and target
  checksums use a stable snapshot/cut position rather than racing live writes.
- Model migration bandwidth and write amplification against foreground SLO headroom. Abort
  or reduce rate when replication lag, queue age or error-budget burn crosses its guardrail;
  do not let the controller optimize balance by violating durability.

## Primary references

- [AWS Builders' Library: fairness in multi-tenant systems](https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/)
  — distinguishes workload quotas, shared-resource placement and overload protection.
- [Vitess 22 topology service](https://vitess.io/docs/archive/22.0/reference/features/topology-service/)
  — distinguishes per-query serving from startup/background discovery and metadata recovery;
  global and local outage guarantees differ.
- [Vitess 22 MoveTables traffic switching](https://vitess.io/docs/archive/22.0/reference/vreplication/movetables/)
  — traffic switches can select tablet types; read lag and write cutover are separate checks.
- [Spanner read types](https://docs.cloud.google.com/spanner/docs/reads)
  — distinguishes reads observing prior committed writes from explicitly stale reads; use
  the target store's contract rather than assuming this guarantee for every shard or replica.
- [Apache Kafka 4.3 operations: partition reassignment throttling and cleanup](https://kafka.apache.org/43/operations/basic-kafka-operations/)
- [Amazon DynamoDB adaptive capacity and hot-item limits](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/burst-adaptive-capacity.html)
- [Google Cloud Spanner: schema design and hotspot avoidance](https://cloud.google.com/spanner/docs/schema-design)
- [DynamoDB random and calculated write sharding](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-sharding.html)
  — distinguishes full-key queries from directly routed item reads; apply the semantic
  distinction without assuming DynamoDB mechanisms exist in another store.
- [DynamoDB partitions and data distribution](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
  — the partition key feeds the store's hash-based placement; a bucket key is not a physical
  partition identifier. Validate other stores against their own routing rules.
