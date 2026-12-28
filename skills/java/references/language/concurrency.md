# Concurrency at Java call sites

Read before changing tasks, shared state, locks, context propagation or asynchronous work.
Trace submission, execution, blocking points, state ownership, completion, cancellation and
shutdown. Identify who can still be running after a timeout.

## Select execution and limits

- Blocking, independent I/O on Java 21+ may use a virtual thread per task. NEVER pool
  virtual threads. Keep CPU work bounded by actual processor capacity. Do not move
  blocking work into `parallelStream()` or an implicit common-pool continuation.
- BAN unlimited admission for externally driven work. `newFixedThreadPool(n)` bounds
  active workers but queues without a bound. `newCachedThreadPool()` can expand without
  a useful worker cap. `newVirtualThreadPerTaskExecutor()` supplies no admission bound.
  State maximum outstanding tasks, active downstream calls, queue/wait time, deadline
  and rejection behavior separately. Bound work before submitting or creating tasks.
- A semaphore acquired inside millions of tasks still leaves millions of waiters.
  For permits acquired before submission, account for rejection and tasks cancelled
  before start. Release exactly once after actual use ends. NEVER free capacity merely
  because the caller stopped waiting. Do not close a shared executor from a borrower.
- `StructuredTaskScope` is preview on Java 25. Require approved preview for the exact compile, test and runtime release. Check
  the exact fork, join, failure, timeout and close contracts. Otherwise use supported
  executor APIs with explicit result collection, sibling cancellation and termination.

## Inspect pinning and visibility

| Observation                               | Required decision                                                                                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JDK 21–23, blocking inside `synchronized` | Check carrier pinning evidence. Shorten critical sections or use a suitable lock when it preserves atomicity and improves the measured problem.                                    |
| JDK 24+, monitor contention               | Ordinary monitor blocking no longer has the earlier pinning behavior. Diagnose contention separately. Check native/foreign calls for remaining pinning.                            |
| Shared state                              | Identify a happens-before edge for publication and a protocol for later writes. `final` freezes references, not future mutations of their contents.                                |
| Check then act, read then update          | Guard the whole invariant. A concurrent collection or volatile reference alone does not make a sequence atomic. Retryable atomic callbacks must have no required external effects. |

NEVER let `this` escape construction through listener registration, task submission or
an overridable call. Publish after completion through a lock, volatile handoff, class
initialization or another documented edge. Avoid racy caches. Require a visibility
argument and measurements before adding even a deterministic derived-value cache.

## Bind context and observe failure

Prefer explicit arguments. On Java 25+ use `ScopedValue` for immutable one-way data
whose binding ends with a call. Verify inheritance for the exact structured task API.
Arbitrary executor submissions do not automatically inherit bindings. If `ThreadLocal`
is necessary, restore a previous binding or remove an owned value in `finally`. Avoid
per-thread expensive caches with virtual threads. Test reused workers across tenants.

Observe returned futures. Distinguish rejection before execution, failure, cancellation
and timeout. Propagate `InterruptedException` when possible. When translating, restore
the flag and stop work. Never retry interrupted work as a transient outage.

For Java 25 without preview, keep a binding private and constrain its lifetime to the
operation. Do not store the binding in a request object or assume a submitted worker
can read it.

```java
private static final ScopedValue<String> REQUEST_ID = ScopedValue.newInstance();

static void inRequest(String id, Runnable action) {
    ScopedValue.where(REQUEST_ID, java.util.Objects.requireNonNull(id, "id"))
            .run(java.util.Objects.requireNonNull(action, "action"));
}
```

Test nested calls and exceptions. The outer binding must be restored and the outermost
exit must leave no binding.

## Verify

Use barriers or latches and bounded waits to force overlap, saturation, cancellation
during use, failure before start and completion after timeout. Assert no leaked permit,
stale context, orphaned result or unobserved failure. A passing schedule cannot prove
publication safety. Route lock design, deadlock analysis and capacity sizing to
the concurrency guide `references/concurrency.md` with the release, ownership and blocking evidence.

[Virtual threads in 21](https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html)
· [Virtual threads in 24](https://docs.oracle.com/en/java/javase/24/core/virtual-threads.html)
· [Executors](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Executors.html)
· [ScopedValue](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/ScopedValue.html)
· [StructuredTaskScope](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.html)
