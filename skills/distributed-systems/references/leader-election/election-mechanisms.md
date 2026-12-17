# Mechanisms, and the alternatives to electing at all

## First: the ways not to elect

One active worker can impose a capacity ceiling and failover gaps. These alternatives remove
the application-wide singleton or delegate coordination; they do not eliminate all ownership
changes or the need to protect concurrent effects.

First check whether the existing owner already meets the safety, capacity and failover
contract. Keep an adequate coordinator when avoiding duplicate load or another operational
requirement justifies it; use the alternatives below for a concrete unmet requirement.

| Alternative                                              | Selecting condition                                                                                                                | What you give up                                                                                                               |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Partition the work by key                                | The job is a sweep over entities and can be assigned in durable ranges/buckets                                                     | A rebalance protocol with fencing when membership changes ([Sharding and partitioning](../sharding-and-partitioning/guide.md)) |
| Make the job idempotent and run everywhere               | Repeated and concurrent runs preserve the invariant and their combined load is acceptable ([Idempotency](../idempotency/guide.md)) | Wasted duplicate work proportional to N                                                                                        |
| Move the singleton into a component that already has one | A broker with one consumer per partition, or a database job scheduler, already elects internally                                   | A dependency on that component's semantics, which must be read                                                                 |

The first is often skipped. A large reconciliation can use stable buckets or claimed ranges,
but throughput is not automatically N times higher: database contention, skew and downstream
limits remain, and naive `hash(key) % N` remaps most keys whenever N changes.

## Election scope is not contender identity

Inspect the effective configuration on all candidates, including old and new deployments:

- **Election scope** identifies the protected role: store/cluster, tenant or namespace, and
  lock key/resource name. Candidates whose work overlaps must contend through one authority
  for that role. For example, Kubernetes Leases `billing/reconciler-v1` and
  `billing/reconciler-v2` are independent elections even if both mutate the same invoices.
  Keep a suitable shared scope stable across rollouts, or migrate with a quiescence/fencing
  protocol. Distinct scopes are appropriate for genuinely disjoint partitions with safe rebalance.
- **Contender identity** identifies one live incarnation within that scope. For clients that
  recognize ownership by identity, use the client's supported unique incarnation identity and
  keep it stable for that participation. A shared application name, cloned configuration or a
  reused host/pod name can conflate two overlapping processes. In client-go 0.33.0,
  `IsLeader()` compares the recorded holder identity with the local identity; that match also
  affects acquisition/renewal decisions. Reused identities therefore cannot be dismissed
  as a metrics-only issue. Verify the actual Java client's semantics rather than importing this
  algorithm by assumption.

An owner identity is neither an ordered fencing token nor the stable work ID used for replay
deduplication. Changing election scope can also reset token history; coordinate the transition
with the sinks before admitting work. When changing these settings, test old/new candidates
together and inspect resolved scope/identity as well as resource effects. Shorter leases cannot
repair candidates that never contend with one another or are mistaken for the same holder.

## Comparing mechanisms

| Mechanism                               | Where the decision lives                      | Fencing token                                                                                     | Typical failover                      | Adequate for                                                                                        |
| --------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Coordination-store lease (etcd, Consul) | A quorum-backed session/key with expiry       | A revision/index may be usable if selected monotonically and propagated                           | Remaining grant plus coordination     | Critical singleton when every sink enforces a derived term                                          |
| ZooKeeper ephemeral sequential znode    | Ensemble session plus ordered contender nodes | Sequential suffix or suitable transaction ID can identify a term, with namespace/wrap assumptions | Session expiry plus watch/election    | ZooKeeper estate with a recipe and resource-side enforcement                                        |
| Kubernetes `Lease` object               | The API server (etcd underneath)              | Not by itself: the record holds an identity and a duration                                        | Lease duration minus renewal progress | Controller-style singletons whose work is idempotent or separately fenced                           |
| ShedLock-style row with an expiry       | One row in your existing database             | No                                                                                                | `lockAtMostFor` remainder             | Scheduled jobs that are idempotent or tolerate a skipped or duplicated run                          |
| Database row/advisory lock held open    | Transaction or session, depending on lock API | No automatic external-sink fence; authority must be enforced with the effect                      | Transaction/session termination       | An existing database owner whose lifetime, connection cost and authority protocol meet the contract |

Three things the table is saying:

- A monotonic revision is only a candidate token. Bind it to a successful acquisition of this
  role by this participant; every command must carry that term, and each sink must atomically
  reject terms older than its current one.
  Activate the successor's term at the sink before useful work: a highest-seen-term check
  alone cannot reject an old term that arrives before that transition.
- Mechanisms establish who _should_ lead; none automatically fences arbitrary databases,
  object stores or external APIs.
- Failover depends on remaining lease/session detection, coordination, state recovery, warm-up
  and backlog. A mechanism and its timing configuration jointly determine it.

**Check where candidacy becomes acquired leadership.** In etcd's Go concurrency client 3.6.0,
`Campaign` creates or reuses a candidate key and records its creation revision before waiting
for older candidates to disappear. Its successful return is the acquisition boundary; a
positive `Rev()` or an existing candidate key alone is not that event. `Leader` and `Observe`
report leader state, which may belong to another participant. Accept acquisition only for the
still-valid local participation, then activate its term at the sink before admitting work.
Do not advance a sink's fence while merely queued for election: that can exclude the current
leader before a successor is authorized or ready. Inspect the corresponding completion/callback
contract in the actual Java client; these Go method names are not a Java API recipe.

After acquisition, `Rev()` identifies the candidate key's **creation** revision. A key's
modification revision or a read/watch response's store revision serves a different purpose:
value changes or unrelated writes can advance revisions without awarding this process a new
term. Do not refresh a command's authority from such observations. A stalled former holder
could otherwise attach a number larger than the real successor's term and defeat a
highest-seen-term sink. Keep delayed commands bound to their acquired term and test rejection
after successor activation. This token discipline complements the validity, sink activation
and replay contracts; a successful campaign is not a perpetual grant.

For example, PostgreSQL 17 row locks last until transaction end (with savepoint rollback
exceptions), while advisory locks can use transaction or session scope. Session advisory locks
can outlive a transaction and need a live owning session; holding one for hours is a connection
and lifecycle decision, not automatically an invalid mechanism. A long transaction has its own
costs. Advisory locking is cooperative and does not itself fence writes by clients that ignore
it, nor arbitrary external sinks; verify the actual atomic authority/effect protocol.

## ShedLock and the "don't run this twice" family, stated plainly

ShedLock is not leader election, and its own documentation is explicit that it is not a
distributed scheduler and does not promise a task runs only once. What it is: a lock **per task
execution**, stored as a row with a name, a holder and a `lock_until` timestamp, with
`lockAtMostFor` as the expiry that stops a crashed node blocking the job forever.

That row describes the JDBC provider; ShedLock also has other providers with different time
and storage semantics. Pin the actual provider/version. With supported JDBC providers,
`usingDbTime()` uses database time and avoids relying on synchronized application clocks.

That expiry is a lease, and it has the lease defect: a node still executing when `lockAtMostFor`
elapses is not stopped, so a second node can start the same job while the first is still inside
it. There is no token, so nothing downstream can reject the slow one.

Consequences for configuration and design:

- A contender finding the lock held skips that invocation; it does not wait in a queue for a
  later turn. If every scheduled interval must be processed, define durable pending work or
  catch-up elsewhere. A later cron trigger does not by itself recover the missed interval.
- Set `lockAtMostFor` from execution-duration evidence and a justified margin, and instrument
  overruns. Observed maxima are not hard execution bounds. No finite value proves a hung/paused
  job has ended; too low creates overlap, too
  high delays recovery. For unbounded work, redesign into bounded resumable units or add
  renewal plus a separately enforced fence.
- `lockAtLeastFor` keeps the lock for a minimum interval measured from acquisition, even
  after a fast task finishes, and can prevent
  closely spaced sequential runs caused by schedule/clock differences. It does not establish
  exactly-once execution or protect work that outlives the maximum lease.
- It is adequate when a duplicate or skipped run is survivable: idempotent aggregation, a sweep
  that reconciles to the same state, a notification with its own dedup key. It is not adequate
  when a second concurrent run corrupts data — then fence at the resource, and the lock becomes
  an optimisation rather than the control.
- It does not make a `@Scheduled` method a singleton _role_. A long-lived poller or connection
  needs a lifecycle/ownership protocol if exclusivity is required; an ordinary consumer group
  or local cache may need no additional election.

## Work recovery across handover

Fencing and work identity answer different questions. A fence identifies current authority;
a durable operation ID or `(job, scheduled interval)` identifies the same work across retries
and leader changes. Do not generate a fresh deduplication identity merely because the term changed.

For example, term 17 commits an interval's effect and crashes before saving its completion
checkpoint. Term 18 activates its fence and replays that interval: the fence correctly accepts
the new leader, but the business effect may occur twice. Saving completion before the effect
instead can lose work on a crash; a checkpoint alone does not close either window.

Reuse an existing invariant-preserving recovery protocol: atomically commit effect and completion
when the resource supports it, use stable operation-scoped idempotency for replayed effects, or
reconcile an uncertain outcome when the contract allows it. Route implementation detail to
[Idempotency](../idempotency/guide.md); election does not make a remote effect and a local checkpoint transactional.
Define whether missed intervals are skipped, coalesced or caught up and how recovery fits the
failover budget. Repeat-safe reconciliation with acceptable missed intervals need not acquire a
new per-interval ledger. Check the chosen protocol at the effect/checkpoint crash boundary.

## Decision block

```text
Use a coordination-store lease (etcd/ZooKeeper/Consul) when:
- a second concurrent actor would corrupt data, and the resource can check the store's
  revision as a fencing token
- you already operate the store, or the singleton is important enough to justify operating one
Use the Kubernetes Lease (or a controller framework built on it) when:
- the workload already runs on Kubernetes, the API server is an acceptable dependency, and the
  work is idempotent or fenced by its own resource
- the failover budget tolerates the lease duration, and warm-up is short
Use a ShedLock-style row when:
- the unit is a scheduled job, not a long-lived role
- a skipped or duplicated run is recoverable, and you can state what a duplicate costs
- you want no new infrastructure: the database you already have is the whole mechanism
Elect nothing when:
- the work partitions safely by key (Sharding and partitioning), or concurrent repeated runs
  preserve the invariant at acceptable cost (idempotency)
```

## Reviewing an existing election

Apply the items affected by the request, reusing adequate evidence. Report a material gap or a
supported no-change conclusion; a mechanism review does not require every rollout/failure test.

- [ ] The local admission deadline accounts for documented provider, clock-rate and bounded
      work/quiescence assumptions; the sink remains safe if a pause prevents the holder stopping.
- [ ] A failed renewal never extends the conservative deadline; admission stops early enough
      to quiesce before it.
- [ ] Every externally visible write is protected by effective sink-side authority/fence
      enforcement, or repeated and concurrent effects preserve the required invariant.
- [ ] Local role/term metrics are correlated with useful progress and resource-side fence
      evidence; a sampled `sum(is_leader)` is not proof of exclusivity.
- [ ] Observed timing distributions support the churn/failover estimate, not a safety proof;
      any hard bounds have independent justification and the failover budget is explicit.
- [ ] Shutdown stops admission, checkpoints/quiesces, then releases or safely expires authority.
- [ ] New or changed stale-owner protection has evidence from an applicable partition/pause
      test that asserts at the resource, or the unexecuted check is reported as a limitation.

## Version and provider questions

Kubernetes `Lease` is a persisted coordination record, not an etcd TTL key automatically
deleted when `leaseDurationSeconds` passes. The election client interprets the record and
renewal timing. For example, client-go uses locally observed changes and explicit
LeaseDuration/RenewDeadline assumptions; its documentation explicitly disclaims fencing.
Inspect the Java client's corresponding algorithm rather than treating API persistence as
proof of exclusive execution.

- Does the API use a TTL lease, session liveness, database transaction or controller-specific
  renew deadline, and whose clock decides expiry?
- Is the returned revision monotonic across delete/recreate, failover, namespace recreation
  and integer wrap for the system's lifetime?
- Does graceful shutdown release immediately, and can an orchestrator reuse the same static
  identity while the old process still lives?
- What happens when the coordination store is available to one candidate but the protected
  resource is available to another?
- Can the protected resource enforce authority atomically with the effect, or do repeated
  and concurrent effects preserve the required invariant? If neither holds, election alone
  cannot establish that invariant.

## Primary references

These are reviewed source versions, not upgrade requirements; confirm the deployed client and
provider's contract before transferring a behavior to it.

- [etcd 3.6.0 concurrency election source](https://github.com/etcd-io/etcd/blob/v3.6.0/client/v3/concurrency/election.go)
- [etcd 3.6.0 response-header revision contract](https://github.com/etcd-io/etcd/blob/v3.6.0/api/etcdserverpb/rpc.proto)
- [etcd 3.6.0 key creation and modification revisions](https://github.com/etcd-io/etcd/blob/v3.6.0/api/mvccpb/kv.proto)
- [Apache ZooKeeper 3.9.3 recipes: leader election](https://zookeeper.apache.org/doc/r3.9.3/recipes.html#sc_leaderElection)
- [ShedLock 6.10.0 README and behavioral guarantees](https://github.com/lukas-krecan/ShedLock/blob/shedlock-parent-6.10.0/README.md)
- [client-go 0.33.0 election timing and fencing limitations](https://github.com/kubernetes/client-go/blob/v0.33.0/tools/leaderelection/leaderelection.go)
- [PostgreSQL 17 explicit locking: row and advisory lifetimes](https://www.postgresql.org/docs/17/explicit-locking.html)
- [Amazon Builders' Library: stable request identity and atomic recording of effects](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)
