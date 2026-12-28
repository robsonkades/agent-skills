# Locate the delay

Follow one affected request from caller through transaction manager, selected physical
pool and database session to the last consumed row. Pair it with a healthy request
of the same class. Record timestamps, deployment, tenant size, endpoint, replica,
query fingerprint, session and plan identity. A fingerprint groups many executions.
Discard mismatched captures even when the dashboard labels look familiar.

## Attribute elapsed time

1. Separate admission, checkout, first SQL, first row, full consumption, commit and
   connection return. Count calls, retries, rows and bytes per operation. A driver's
   execute timer can include buffering. Avoid summing overlapping spans.
2. Compare offered, completed, failed, cancelled and in-flight work. A completed-call
   summary can hide the slowest requests. Check sampling thresholds and permissions.
3. Compare two snapshots of the same counters on the same instance. Divide deltas by
   elapsed seconds or completed calls as appropriate. Reject resets, evictions, restarts
   or role changes. A missing row or zero denominator yields an unknown rate.
4. Rank causes by contribution to the affected operation's budget. Report separate
   causes if one explains the median and another explains the tail.

| Signal                         | Next discriminating observation                                                  | Decision                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Acquisition dominates          | Pending, active and outstanding hold ages per pool, validation/creation failures | Separate exhausted connections from stalled validation, nested borrows or suspended pool |
| Holds long, server mostly idle | Match checkout to transaction and external spans                                 | Distinguish an open transaction from an application holding an idle connection           |
| One SQL dominates              | Same binds, executed plan, worker CPU, logical reads and wait timeline           | Isolate CPU work, blocked time and storage service                                       |
| Server CPU rises               | CPU per completed operation, worker pressure, expression cost and calls          | Separate extra work per call from more calls or scheduling delay                         |
| Reads rise                     | Pages per execution, physical read latency and cache state                       | Separate excessive traversal from slower I/O at constant work                            |
| Blocking or deadlocks          | Waiter, blocker, resource, held/requested modes and transaction owner            | Trace the chain or cycle before tuning the victim                                        |
| Temporary work rises           | Spill operator, rows, width, grant and concurrent memory demand                  | Distinguish cardinality error from memory contention                                     |
| Same plan slows over time      | Churn, cleanup horizons, statistics age, density and log pressure                | Test maintenance debt against the affected relation                                      |
| Many individually cheap calls  | Calls per request across input sizes, retry flags and trace gaps                 | Separate N+1, retry amplification and intentional fan-out                                |
| Fast server, slow drain        | First/last row, bytes, fetch count, client work and transport timing             | Separate round trips, client backpressure and mapping                                    |
| Commit dominates               | Log bytes, flush count/latency, synchronous acknowledgement and replica state    | Distinguish frequent commits from storage or acknowledgement delay                       |

## Reject misleading comparisons

- Compare work per request and per execution. Doubling total SQL time at twice the
  successful request rate can leave per-request work unchanged.
- Do not subtract unrelated percentiles to infer network time. Use the same trace.
- Test cache state, concurrency and tenant skew before attributing a deployment regression.
- If two causes fit, give the observation that separates them. For example, a live lock
  wait during the missing interval invalidates a CPU-only explanation for that interval.
  An empty wait sample taken after recovery cannot exclude earlier contention.
- A verified healthy cohort only supports NO CHANGE for that cohort. Specify the symptom
  or threshold that would reopen the investigation.
