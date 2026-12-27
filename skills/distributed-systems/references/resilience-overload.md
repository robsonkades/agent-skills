# Bound work and recovery

## Account for the complete route

Trace client, SDK, proxy, queue, server, database and fallback. Record logical arrivals,
physical attempts, useful completions, inflight work, queue age/bytes, expiry and release at
each resource. **BAN** infinite defaults, fresh full budgets per hop and retry loops that
hide behind another layer. Derive bounds from the caller contract and measured degraded load.

## Enforce deadlines

1. Cover pool acquisition, DNS, connect, TLS, request, response body, stream idle time and
   any queue or lock wait. Cap long-lived streams by explicit idle, cancellation and lifecycle
   rules. Bound durable jobs separately from their acceptance response.
2. Clamp the inherited remaining duration to the local maximum. Time local work by monotonic
   differences. Subtract elapsed time and a measured return/cleanup reserve before dispatch.
   Round down to wire units. Reject exhausted or unusable budgets before opening a connection.
   Never serialize a local timer origin. Budget for unobserved transit and keep the outer deadline.
3. Enforce `sum(attempt maxima) + sum(waits) + reserve ≤ caller budget` for serial work or
   dynamically clip every attempt and wait. Bound parallel work separately. Signal cancellation
   on expiry. Measure residual work until actual termination. Never release a scarce-resource
   permit on caller timeout alone when that resource remains occupied.

## Admit a retry only when all gates pass

- Another attempt can improve the outcome. Establish reliable non-application or replay safety
  for **the same intent**, including stable request bytes and earlier ambiguous attempts.
- One owner accounts for nested retries. Multiply layer attempt maxima, including initial calls,
  and add hedges and fan-out. Verify the aggregate admission limit per dependency across replicas,
  bursts and restarts. Without a defensible bound, disable additional attempts.
- Default to capped exponential full jitter. For retry index `i` starting at zero draw uniformly
  from `[0, min(cap, base × 2^i))` with saturating arithmetic. When a server gives a minimum,
  respect it and spread synchronized clients **after** it if permitted. Using only the larger
  of jitter and a shared minimum can align every client. Stop if the wait cannot fit.
- Release failed attempt resources before sleeping. Recheck cancellation, remaining time,
  attempt limit, aggregate credit and breaker permission at dispatch. Reject late wakeups.
  Stop on terminal outcomes. On exhaustion preserve unresolved effects for reconciliation.

## Contain and recover

| Signal                                          | Action                                                                                                                                     | Evidence before relaxing                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Queue age or held work exceeds admission policy | Bound active calls, pending items and bytes. Backpressure producers or shed before expensive work. Protect tenant and priority shares.     | Useful completions, rejection cost and occupancy meet the degraded target.                  |
| Breaker opens                                   | Bound half-open probes fleet-wide. Define counted failures and whether it observes attempts or whole calls. Never retry rejection blindly. | Successful bounded probes and downstream headroom.                                          |
| Failover, cache miss or fallback transfers load | Charge it against destination capacity. Reject or serve an explicitly permitted degraded answer.                                           | Destination has sustainable capacity including competing traffic.                           |
| Backlog persists after repair                   | Limit redrive and ramp admissions. With stable measured rates, estimate drain as `backlog / (completion rate − admitted rate)`.            | Positive net drain, falling oldest age and no rebound. Otherwise report no finite estimate. |

## Verify

For retry, budget or amplification changes **read and run**
[RetryBudgetChecks.java](../assets/RetryBudgetChecks.java) per the failure-injection instructions.
Inject a blackhole, post-commit reply loss, correlated overload, valid server delay, timer oversleep
and expiry during backoff. Measure physical attempts per intent, arrival distribution, caller
latency, residual occupancy and drain. A fast refusal cannot exercise a stalled dependency.
