# Resilience and isolation

## Allocate the end-to-end budget

For every dependency, including remote storage and worker handoffs, specify the caller's
deadline, time reserved to finish locally, acquisition and execution limits, maximum
attempts, cancellation behavior and observable fallback. Locate enforcement in the
actual path, including client, proxy and transport defaults. Mark unsupported bounds
as unresolved and name a measurement or configuration check.

- Account for admission wait, name resolution, connect and handshake, request and response
  transfer, processing, cleanup and all retry delays. Include cold connections. An idle
  timeout alone allows a slow continuous response to run indefinitely.
- Sum upper bounds along sequential paths. For parallel work include scheduling waves
  and the slowest required branch. Propagate remaining time and cap it at each hop.
  Never add measured percentiles as a prediction of the end-to-end percentile.
- Before a new attempt, reserve enough time for useful work and returning a result.
  Stop when the earlier of attempt or elapsed budget is exhausted. Verify what actually
  stops when the caller disconnects. Track orphaned work and retain scarce-resource
  accounting until release. Cancellation cannot undo a committed effect.
- **FORBIDDEN** to stack synchronous calls beyond the latency or availability budget.
  Collapse a boundary, serve an acceptable local projection, omit a genuinely optional
  branch, or expose durable pending work if the business contract allows it.

Example feasibility check. Given a 400 ms deadline, 80 ms reserved locally and a required
120 ms first call, only 200 ms remain. Two 100 ms attempts plus 30 ms backoff cannot fit.
Use one bounded attempt or change the interaction. Include acquisition in each bound.

## Assign retry ownership

Inspect client, SDK, proxy, worker and broker redelivery settings together. Choose one
owner per logical retry and cap total work across restarts. Three attempts at two nested
layers can produce nine downstream attempts. Enforce a retry budget across callers so
recovery traffic cannot consume the capacity needed for first attempts.

| Observed outcome                                                 | Action                                                                                                                        |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Invalid input, permission failure or definitive business refusal | Surface the outcome. Do not retry unchanged or count a business refusal as a dependency outage.                               |
| Confirmed transient failure with repeat-safe intent              | Bounded exponential backoff with jitter, respecting server delay and remaining deadline. Stop if either budget fails.         |
| Throttled or saturated                                           | Reduce admission. Honor a valid retry delay only when affordable. Never retry immediately into overload.                      |
| Timeout or reset after possible acceptance                       | Preserve identity. Reconcile uncertain writes or reuse a verified idempotency contract.                                       |
| Exhausted attempts or permanent failure                          | Give a defined caller result. For durable work retain a recoverable terminal record with alert, owner and controlled redrive. |

For a synchronous operation with no durable obligation, state the terminal response and
client retry policy. Do not create background work or a DLQ merely to hide failure.

## Contain failures

Make an explicit decision for every control. Reuse demonstrated enforcement and explain
any omission by the protected outcome and remaining risk.

| Control         | Required decision                                                                                                                                                                                                       | Failure exercise                                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Bulkhead        | Separate or limit concurrency per scarce dependency, tenant or workload. Reserve capacity for unaffected work and recovery.                                                                                             | Stall one dependency and check independent operations still meet their target.                                     |
| Backpressure    | Bound queued items, bytes, age and wait. Pause intake, slow producers, shed optional work or reject before accepting obligations.                                                                                       | Drive arrivals above service rate. Observe stable memory, bounded waits and explicit rejections.                   |
| Fan-out         | Limit children per operation and in flight across the fleet. Define required, optional and partial results and stop abandoned branches.                                                                                 | Inject a slow shard, failed branch and cancellation. Verify total outstanding work.                                |
| Circuit breaker | If repeated calls impede recovery, specify failure classes, window, minimum samples, trip point, open behavior, bounded half-open probes and close condition. Otherwise show how existing limits prevent amplification. | Exercise returned failures and exceptions, valid refusals, sustained outage and recovery without a probe stampede. |
| Fallback        | Preserve tenant scope, authorization, freshness and correctness. Fail closed for unverifiable privileged actions. Expose degraded or pending status.                                                                    | Fail both primary and fallback. Check no recursive calls, stale authority or false success.                        |

Reject unbounded fan-out, hidden queues and database locks held across remote retries.
For any necessary resource overlap, prove occupancy and release bounds even on failure.
Measure queue age, saturation, attempts per operation, deadline exhaustion, shed load and
time to recovery. Name the alert owner and the action that restores service safely.
