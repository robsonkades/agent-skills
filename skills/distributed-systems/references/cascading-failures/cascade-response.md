# Recognising and stopping a cascade in progress

## Is it a cascade?

Dependency failure, insufficient capacity and a cascade can overlap on the same error-rate
graph. Identify the feedback edge before choosing which work to reduce or capacity to restore.

| Observation                                         | Candidate explanation                                          | Discriminating evidence                                                                                    |
| --------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Attempts per logical call rise                      | retries, changed fan-out or routing                            | trace attempt ownership and compare the same operation mix and measurement boundary                        |
| Goodput falls as offered load rises                 | wasted work, resource retention or lost capacity               | align useful completions with retry work, CPU/GC, occupancy and healthy capacity                           |
| Unrelated endpoints wait on pools                   | shared executors, connections or infrastructure                | identify the shared resource and which operations hold it; utilisation alone does not identify the cause   |
| Queue age rises or a bounded queue stays full       | input exceeds current drain capacity                           | compare arrivals, completions, expiry and rejection for the same queue                                     |
| Errors persist after the trigger clears             | feedback/backlog, an unrepaired dependency or changed workload | verify external load and usable capacity against the healthy baseline; measure whether backlog is draining |
| Ejections or crashes are followed by more ejections | remaining instances inherit enough load to fail too            | align routing changes, ready-instance count and per-instance demand over time                              |
| Blast radius exceeds the apparent call graph        | shared dependency, common deploy or propagating failure        | reconstruct resource topology and failure order before attributing causality                               |

These observations are not mandatory signatures. A cascade can have one attempt per logical
call, bounded queues and a blast radius confined to one service: losing usable replicas can
concentrate unchanged demand on the survivors. Conversely, a wide shared outage need not have
feedback. If the necessary traces or counters are absent, keep the mechanism conditional and
name the smallest observation that would distinguish it.

Plot **goodput** — successful logical operations meeting the correctness/deadline contract —
next to attempt throughput. Divergence shows wasted work, not its cause; correlate it with the
suspected feedback edge. Fast rejection can improve latency while success remains degraded.

## Intervention order

Rank these levers by evidence, time to effect and reversibility. Choose one where practical,
observe goodput and resource recovery, then retain guardrails until recovery is sustained.

1. **Trip or force-open breakers on the failing dependency.** Converts a slow failure into a
   fast one for newly rejected calls. It does not cancel calls already admitted or release their
   resources; pair it with verified timeout/cancellation and observe in-flight drain. Cost: everything with
   no fallback now errors fast instead of slowly. Mechanism: [Circuit breakers](../circuit-breakers/guide.md).
2. **Cut retries.** Set attempts to 1 at the layer that retries, or empty the retry budget.
   Prioritize this when measured retry traffic contributes materially to the saturated resource;
   layered retries can multiply attempts, but a one-attempt workload has no such reduction to gain.
   Preserve accepted durable work for later reconciliation or controlled retry rather than treating
   retry suppression as permission to discard it. Policy: [Retries and backoff](../retries-and-backoff/guide.md).
3. **Shed at the entry point, non-uniformly.** Reject the lowest-priority classes first and
   expired disposable requests first. Age is not a substitute for remaining deadline or durable
   acceptance obligations; preserve required writes and ordered jobs. Mechanism and priority
   classes: [Admission and shedding](../rate-limiting-and-load-shedding/guide.md).
4. **Bound active work and waiting admission at the saturated resource.** A semaphore alone
   can move the backlog into waiting callers. Reject immediately or bound both waiter count
   and wait time, and count acquisition failures as rejections. Do not block an event-loop
   caller while acquiring a permit. Mechanism: `java-concurrency` (Bulkheads).
5. **Reduce per-attempt timeouts on the failing dependency** so resources return sooner, while
   disabling or budgeting retries so faster failures do not increase attempt rate. This is
   useful only when abandonment actually reduces held resources or downstream work. A shorter
   client wait alone may leave the origin executing and can trigger more retries.
6. **Disable non-critical work on the request path** — enrichment calls, recommendation
   fetches, or audit writes only when policy permits and durable capture remains. This is only available if criticality was decided in
   advance; see `cutting-the-loop.md`.

## Verify where the loop is cut

Trace the selected control through the deployed handler, middleware/client configuration and
the saturated queue or pool. Locate the admission check relative to resource acquisition and
dependency calls. Rejection after a database read cannot protect that database from the read;
also inspect work on the rejection path, such as serialization, logging or fallback calls.

A high rejection rate can itself exhaust CPU or connections. If that work dominates, consider
an earlier gateway/client cap within the existing correctness and acceptance contract, rather
than only lowering a downstream limit. Keep a working early control when evidence shows it
already removes the costly work. Check how actual callers react to its rejection: repeated
attempts can replace the load it removed. Detailed policy remains in [Admission and shedding](../rate-limiting-and-load-shedding/guide.md)
and [Retries and backoff](../retries-and-backoff/guide.md). The [Google overload chapter](https://sre.google/sre-book/handling-overload/)
describes backend saturation from rejection cost and client-side throttling.

Compare the same operation mix and time window across control admissions/rejections, arrivals
at the protected resource, its occupancy and goodput. Previously admitted work can still drain;
distinguish it from new arrivals before declaring the control ineffective. In a failure test,
assert rejected requests do not start the protected operation, and exercise a high rejection
volume to check the rejection path's cost. A handler-only counter or fast error latency cannot
establish either property. If those observations are missing, keep effectiveness unverified.

## Contain transferred load

Failover moves demand; it does not create capacity. Before redirecting a region, tenant or shard,
check the destination's existing load, usable headroom for this operation mix, shared dependencies
and data/authorization constraints. Include the original work still running and any retries or
cache fills triggered by the move. A healthy destination is not evidence that it can absorb the
source's traffic. Bound the transfer and observe destination goodput, queue age and saturation;
stop or reverse the ramp if those bounds fail. When capacity is insufficient, retain isolation and
reject excess work instead of successively evacuating overloaded destinations. Routing mechanics
belong to [Load balancing](../load-balancing-and-routing/guide.md).

Cache bypass is the same risk at a different boundary: calls formerly served cheaply can now all
hit the origin. A tested origin admission cap, permitted stale value or omission may preserve
service; a fallback branch alone establishes none of these. See `cutting-the-loop.md` for the
failure-mode test and [Caching strategies](../caching-strategies/guide.md) for cache semantics.

## What deepens it

- **Adding replicas blindly.** New instances start with cold caches, unfilled pools and uncompiled
  code, take a full share of the backlog immediately, saturate, and become another source of
  timeouts and retries against the same dependency. Warm capacity at the actual bottleneck may
  help even during a cascade; prove it adds useful headroom rather than just more callers.
- **Raising timeouts without a resource model.** Longer waits may retain resources and amplify
  overload. A hard concurrency cap changes this into additional waiting/rejection; a client-side
  timeout change does not necessarily change how long the server executes.
- **Retrying harder**, including a manual "just re-run it" from an operator or a support
  tool. Extra attempts deepen the mismatch between offered work and currently usable capacity;
  even an unchanged original arrival rate can overwhelm a dependency whose capacity has fallen.
- **Unpaced or oversized restart waves.** Overlapping warm-up can concentrate traffic on
  surviving instances while replacements refill caches and reconnect. Even a rolling restart
  can exceed remaining capacity; a measured, paced restart may help a diagnosed process failure.
- **Clearing caches** as a reflex. `FLUSHALL` during an incident removes the only thing
  holding load off the dependency ([Caching strategies](../caching-strategies/guide.md)).
- **Widening a health check** to unstick pods. A readiness probe that consults the failing
  dependency removes healthy instances and concentrates load on the rest.

## Recovering from a metastable state

Suspect metastability when the trigger is removed and external load returns to a formerly
healthy level, but internal retries/backlog or lost effective capacity sustain failure.
First rule out an unrepaired dependency, resource leak or changed workload; demonstrate the
feedback mechanism and whether the drain rate is positive before claiming waiting cannot help.

1. **Reduce new input below sustainable drain capacity.** Reject or pause producers where the
   contract allows and leave bounded healthy consumers draining. Full rejection may be necessary
   when usable capacity is very low. Pausing consumers can protect a dependency but does not drain
   their queue; monitor retained backlog and storage limits and plan controlled resumption.
2. **Classify the backlog before changing it.** Expire read/request work whose propagated deadline
   has passed; coalesce superseded refreshes; preserve accepted writes, ordered events and jobs
   whose contract outlives the caller. Purge/skip only with authorization, an auditable range and
   a replay/reconciliation plan ([Task queues](../task-queues-and-competing-consumers/guide.md)). Quarantine durable work
   and replay it later at a controlled rate when immediate processing would sustain the outage.
3. **Restart only components that need it.** Canary the restart, then choose stage width and
   spacing from measured surviving capacity and shared-dependency headroom. Account for both
   capacity taken out of service and startup work; jitter alone does not bound either. Keep
   admission limits during warm-up, and advance only after readiness and goodput/resource checks
   support the next stage. Stop further restarts if the canary fails to recover or agreed queue-age,
   error or saturation bounds fail. The [Google restart guidance](https://sre.google/sre-book/addressing-cascading-failures/)
   permits slow, observed restarts for wedged processes and warns about load transfer and cold caches.
4. **Ramp admission back** from measured surviving capacity, not a universal percentage. Wait
   through relevant timeout/retry and warm-up windows at each step, and roll back if queue age,
   client errors or dependency saturation exceed agreed bounds. Budget the combined recovery
   load: new traffic, retries, probes, cache warming and replay, plus work still running after
   caller timeout or removal from routing. Reuse existing controls where they already cover
   that demand; a low client-side in-flight count alone does not establish downstream headroom.
   The ramp prevents the thundering herd on recovery — the backlogged clients all retry the
   instant the first success appears.
5. **Watch goodput, attempts/logical call, queue age and dependency saturation** alongside error
   and shed rates. Fast rejection can lower latency while availability remains degraded.

## Recording it

Preserve the relevant configuration revision, measurement window and operation mix before evidence
rotates out. Record the candidate edge, attempts per logical call where measurable, intervention
times, predicted resource/goodput movement and what actually followed. Include concurrent traffic
or capacity changes; recovery after a lever was pulled does not alone establish that it caused
recovery. Mark unavailable evidence and unproven metastability explicitly. Update the runbook with
the supported conditions and the observation that would invalidate the recommendation; link the
design control in `cutting-the-loop.md` without promoting one incident into a universal rule.
