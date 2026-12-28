# Connection pool capacity

## Establish the limiting resource

Trace the affected caller to the physical pool, instance, proxy, database and role.
Match effective settings to telemetry labels. Keep peak coexisting replicas, rolling
deployments, jobs, failover traffic and administrative reserve in scope. Aggregate
idle capacity cannot exclude a saturated local pool.

Capture a stable interval and a burst. For each record offered acquisitions/s, completed
borrows/s, rejected or timed-out requests, active/idle/pending, checkout delay, hold
duration, oldest outstanding checkout, SQL/wait time, connection creation failures,
CPU, I/O, locks and useful throughput. Inspect in-flight work separately.

| Observation                                    | Required check before resizing                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| Acquire p99 rises, total below maximum         | Connection creation, validation, credentials, network and suspension      |
| All active, server idle                        | Checkout traces, nested borrows, leaks, client work and open transactions |
| Usage timer flat, pending rises                | Unreturned borrows are absent from completed-use timers                   |
| Slow requests, few pending samples             | Check short bursts, instrumentation thresholds and upstream queues        |
| Slow SQL or blockers extend holds              | Attribute the delay to server work or transaction ownership first         |
| More concurrency, throughput flat or falling   | Stop at saturation, reduce offered work or occupancy                      |
| Queue breaches deadline, DB has spare capacity | Test one bounded increase with rollback criteria                          |

For HikariCP with Micrometer verify tracker version and units. Compare
`hikaricp.connections.pending`, `active`, `idle`, `acquire`, `timeout` and `usage`
on the same pool. In 6.3.3 acquire includes timed-out attempts. Use the usage
timer's count and sum for **returned** borrows. A suspended pool can block outside
ordinary acquire timing. Nested REQUIRES_NEW can strand borrowers holding every
outer connection. Confirm actual simultaneous checkout dependencies.

## Calculate and bound capacity

1. Compute completed borrows/s = Δusage count ÷ interval seconds. Compute mean
   hold seconds = Δusage seconds ÷ Δusage count. Check resets and positive counts.
2. Multiply the two for average occupancy. Cross-check against time-weighted active
   connections. For 200 returned borrows/s at 20 ms mean, occupancy is four.
   Four occupied slots can coexist with 200 timeouts/s. Neither occupancy nor
   p99 hold time gives a safe pool maximum.
3. For direct sessions require Σ(peak instances × max per pool) + other clients +
   recovery reserve ≤ available database session limit for each routing/failure case.
   For multiplexing, budget proxy clients, per-user/database server pools and
   backend sessions separately. Verify session state and queueing under transaction
   pooling. Inspect named statement support and backend affinity where relevant.
4. Establish safe **active** concurrency independently by replaying the actual mix.
   Start conservatively and increase one step at a time. Stop on throughput plateau,
   tail/error regression, lock growth, CPU, memory or storage saturation. Choose
   the smallest tested limit meeting burst and steady objectives within both budgets.
   BAN thread-count sizing, fixed margins and enlargement without measured headroom.
5. If there is no feasible setting, reduce hold time, bound queued work or reject
   excess demand explicitly. Do not convert overload into unlimited retries.

## Verify timeouts, retirement and recovery

- Fit admission, acquisition, validation, execution, cancellation and cleanup inside
  the remaining caller deadline. Verify actual elapsed time on an exhausted pool
  and a stale idle connection. An acquisition timeout can exclude validation time.
- Confirm effective idle floor, cold startup time and connection churn. Budget
  retirement below enforced connection age with room for active holds. Keepalive
  only covers eligible idle connections. A lifetime limit cannot interrupt a borrower.
- Check checkout/return on errors, rollback and partial result consumption. Confirm
  cancelled server work stopped and discard broken connections. Reconcile ambiguous
  writes before retrying. Never treat leak warnings as automatic reclamation.
- Report the calculation inputs, fleet ceiling, measured safe range and competing
  bottleneck. Compare end-to-end tails, useful completions, rejections, hold time
  and server health under identical demand, including recovery and failover.

[HikariCP configuration](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/README.md) ·
[Acquisition and suspension](https://github.com/brettwooldridge/HikariCP/blob/HikariCP-6.3.3/src/main/java/com/zaxxer/hikari/pool/HikariPool.java) ·
[PgBouncer feature boundaries](https://www.pgbouncer.org/features.html)
