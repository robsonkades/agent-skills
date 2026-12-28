# Cancel the operation and account for cleanup

Use for tasks, callbacks, cancellation tokens, interruption or deadlines. Identify the owner
of work and of each result. Mark the last safe abandonment point and the first irreversible effect.
An interrupted waiter may leave shared work running for peers. A durably accepted job may outlive a
request only under its own named supervisor and resource budget.

## Propagate one budget

1. Translate the boundary budget once into a local monotonic deadline. Use bounded durations
   safely below the signed half-range. Compare by subtraction, `end - System.nanoTime()`.
   Never send an absolute nanoTime value to another process.
2. Before admission, lock acquisition, each retry, I/O phase and result wait, recompute the
   remainder. Expired means refuse new work. Check provider units, rounding and the meaning of
   zero. Never accidentally configure an infinite timeout. Reserve an explicit cleanup budget.
3. Document what wakes each blocked call and what releases its actual resource. Start cancellation
   from the task or operation handle, never a saved pooled worker that could be running its next task.
4. Record caller outcome, cancellation request, acknowledgement, body exit and release separately.
   After grace expiry keep a supervisor, accounting and escalation for survivors. Never recycle a
   connection or permit still in use.

## Handle the actual blocking primitive

| Path                                      | Required response                                                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| InterruptedException can escape           | Cleanup without hiding the cause, then propagate                                                                |
| Runnable or API cannot throw it           | Restore with `Thread.currentThread().interrupt()` and exit promptly with an observable cancellation outcome     |
| Cleanup itself can be interrupted         | Bound cleanup, preserve the original failure and any suppressed failures, restore even if cleanup fails         |
| CPU loop                                  | Poll a visible token or interrupt status often enough for the stop budget. Exit through the same cleanup path   |
| Monitor entry or CompletableFuture.join   | Cannot abandon that wait by interruption. Select interruptible timed acquisition or timed get where needed      |
| Ordinary Future.cancel(true)              | Request interruption where supported. Confirm actual exit independently of isDone or isCancelled                |
| Blocking provider, channel or native call | Use the documented per-operation timeout, abort or exclusively owned close. Test wakeup and reuse on the target |

**NEVER** log and continue after interruption, retry it as transient failure or clear status to get
past a wait. `Thread.interrupted()` clears the signal. Consume it only to propagate cancellation.
A failed worker's wrapped InterruptedException is evidence about that worker. Do not manufacture
a new interrupt on an unrelated observing thread. Distinguish it from interruption of `get` itself.

## Resolve races explicitly

- Cancellation before task entry competes with the body's claim on pre-acquired resources.
  Choose one atomic winner. A body-only finally cannot clean up work that never ran.
- Cancellation before a provider handle is returned must be remembered. Publish the handle
  atomically with the pending-cancel check, then abort outside the state lock. Bound the abort hook,
  including rejected dispatch. Late results must be adopted or closed exactly once.
- Interrupting some I/O closes the channel for **all** users. In particular check an already-set
  interrupt on an InterruptibleChannel. Verify ownership before interrupting a borrower.
  For noncooperative calls use provider timeouts or an owned isolation boundary. Ban Thread.stop.
- After external dispatch, expose an unknown outcome until the provider confirms it. A local
  timeout cannot roll back a commit. Never retry an ambiguous effect without a safe recovery policy.

## Verify

Force cancellation before entry, after acquisition, while blocked, after commit and concurrently
with normal completion. Hold cleanup independently. Assert one terminal result, original cause,
interruption propagation, no signal to the next pool user and one release after last use.
Report request-to-release time, remaining work and the escalation owner. Use an external watchdog
for a deliberately stuck provider.

Check [Future cancellation](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Future.html)
and [channel interruption](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/nio/channels/InterruptibleChannel.html).
