# Interrupt handling by boundary

## Signal the intended task

A delayed timeout callback holding a pooled worker's `Thread` can interrupt a later task after
the intended task returns. Checking a completed flag before `interrupt()` still races that
return. Cancelling the timer is useful cleanup, but does not prove an already-running callback
has finished. Prefer the task's owned `Future` or provider handle and verify its cancellation
contract. OpenJDK 25.0.3 `FutureTask` coordinates cancellation delivery with exit from `run`;
do not recreate that lifecycle protocol with a raw saved thread reference. Direct interruption
can remain appropriate for a dedicated owned thread whose lifetime is the work's lifetime.

Interrupt status carries no source identity or count; two requests do not become two queued
interrupts. If cause/precedence matters, publish it through the owner's synchronized or atomic
state rather than infer it from the bit. For a first-winner policy an atomic reference to an
immutable cancellation cause can publish cause and decision together; a plain boolean cannot
provide cross-thread visibility by itself. A volatile flag suffices for a simple one-way signal,
but not for a compound check-and-update race. Do not reset a token while tasks from its previous
lifetime can still observe it. Visibility and waking a blocking operation are separate duties.

## Cleanup when the body may never run

A task-body `finally` only runs if execution enters its `try`. A resource or semaphore permit
acquired by the submitter can therefore leak when cancellation prevents the body from starting.
Rejection, silent discard and shutdown queue draining also need an owner for that acquisition.

Choose by the resource's required lifetime:

- If it is needed only during execution, acquiring it inside the task can keep acquisition and
  release together; cancellation before entry then leaves nothing acquired. Release only after
  successful acquisition, and keep acquisition itself cancellable or bounded as required.
- If a permit bounds **queued plus running** work, keep admission before submission. Moving it
  inside the worker changes that bound and may occupy workers waiting for admission. Likewise,
  preserve a pre-acquired resource when an existing contract requires that lifetime.

Prefer an adequate existing lifecycle mechanism. When ownership must be handed across submission,
coordinate task entry and abandonment with one atomic transition or lock, separate from the
Future's public outcome. This is an ownership sketch, not a replacement Future implementation:

```text
NOT_STARTED -> RUNNING -> RELEASING -> RELEASED
NOT_STARTED -----------> RELEASING -> RELEASED  (abandoned without resource use)
```

Before touching the resource, the body must claim `NOT_STARTED -> RUNNING`. Cancellation,
rejection or removal of never-started work may instead claim `NOT_STARTED -> RELEASING` and
release it; a later body entry must fail its claim and skip resource use. If the body wins,
it retains cleanup responsibility until its last possible use, including downstream users
whose lifetime it owns. Cancellation then requests a stop without returning live capacity or a
borrowed resource to its pool. An explicitly supported close/abort can signal cancellation, but
does not establish safe reuse or physical termination. Record cleanup failures separately from
successful `RELEASED` state and apply the bounded cleanup policy below.

An atomic "released once" flag alone prevents double release, not premature release. A separate
`if (!started)` check races task entry. Both paths must agree atomically which owns the resource.

`FutureTask.done()` runs on transition to a completed Future state, including cancellation; it
does not establish that a running body has exited. Unconditional cleanup there can release a
permit while work continues, or close a resource still in use. It can participate in the
never-started branch only with the shared ownership claim above; once running, release belongs
to the body's exit path. Keep hook work bounded: OpenJDK 25.0.3 can invoke `done()` on the thread
calling `cancel`. Do not invoke blocking cleanup while holding the ownership lock.

Establish ownership before calling the executor: `CallerRunsPolicy` can run the task inline.
Inspect rejection policy as well as `submit`'s exception path. `AbortPolicy` throws, while
`DiscardPolicy` silently drops work and `CallerRunsPolicy` also discards after shutdown. If
cleanup depends on knowing that work will never run, use an observable rejection/drop policy
or an owner-controlled abandonment path. Keep enough submission identity to resolve drained or
dropped tasks and their waiters; a normally returned `submit` call is not universal evidence of
admission. Test cancellation before entry, both winners of the entry race, rejection and drain,
and a running task that delays interruption until an independent release signal. Assert no use
after release, exactly one release per successful acquisition, and a separate release signal
when the Future is already cancelled.

## Handler patterns

### Propagating API

Partial Java sketch: application-specific types and methods are placeholders. Here `acquire`
must clean up a partially acquired resource itself if it fails, and `release` must be bounded
and nonthrowing. Otherwise use try-with-resources where suitable, or explicitly preserve the
primary exception and attach cleanup failure as suppressed; an ordinary throwing `finally`
would replace the interruption.

```java
Result load() throws InterruptedException {
    Resource r = acquire();
    try { return doInterruptibleWork(r); }
    finally { release(r); }
}
```

Cleanup must not erase the original interruption if it also fails; define suppression/reporting.

### `Runnable`/callback unable to declare

Partial Java sketch for a boundary that must restore status to its caller. `cleanup` here must
be bounded, noninterruptible and nonthrowing; report cleanup failure through an explicit
owner-visible channel. If cleanup can throw, add primary-exception suppression as above.
Deferring restoration until cleanup completes avoids presenting the caught interrupt to cleanup
as a fresh request to abort. It does not prevent a second interrupt arriving during cleanup.

```java
public void run() {
    boolean interrupted = false;
    try {
        loop();
    } catch (InterruptedException e) {
        interrupted = true;
    } finally {
        try {
            cleanup();
        } finally {
            if (interrupted) Thread.currentThread().interrupt();
        }
    }
}
```

Restoration lets an outer owner observe status when one exists. At a terminal thread/task owner,
cleanup and termination can consume the signal deliberately; document it rather than restoring by
ritual.

If cleanup itself must block interruptibly, design a separate bounded cleanup policy: preserve
each interruption, use the remaining cleanup budget, and report/escalate failure to release.
Do not repeatedly restore and retry an interruptible wait: it may throw immediately forever.

### Preserve invariant then honor

```text
interrupt arrives inside short non-cancellable transition
  -> remember/restore status
  -> finish or roll back invariant without new unbounded work
  -> release resources/locks
  -> propagate/terminate immediately afterward
```

Use this only for bounded correctness-critical regions, not through a remote call.

## Status traps

- methods throwing `InterruptedException` commonly clear status as specified;
- `Thread.interrupted()` clears; use intentionally;
- broad catches can accidentally swallow interruption/cancellation;
- retry loops must not retry interrupted calls as ordinary transient failures;
- clearing status to call an API requires a plan to restore/translate afterward.

## Multiple sources and shutdown

Use an atomic terminal-state transition recording the cause according to policy. Resolve normal
completion versus cancel, failure versus deadline, shutdown versus request cancel, resource-close
exception versus interrupt, and cancel versus durable commit.

`shutdownNow()` is best effort: it commonly interrupts started tasks and returns tasks never
commenced. Test tasks that block, swallow signals or own resources. Returned `Runnable`s are not
automatically durable business work.

Draining the executor queue does not guarantee that the corresponding submitted Futures become
cancelled. Retain owned Future handles and explicitly resolve/cancel never-started submissions
according to policy, reclaim pre-acquired resources through the ownership protocol above, then
notify their waiters. Do not assume an arbitrary queue wrapper is the
same object as the caller's Future. `awaitTermination` observes executor termination; the
cancelled state of a Future alone does not establish it. On JDK 19+, `ExecutorService.close()`
waits for termination without a timeout, so try-with-resources is not a bounded shutdown policy
for uncooperative work. If interrupted while waiting, `close()` invokes best-effort cancellation
as with `shutdownNow()`, continues waiting for executing tasks, and reasserts the owner's interrupt
status before returning. It does not throw `InterruptedException` as an early exit. Check and honor
the outer cancellation contract after cleanup; do not clear or restore status by blanket rule.

## Review checklist

- [ ] Catch blocks distinguish cancellation from ordinary failure.
- [ ] Cleanup preserves root signal/error and cannot hang indefinitely.
- [ ] Polling cadence has a maximum latency and no logging storm.
- [ ] Locks/invariants identify safe cancellation points.
- [ ] Framework/executor/scope owner sees the expected terminal state.
- [ ] Context is removed even on cancellation.
- [ ] Metrics distinguish requested, acknowledged, terminated and released.

## Authoritative references

- [`Thread.interrupt`](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/Thread.html#interrupt()>)
- [`InterruptedException`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/InterruptedException.html)
- [`FutureTask` completion and cancellation](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/FutureTask.html)
  — `done()` observes Future completion, which can precede the cancelled body's exit.
- [`ThreadPoolExecutor` rejection policies](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html)
  — rejected submissions may throw, run inline or be silently discarded according to policy.
- [`ExecutorService`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ExecutorService.html)
- [Java memory model, synchronization order](https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html#jls-17.4.4)
  — volatile publication and interrupt detection; application cause/state still needs its own protocol.
- [OpenJDK 25.0.3 `FutureTask`](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/java.base/share/classes/java/util/concurrent/FutureTask.java)
  — `cancel`, `run` and `handlePossibleCancellationInterrupt` coordinate late interrupt delivery;
  implementation evidence, not a guarantee for arbitrary Future implementations.
