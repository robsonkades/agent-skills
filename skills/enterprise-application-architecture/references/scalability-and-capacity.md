# Scalability and capacity

## Quantify the bottleneck

Identify the constrained operation and shared resource. Use measured demand, stated
targets or labeled ranges. Separate a short burst from steady state. Include background
jobs, retries, hot tenants, skew and demand during failover. Align units and scope
before calculating. If evidence is absent, show the deciding inequality and how to
measure its inputs. Do not invent a node count.

| Question                               | Calculation or check                                                                                                                                             | Decision                                                                                                               |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| How much traffic reaches a dependency? | Sum operation rates × calls per operation × mean attempts per call. Include separate traffic and retry caps for the failure case.                                | Compare with sustainable downstream quotas across **all** callers.                                                     |
| What occupies the pool?                | In stable operation, average in-flight work ≈ completed work per second × mean resource hold time in seconds. Include queue time only when counting queued work. | Check actual acquisition waits and occupancy under bursts. An average cannot size a tail-latency guarantee.            |
| How large can the backlog get?         | For constant rates while busy, excess items ≈ max(0, arrivals − completions) × burst seconds. Add existing work and estimate bytes.                              | Compare oldest age, storage and admission limits with expiry, replay and recovery requirements.                        |
| Can the system catch up?               | Drain time ≈ backlog ÷ (sustained recovery rate − continuing arrivals), in matching units.                                                                       | If the denominator is zero or negative the backlog cannot drain. Change admission, recovery throughput or the promise. |
| Can the data fit?                      | Estimate retained writes × bytes per write, indexes, replication, temporary migration copies and growth. Include large records and uneven partitioning.          | Check storage, transfer time, rebuild space and restore duration against the permitted outage.                         |

For example, an empty queue receiving 600 jobs/s while completing 400/s for 60 s
accumulates 12,000 jobs. With 500/s recovery throughput and 400/s continuing demand,
drain takes about 120 s under steady conditions. If the recovery target is 90 s,
the plan fails even though workers ultimately catch up. Check the age of the oldest
job separately. Never silently discard accepted durable work to make the figures fit.

## Escalate only against evidence

1. Establish baseline throughput at the latency and error target. Identify the limiting
   pool, CPU, lock, I/O path, queue, network or provider quota from representative traces.
   Compare ordinary traffic, a hot key, a burst and reduced capacity after failure.
2. Remove unnecessary work first. Bound result sizes, duplicate reads, payloads, page
   depth, batch transactions, fan-out and concurrent consumers. Verify unchanged
   business results, authorization and freshness. Route query mechanics to the database
   specialist only if needed.
3. Compare the smallest capacity change with a different topology. Include cost per
   operation and retained idle capacity. A larger application fleet can exhaust a fixed
   connection budget or partner quota. Reserve capacity for other workloads and check
   rolling deployments when both generations run.
4. For each proposed mechanism, require the corresponding evidence and rejection test.

| Mechanism                  | Required contract                                                                                           | Reject when                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Cache                      | Owner, key scope including tenant, size, freshness, invalidation, miss coalescing and bounded origin load   | Cold start, mass expiry or stale refill breaks correctness or saturates the origin       |
| Read replica or projection | Maximum lag, read-after-write path, lag detection, source position and rebuild procedure                    | A stale read can authorize a write or fail a required confirmation                       |
| Partitioning               | Distribution and hottest key, cross-partition rules, routing during migration and recovery of one partition | The hotspot stays on one key or a strict invariant loses its enforcement point           |
| Async batch or export      | Snapshot or cutoff, checkpoint aligned with committed effects, restart, cancellation and partial visibility | A restart skips or repeats required effects, or a slow client pins an unbounded resource |
| Autoscaling                | Signal tied to the bottleneck, startup time, maximum fleet size and safe admission during lag               | The scaling delay exceeds the burst budget or the downstream limit stays fixed           |

For a scheduled transition distinguish a fixed cutoff from evaluating eligibility as each
item runs. Revalidate mutable eligibility with the write. Race two workers and an eligibility
change. Only the winning valid transition may record the required event.

Return the limiting resource, demand range, bound and predicted failure point. Define a
representative load and recovery check with pass thresholds, stop conditions and an owner.
Separate calculated estimates from observed performance.
