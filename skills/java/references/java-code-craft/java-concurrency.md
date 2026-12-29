# Java Code Craft — determinism and concurrency

## 1. Make time and identifiers explicit

Inject `java.time.Clock` for business time and an ID generator for new identifiers.
Keep `Instant.now()`, `LocalDate.now()` and `UUID.randomUUID()`
out of the decision itself. Accept a supplied instant or ID directly when the caller
already owns it. Use the business zone for calendar dates and a monotonic source
for elapsed budgets.

Pin the clock and supply distinct IDs in a known order. Exercise both sides of a
cutoff and check how many IDs are consumed on success, rejection and retry. Preserve
the same ID across retries when it identifies the same logical operation.

## 2. Pass context and bound work

- Prefer explicit arguments for short call chains. On Java 25+ prefer `ScopedValue` (JEP 506)
  to `ThreadLocal` for immutable one-way context across indirect calls. On earlier
  releases keep the compatible path unless the exact preview is approved.
- Never assume an executor propagates a scoped binding. Pass the
  value or rebind it around the task. Check the identity inside the task and
  restoration on success and failure. Preserve framework-owned context protocols.
- For independent blocking tasks on Java 21+, use a virtual thread per task, for
  example with `Executors.newVirtualThreadPerTaskExecutor()`. Never pool virtual
  threads. Keep CPU parallelism bounded separately.
- Bound admission before submission. Limit active downstream calls with a `Semaphore`
  or the existing connection pool. Check waiting capacity separately. Saturate the
  dependency, cancel a caller and verify capacity returns only after actual release.

See [virtual threads](https://docs.oracle.com/en/java/javase/25/core/virtual-threads.html).

## 3. Keep callbacks outside locks

Prefer immutable snapshots, confinement or bounded message passing. For lock-protected
state, validate and commit the transition under the lock. Capture the notification data,
release the lock, then invoke listeners, gateways or overridable methods. Preserve
required delivery order. Test a reentrant listener and a throwing listener.

Avoid new `wait()`, `notify()` and `notifyAll()` protocols. Choose the primitive for
the invariant, such as a bounded `BlockingQueue` for handoff or a `CountDownLatch`
for a one-time milestone. Bound waits and preserve interruption.
