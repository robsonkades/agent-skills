# Bound waiting and active work independently

Use for fan-out, virtual threads, queues, scarce resources and overload. Locate the exact limiter
instances reached by all callers, retries, hedges and fallback paths. A local variable recreated
per request cannot cap process-wide concurrency.

## Write a capacity ledger

| Unit                                 | Enforcement point                                     | Show at saturation                                          |
| ------------------------------------ | ----------------------------------------------------- | ----------------------------------------------------------- |
| Admitted requests and retained bytes | Before body buffering or task creation                | Finite count and byte ceiling, rejection or upstream pause  |
| Pending and queued work              | Before enqueue, registration or graph construction    | Finite window, maximum age and expired-item disposition     |
| Active dependency use                | Shared gate immediately before acquiring the resource | In-flight limit, acquisition budget, release after last use |
| CPU                                  | Bounded workers or explicit phase admission           | Progress for release paths even when workers are busy       |
| Rate                                 | Arrival policy at the producer                        | Separate simultaneous-work and backlog limits               |

1. Derive limits from measured saturation, quotas, tail latency, per-item cost and recovery
   headroom. If the ceiling is unknown, keep a conservative existing bound or require a supplied
   configuration and describe a sweep. Average occupancy alone cannot justify a production cap.
2. Charge each simultaneous attempt. A request launching three parallel calls can consume three
   permits. Include abandoned work until resource use ends. Cap per-tenant gate count and retire
   gates only after all users exit, preventing a second live gate for the same tenant.
3. Bound **waiting population** before creating tasks. A timed semaphore wait limits one waiter's
   duration. It does not limit how many waiters exist. Use immediate refusal at open ingress,
   a bounded handoff or demand coupled to real completion. Never block an event loop to apply pressure.
4. Record one order across tenant, global, connection and dependency reservations. Count multiple
   simultaneous holdings of the same resource. Two parents holding one connection each can deadlock
   while both wait for another. Remove nested holds or reserve the bounded group atomically.
5. State the scope of enforcement. Sum simultaneous exposure across live replicas, rollout overlap
   and uncovered callers before making a cluster claim. Hand off hard distributed quotas, fencing
   and retry coordination to `distributed-systems`. Preserve the local cap during uncertainty.

Check feasibility before adding workers. With 20 slots and 600 ms left, 10,000 calls have at
most 1.2 ms of **average slot occupancy per call** even with exclusive access and zero overhead.
If the measured service cost exceeds that ceiling, batch at the provider, reduce work or
negotiate partial results. Increasing fan-out cannot meet the deadline.

## Verify at and beyond the boundary

Hold exactly the limit in real protected calls. Refuse or bound the next one. Slacken one resource
at a time to identify double queueing. Force timeouts, downstream slowdown, cancellation and
recovery. Match accepted, queued, active, withdrawn and physically finished attempts at a defined
observation point. Check bytes and oldest age as well as count. A stable count can hide a stuck user.

Report the protected unit, limit owner, capacity evidence, acquisition order, rejection visible
to the caller, measured peak and residual work. A lower configured limit can block new claims
while earlier allocations remain live. Do not report the lower number as immediately enforced.
