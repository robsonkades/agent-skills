# Node loss and origin protection

## The arithmetic, worked

Take a concrete cache tier and compute what one node's departure does to the origin. Use
your own numbers; the point is that the calculation exists, not these values.

First establish units: the example counts individual cache lookups, with no origin work on a
hit and one origin call per miss before coalescing or retries. A multi-key lookup, a batched
loader or an origin fan-out can break that relationship. Trace the actual miss path and count
origin operations and their cost; neither application requests nor cache command count is automatically origin
req/s. Use the hit rate for the candidate resident set, not an unchanged historical rate after
replicas have displaced entries at a fixed memory budget.

A hit can still trigger origin work: for example, the
[Caffeine 3.1.8 refresh contract](https://github.com/ben-manes/caffeine/blob/v3.1.8/caffeine/src/main/java/com/github/benmanes/caffeine/cache/Caffeine.java)
allows returning the existing value while a reload runs. If that loader calls the origin,
count its attempts too. Reconcile misses, refresh/revalidation and other origin streams in
both steady state and failure; their overlap and rates can change when a copy is lost.

Collect per-node lookup and hit counts over the same representative interval and routing
version. Compute the fleet hit rate as `sum(q_i × h_i)`, weighting each node's hit rate `h_i`
by its request share `q_i`; averaging node percentages can misstate it when traffic
is uneven. For Redis, [INFO stats](https://redis.io/docs/latest/commands/info/) exposes
`keyspace_hits` and `keyspace_misses`, which count key lookups. Use interval deltas, account
for resets, and verify that their scope matches the cache reads being modelled; server
lookup counters are not automatically application requests or origin calls.

```text
Given:
  request rate to the cache          R = 50,000 req/s
  steady-state hit rate              h = 0.95
  cache nodes                        N = 10   (consistent hashing, RF = 1)
  measured request share on node i  q_i = 0.10  (uniform example only)

Baseline origin load:
  R × (1 − h)                          = 2,500 req/s

Lose node i. Its measured request share has no cached copy:
  requests to the lost share           = R × q_i           = 5,000 req/s, all misses
  requests to the survivors            = R × (1 − q_i)     = 45,000 req/s
  misses from the survivors            = 45,000 × 0.05    = 2,250 req/s

Origin load immediately after the loss:
  5,000 + 2,250                        = 7,250 req/s   ≈ 2.9 × baseline
```

The arithmetic assumes fail-fast remapping, uniform miss rate on survivors and identical origin
cost per key. It applies when healthy shards remain usable and affected requests fall back to
the origin. If a cluster-wide health policy rejects queries across all slots, the affected
request population can approach the whole tier; if clients shed or fail requests instead,
those are errors rather than origin calls. Establish this behavior before substituting a node's
share; see the clustered-cache conditions in [topologies.md](topologies.md).
Heavy-tailed access can make `q_i` very different from key share or `1/N`. The estimate also
omits the following possible effects:

- **Second-order eviction.** The remapped keys land on the nine survivors, whose memory did
  not grow. If memory headroom is insufficient, eviction can lower survivor hit rate and
  raise origin load above 7,250 beyond the re-warm of one node.
- **Duplicate misses.** A hot key in the lost range is requested by many callers
  concurrently, and every one of them misses until the first fill completes. Without
  coalescing the origin sees the concurrency, not the key count. The 5,000 req/s already
  includes these requests: do not add a second duplicate multiplier to that request rate.
  Coalescing reduces origin calls; retries or explicit hedging may add calls beyond arrivals.
- **Retries.** If the origin starts failing or timing out, clients retry, multiplying the
  rate that caused the failure. [Retries and backoff](../retries-and-backoff/guide.md) owns the mechanism; here it is why the
  curve is not linear once the origin passes its knee.

For unequal node hit rates, retain the same one-call-per-miss model. With unchanged traffic
and survivor behavior, no usable copy for node i's share, and every affected lookup falling
back to the origin:

```text
baseline origin rate B = R × sum(q_j × (1 − h_j))
origin rate after losing node i = B + R × q_i × h_i
```

Only the previously successful hits become additional calls; adding `R × q_i` to `B` would
count that node's existing misses twice. At `R = 10,000`, a node with 25% of traffic and a
20% hit rate adds 500 calls/s, while one with 15% of traffic and a 90% hit rate adds 1,350.
The busiest node is not necessarily the worst node to lose. Compare each required failure
with the origin budget, including its query cost; do not apply this formula unchanged when
replicas, coalescing, retries, shedding or cluster-wide rejection change the miss path.

`B` counts only the modeled cache-miss stream. Reserve capacity for other origin consumers,
such as uncached requests or writes. With unchanged, equal-cost other traffic `U`, compare
`B + R × q_i × h_i + U` to total origin capacity, or compare the cache path to capacity after
reserving `U`. If using a measured all-origin baseline instead of `B`, do not add `U` again.
In the uniform example above, another 1,500 calls/s means 8,750 total calls/s: an origin with
an 8,000 calls/s SLO limit fails this rate gate even though 7,250 alone fits. Different query
costs require the measured mixed-workload budget, not raw call-count addition as a capacity proof.

The question is not just a scalar capacity check: can the origin serve this query mix and
concurrency for the rewarm duration while meeting its tail-latency/error SLO? If yes, RF=1 may be
legitimate; also test detection/remapping delay, during which callers may time out rather than miss.

Two derived numbers worth writing down next to the cache's configuration:

- **`R × q_max` — the largest measured node request share.** This is exposed traffic, not
  additional origin load; use the lost-hit calculation above for the simple fallback model.
  `R/N` is a planning approximation; more/smaller balanced nodes reduce it but increase
  connections and membership churn.
- **Approximately `R` at cold start — the initial full storm.** `R × (1 − h)` is the warm
  baseline, not the cold-cache load. This is the number for a regional
  failure, a `FLUSHALL`, or a cache-tier redeploy that does not warm. If nothing in the
  system can serve that full rate, cold start needs an admission/ramp plan before accepting
  the full offered load; an empty cache does not by itself make recovery impossible.

## The levers

| Lever                        | What it does                                                | Cost                                                                                                 |
| ---------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Replication factor > 1**   | A ready replica can preserve hits after detection/promotion | RF × memory; lag, promotion delay, reduced remaining capacity                                        |
| **More, smaller nodes**      | Can reduce worst-node request share if traffic balances     | More connections, more membership churn, more to operate                                             |
| **Request coalescing**       | Collapses concurrent misses of one key per coalescing scope | Cancellation/deadline/failure sharing; fleet-wide duplicates remain                                  |
| **Origin admission control** | Caps what reaches the origin, sheds or queues the rest      | Rejected or delayed requests — [Admission and shedding](../rate-limiting-and-load-shedding/guide.md) |
| **Gradual warming**          | Bounds the _rate_ of misses a returning node produces       | Longer period of reduced hit rate                                                                    |
| **Staggered restarts**       | Turns N simultaneous losses into N sequential ones          | A slower rollout                                                                                     |

Coalescing helps repeated concurrent misses for the same key within its scope; it does not
cap a storm of distinct-key misses. Origin admission must cover the aggregate work from
request misses, refresh/revalidation, retries and warming, with bounded queues and tenant fairness
where required. Compare that budget with measured origin capacity after reserving other consumers'
work. Local limits need a bounded aggregate across all active instances; a per-instance coalescer
alone supplies no such bound. Use the protection the failure estimate requires, rather than
introducing every lever.

## Warming a returning node

Before rejoining, establish which dataset the restarted node will expose and which way
synchronization flows. A replica is useful only while its cached data survives the restart
protocol. [Redis's replication documentation](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
describes a persistence-disabled primary restarting empty and then replacing its replicas'
datasets with that empty state; an automatic restart can even precede failure detection and
promotion. Healthy replica processes therefore do not by themselves prove warm recovery.
Verify persistence, restart/failover ordering and readiness for the deployed topology. Choose
recovery behavior against the origin budget and data contract; disposable cached values do not
make the resulting cold refill affordable. Do not infer that every cache must enable persistence.

An empty node rejoining a client-side ring can immediately take ownership without cached data.
Products that transfer slots or synchronize replicas have different rejoin behavior; inspect
the actual readiness and routing protocol. For an empty ownership target, options include:

1. **Rejoin gradually.** Bring the node back in stages so it takes a fraction of its
   keyspace at a time; use the measured request share of each stage, not just key count, to
   estimate misses. Verify that this client/proxy/product supports staged ownership and keep
   admission control in place; stages with a hot key can still exceed origin capacity.
2. **Pre-warm before advertising.** Fill the node from the origin, or from a peer, and only
   then add it to the membership. The correctness hazard is warming with values that go
   stale during the warm. Establish a cutover condition covering concurrent updates, deletes
   and late fills. If using version/tombstone checks to reject stale fills, cover absent
   entries too; a one-time invalidation replay followed by unsynchronized fills is
   insufficient. [Caching strategies](../caching-strategies/guide.md) owns that protocol. A short TTL is only acceptable when
   the resulting source-age window meets the contract and expiry reloads fresh data. Bound
   warming traffic and abort on lost origin headroom. Rollback routing must preserve the same
   read contract; the old owner may no longer be current.
3. **Let it miss, behind coalescing and admission control.** Simplest, and adequate whenever
   the measured request share and query mix fit remaining origin capacity.

Prefer rejoin below peak with an abort threshold. Emergency capacity restoration may justify a
peak-time rejoin, but gradual ownership and origin admission control must bound its cost.

## The test

Exercise node loss under representative load; assertions must include the **origin**, not only
the cache. A passing run establishes behavior for its workload and failure scenario only.

For a design or review request, deliver this as a proposed experiment. When execution is in
scope, use the authorized environment and target set, with a bounded fault duration, observable
stop conditions and a recovery action. A reachable production endpoint is not authorization to
crash or flush it. Stop injection when the agreed bounds are exceeded, then verify recovery;
ending the fault does not prove that routing, replicas or origin capacity have recovered.

```
1. Drive steady load matching the measured key distribution and lookup shape. Use a recorded
   distribution or a synthetic model that preserves its skew, keyspace and request-to-lookup
   mapping; a uniform generator is representative only when those measurements support it.
2. Wait for the hit rate to reach steady state. Record origin req/s as the baseline.
3. Crash one node without handoff, then separately simulate a slow/partitioned node; fail-fast
   crashes and timeout failures exercise different client pool and retry behavior.
4. Assert: origin rate, concurrency and queue depth stay below agreed bounds throughout.
5. Assert: client-visible error rate stays within the SLO, and p99 stays within budget.
6. Restore the node and assert recovery stays within the same bounds; record time to readiness.
```

The [Redis benchmarking guidance](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/benchmarks/)
also requires workload parameters that match the application; synthetic load is not inherently
invalid. Explicit targets and metric-based stop conditions are illustrated by
[AWS FIS experiment components](https://docs.aws.amazon.com/fis/latest/userguide/experiment-templates.html).
These are experiment-design controls, not a requirement to adopt that service.

For a migration, include concurrent updates/deletes and delayed fills across cutover and rollback;
assert the declared read contract on every still-routable owner, not just successful transfer.
For replicated restart/failover, verify the serving dataset and synchronization direction,
including a persistence-disabled primary restart where applicable. For clustered products,
probe unaffected slots as well as the failed shard: test the configured full-coverage and
promotion/quorum behavior instead of assuming that replica process health preserves hits.
Observe per-node memory, evictions/fill failures and foreground latency during copy rebuild;
remaining replicas can be reachable yet overloaded or killed by a process-memory limit.
When rack/zone tolerance is required, fail all members of that domain together and check
surviving routing paths, eligible copies and voting quorum. Do not infer correlated-failure
tolerance from a successful single-node test.

Origin/client bounds are the acceptance evidence. "The cache recovered" or a restored hit rate is
insufficient: recovery can be slow, fail, or succeed only after the origin violated its SLO.

Two variants worth running once each:

- **Rolling restart of the whole tier**, with the intended production pause between nodes.
  This is the scenario that actually happens, and the pause is the parameter under test.
- **Cold start**: origin plus empty cache, ramping load from zero. It establishes whether the
  system can be started at all in a full-recovery scenario, which is a different question
  from whether it survives one node.
