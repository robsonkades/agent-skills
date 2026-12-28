# Own every submitted task

Use when creating, borrowing, submitting to or scheduling on an executor. Trace the actual
factory, wrapper, rejection handler and submitter. Name the admission point, result observer,
failure recipient, resource owner and shutdown authority before choosing a worker count.

## Choose an execution boundary

| Work                                       | Default                                                             | Reject                                                                |
| ------------------------------------------ | ------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Independent CPU units                      | Explicit fixed platform workers, finite queue and visible rejection | Blocking on children queued to the same exhausted workers             |
| Many independent compatible blocking tasks | One virtual thread per admitted task on 21+                         | Unlimited launch, pooling virtual threads or relying on daemon exit   |
| Single-owner state or ordered effects      | Bounded serial mailbox with completion tracking                     | Parallel replacement that preserves result order but reorders effects |
| Delayed or recurring work                  | Owned scheduler, bounded outstanding registrations                  | Treating scheduler size as a bound on delayed jobs                    |
| Framework or container executor            | Borrow the selected executor within its contract                    | Per-request close, reconfiguration or assumptions about worker hooks  |

**BAN** `Executors.newCachedThreadPool()`, `newFixedThreadPool()` and `newSingleThreadExecutor()`
as new application admission policies. The latter two have unbounded queues. A ThreadPoolExecutor
normally queues after reaching core size, growing towards maximum only when enqueue fails.
Do not raise maximum to fix stalled children, a broken factory or an unbounded queue.

## Follow execution through failure

1. Register logical ownership **before** execute. Inline executors and caller-runs can finish
   before submission returns. A worker can also win this race. Retain identity through wrappers.
2. For submit, require an owner to collect **every** returned Future, with a deadline and escalation.
   Uncaught handlers do not surface captured failures. For execute, route uncaught failures to
   supervision and preserve fatal errors. Do not rely only on afterExecute.
3. Require explicit rejection on both saturation and shutdown. A silent discard can strand a
   Future forever. A throwing beforeExecute or context installer can prevent entry. Treat a factory
   returning null, or queued work with no live worker, as a progress failure.
4. Inspect the path that installs and restores context on success, failure, inline execution and
   cancellation. An observer or metrics failure must not replace the task's primary failure.
5. Drain physical bodies and settle logical results separately. Only the owner closes dependencies
   after their last user finishes. A borrowed executor needs request-level tracking of its own work.

## Scheduled work

For ScheduledThreadPoolExecutor, limit pending registrations before scheduling. Choose fixed delay
from actual completion or a fixed cadence with an explicit overrun policy. One periodic Runnable
cannot overlap itself, but a returned dispatch can leave overlapping children. Coalesce or reject
while a previous child is live. Observe child outcomes separately.

A thrown periodic exception suppresses future runs. Supervise last attempt, last success, lag and
terminal ScheduledFuture failure without blocking on a healthy periodic Future. Configure removal
on cancellation and the continuation policies for delayed and periodic work before shutdown.
A delayed one-shot can otherwise extend drain. State which jobs survive process loss, if any.

## Verify

Occupy workers and fill the queue, then reject. Repeat after shutdown. Force a worker failure,
late continuation, cancelled queued task and periodic failure. Account for every submission,
confirm no orphaned result or permit and report the actual queue/worker bound and drain authority.

See [executor factories](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Executors.html)
and [scheduled task policies](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ScheduledThreadPoolExecutor.html).
