# Executors and task lifecycle

## Purpose

Make each task transition—created, admitted, queued, started, completed/failed/cancelled, observed,
and drained—owned and observable. An executor schedules Java work; it is not automatically a durable
queue, downstream limiter, supervisor, retry engine, context carrier or graceful-shutdown policy.

Reuse the supplied executor configuration, task contract and existing test/operational evidence.
Keep an adequate design, including a factory pool whose producer bounds are established. Execution
model and worker-count selection belong to [Thread sizing](../thread-sizing-and-virtual-threads/guide.md); this guide owns
what happens to accepted and rejected work across that executor's lifetime.

Inspect compiler/runtime and executor implementation before applying examples. The references use
standard platform-executor APIs available on Java 17; `ExecutorService.close` is available since
19, and virtual-thread-per-task executors since 21. Preserve the target; do not upgrade to fit a
factory method. With missing workload or durability evidence, record a conditional design and
the smallest saturation/restart experiment needed before selecting capacity or loss policy.

## Executor contract

```text
task semantics/idempotency/durability and owner:
arrival/burst/service distribution and scarce resources:
executor type, thread factory, priority/context/uncaught policy:
admission bound, queue discipline/capacity and grow rule:
rejection/overload behavior visible to caller:
result/failure/cancellation observation:
deadline and residual work/resource cleanup:
shutdown trigger, grace, drain/persist/drop/escalation:
metrics, health and recovery/restart behavior:
```

An `Executor` does not promise asynchronous execution: an injected direct executor can run
inline even without saturation or a rejection policy. A pool worker can also start before
`execute`/`submit` returns. Register task/admission ownership before invoking the executor;
bind the returned result without assuming the body is still pending. Verify allowed execution
threads and reentrancy rather than inferring them from an asynchronous-looking API.

## Choose by lifecycle and workload

| Shape                       | Candidate                                        | Conditions/caveats                                             |
| --------------------------- | ------------------------------------------------ | -------------------------------------------------------------- |
| CPU parallel work           | bounded fixed/work-stealing design               | effective CPU, granularity, blocking and interference measured |
| blocking task-per-request   | virtual-thread-per-task or sized platform pool   | explicit resource admission; blocker/provider support          |
| long-lived bounded workers  | owned `ThreadPoolExecutor`                       | queue/rejection/shutdown designed                              |
| delayed/periodic local work | `ScheduledThreadPoolExecutor`                    | non-durable, per-process, exception/drift/overlap semantics    |
| recursive decomposition     | `ForkJoinPool`                                   | join structure and blocking compensation                       |
| durable business job        | external durable queue/store + executor consumer | delivery/idempotency/recovery owned elsewhere                  |

“CPU-bound = core-count pool” is only a starting hypothesis; quota, SMT, memory bandwidth, other JVM
work and latency objectives matter. Use `java-performance` (Little’s law) for queueing estimates and
[Thread sizing](../thread-sizing-and-virtual-threads/guide.md) when changing execution
model or worker count. These are conditional companions. If unavailable, complete the lifecycle
review from the contracts here; identify missing arrival/service/resource measurements and leave
new capacity choices conditional rather than inventing a sizing result.

## ThreadPoolExecutor admission state machine

At a high level, `ThreadPoolExecutor.execute` prefers:

```text
if workers < corePoolSize -> add worker
else if queue accepts -> enqueue then recheck run state/worker availability
else if workers < maximumPoolSize -> add non-core worker
else -> reject
```

Exact races are handled by implementation. With an unbounded queue, growth beyond core normally
does not occur because offers succeed; `maximumPoolSize` is then ineffective for saturation growth.
With `SynchronousQueue`, direct handoff requires a receiver or growth/rejection. Queue choice defines
latency, memory, ordering and burst behavior.

Submission returning normally does not prove that a worker can start the task. A `ThreadFactory`
returning `null` can leave queued work without a worker; inspect factory failures and progress,
not just saturation or rejection counts. See `references/executors-and-task-lifecycle/shutdown-and-rejection.md`.

Factory methods such as fixed/single pools commonly use unbounded queues; cached pools can create
many platform threads. They are conveniences, not safe network-ingress defaults. Inspect the exact
implementation/JDK rather than depending on wrapper internals.

Before treating a stalled queue as a capacity shortage, trace task dependencies. Workers waiting
for children queued to that same exhausted pool cannot free capacity for them. Pass the wait graph,
queue/grow policy and held resource permits to [Thread sizing](../thread-sizing-and-virtual-threads/guide.md) before resizing;
expect a progress-preserving execution plan, not a worker-count guess. If unavailable, first assess
whether removing the same-pool wait preserves the task contract; keep uncertain capacity claims conditional.

## Failure observation

- `execute(Runnable)` allows an uncaught RuntimeException/Error to escape task execution and reach
  worker/uncaught handling according to executor implementation; the worker may be replaced.
- `submit` wraps work in a Future task, capturing failure for `get`; if no owner observes the Future
  or completion hook, business failure can be invisible.
- `afterExecute` receives `Throwable` directly for some `execute` failures, but submitted Future
  failures may require inspecting the completed Future. Hook code must not block/throw recursively.
- A throwing `beforeExecute` can prevent the body and `afterExecute` from running, leaving a
  submitted Future pending. Replacing the worker does not settle that result; preserve the
  task-to-result mapping and handle setup failure explicitly.
- Stock `CallerRunsPolicy` bypasses worker hooks. Required context and failure observation must
  cover this execution path too, through a task wrapper or a different rejection policy. See
  `references/executors-and-task-lifecycle/shutdown-and-rejection.md` before relying on hooks for every accepted task.

Define one observation path: join/get by owner, completion callback, supervised wrapper, or executor
hook. Logs alone do not deliver failure semantics. Track task identity with bounded labels and avoid
leaking MDC/security/scoped state across reused workers.

`Future.cancel(true)` requests interruption; a cancelled/done Future does not prove the body has
exited or released resources. Track physical completion separately when releasing admission
permits or closing dependencies. If admission was acquired before submission, also handle
cancellation before body entry: its `finally` may never run. Preserve what the permit bounds and
coordinate never-started cleanup with task entry; see `references/executors-and-task-lifecycle/shutdown-and-rejection.md`.
Route the detailed ownership/interruption protocol to [Cancellation](../cancellation-and-interruption/guide.md).

## Rejection and overload

Rejection happens after shutdown too, not only saturation. Policies are semantic:

- abort/throw gives immediate visible refusal;
- caller-runs can slow the submitting thread, but can block an event loop, violate thread affinity,
  recurse/reenter locks, and does not run tasks after shutdown under the stock policy;
- discard/oldest changes delivery/order and needs explicit acceptable-loss semantics/metrics;
- custom persistence/fallback can itself block/fail and must preserve ownership.

Non-throwing rejection can leave a Future returned by `submit` permanently incomplete: stock
discard policies do not cancel it, and CallerRuns silently discards after shutdown. Require a
visible refusal or explicit terminal completion/cancellation for every result-bearing task.

Do not call caller-runs “backpressure” without proving the submitter is on the causal producer path
and slowing it actually reduces arrival. Across asynchronous/network boundaries it may only move the
queue.

## Scheduled and periodic work

Periodic executions of one task do not overlap with themselves under the scheduler's documented
contract, and effects of prior executions happen-before later ones. Fixed-rate and fixed-delay have
different drift/catch-up intent. If an execution throws, subsequent periodic executions are
suppressed by contract; observe the `ScheduledFuture` or wrap with an explicit error policy.

Do not blindly catch `Throwable` and continue: some Errors should stop/alert, state may be corrupt,
and retry can amplify. Decide failure classes, backoff/disable/escalate, overlap across replicas,
clock changes, missed schedules, long run, shutdown and durability. See reference.

## Virtual-thread-per-task executors

`newVirtualThreadPerTaskExecutor` creates a new virtual thread per submitted task and does not impose
a pool-size concurrency cap. It still rejects after shutdown and has an executor lifecycle. Replace
old pool-as-throttle behavior with explicit admission next to connections/downstreams/memory. Track
in-flight tasks, not a nonexistent worker queue as the capacity signal.

Cheap threads do not make task-local memory, ThreadLocals, scoped values, sockets or downstream work
free. Shutdown can wait on uncooperative tasks.

## Shutdown and drain

Only the executor's lifecycle owner shuts it down. Receiving an injected/shared executor does not
transfer that authority; inspect the ownership contract before adding per-request `close()`.

`shutdown` rejects new work and allows accepted work to complete; `shutdownNow` is best effort,
typically interrupts started tasks and returns queued tasks not begun. Neither makes work durable or
guarantees termination. Since Java 19, default `ExecutorService.close` waits for termination; on
interruption it attempts `shutdownNow`, continues waiting and restores interrupt status before
return. It is not a bounded shutdown API, and must not be called by a task whose own completion
is required for that executor to terminate. Check implementation overrides.

Executor termination does not prove that every retained submitted Future is terminal. Interrupted
default `close()` can leave never-started Future wrappers unsettled; keep result/recovery ownership
as described in `references/executors-and-task-lifecycle/shutdown-and-rejection.md`.

A `ThreadPoolExecutor` can terminate while its rejection handler still runs work on an external
submitter. With caller-runs, prove physical completion on that path before closing shared
dependencies. Reuse a producer/request drain that already covers this lifetime; see the reference
for admission races and a targeted test.

Use a bounded two-phase protocol:

```text
stop ingress / leadership / scheduling
mark unready while allowing required health visibility
shutdown orderly
await declared grace while measuring active/queued/residual work
escalate cancellation/abort according to task contract
persist/requeue/drop never-started work explicitly
confirm pool termination and physical completion on worker/caller paths
close owned resources only after their users have finished
```

Coordinate orchestration grace, preStop, load balancer drain and downstream deadlines. Returned
queued `Runnable`s are not automatically serializable/durable jobs.

## Metrics

Collect accepted/started/completed/failed/cancelled/rejected, queue depth/wait age, active/in-flight,
execution time, deadline expiry, shutdown duration and residual resources. Executor getters are
estimates/snapshots and queue `size()` cost/consistency depends on implementation; instrument task
transitions when decisions need accuracy. Metrics are not “free.”

## Tests

- saturation and each rejection policy from worker, event-loop and request submitters;
- failure under `execute`, `submit`, completion hook and periodic execution;
- task starts/completes/cancels concurrently with shutdown;
- pre-submission admission is released once after cancellation before entry, rejection or drain,
  while running cancellation retains live capacity until physical exit; check cancelled queue retention;
- queued task drain/replay/drop and duplicate side effects;
- uninterruptible work past grace and forced process termination;
- context leakage after success/failure/cancel;
- periodic long run, exception, clock jump, replica overlap and restart;
- virtual-thread migration with connection/memory/downstream bounds;
- worker creation fails, or a hook/wrapper throws or blocks; check body execution and result settlement.
- saturation switches from worker execution to caller-runs; check hook coverage, context restoration
  and both `execute`/`submit` failure surfaces; keep a caller-run body active during pool shutdown
  and check the dependency-close boundary.

## Anti-patterns

| Anti-pattern                             | Failure                                              | Better approach                                  | Narrow exception                   |
| ---------------------------------------- | ---------------------------------------------------- | ------------------------------------------------ | ---------------------------------- |
| Unobserved `submit` Future               | captured failure disappears                          | owner joins/callback/hook supervision            | explicitly lossy best-effort task  |
| Unbounded queue                          | overload moves to heap/tail                          | bounded admission and rejection                  | bounded producer/lifetime proof    |
| CallerRuns by reflex                     | blocks wrong thread/reentrancy                       | analyze causal producer and affinity             | safe synchronous producer feedback |
| Catch all periodic failures and continue | corrupt/repeating bad state                          | classify disable/retry/escalate                  | known isolated transient           |
| `shutdownNow` means stopped              | cooperation required                                 | terminal/resource assertions and escalation      |
| Virtual threads remove rejection         | post-shutdown rejection and resource overload remain | explicit in-flight/resource limits               |
| Executor metrics exact/free              | estimates/cost/races                                 | transition instrumentation + calibrated sampling |

## Definition of done

- [ ] Task ownership, admission, queue/grow/rejection and overload are explicit.
- [ ] Result/failure/cancel is observed on every path, including submitted and periodic tasks.
- [ ] Context/thread-affinity and blocking policy are safe.
- [ ] Shutdown coordinates ingress, grace, residual work, durability and resources.
- [ ] Virtual-thread designs restore resource bounds explicitly.
- [ ] Applicable saturation, failure, cancellation, periodic and deployment checks are reported
      with actual results; omitted or unavailable checks are explicit.

Return the relevant ownership boundary, supported finding or design choice, and the evidence and
remaining checks for that contract. A narrow explanation or supported no-change decision can
complete the task without a capacity experiment or a full lifecycle redesign.

## References

- [Shutdown, rejection and drain](shutdown-and-rejection.md) — read when designing
  overload, admission ownership across cancellation, task wrappers, hook coverage, caller-run drain
  or interrupted shutdown ownership.
- [Scheduled and periodic tasks](scheduled-and-periodic.md) — read for periodic
  failures, scheduler-to-worker dispatch, cancellation retention or replica execution.
- [Java 17 `Executor` execution contract](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/Executor.html) — execution may be inline; actions before submission happen-before task execution.
- [`ThreadPoolExecutor`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html)
- [`ExecutorService`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ExecutorService.html)
- [`ScheduledThreadPoolExecutor`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ScheduledThreadPoolExecutor.html)
