# Synchronizers and conditions

Complete classes here compile against JDK 25, `java.base` only, no external dependencies; shorter
fragments are method bodies in that same setting.

## Latch vs barrier vs phaser

|                  | Parties               | Reusable | Dynamic | Interruptible wait                                        | Action on trip                          |
| ---------------- | --------------------- | -------- | ------- | --------------------------------------------------------- | --------------------------------------- |
| `CountDownLatch` | fixed at construction | **no**   | no      | yes (`await`)                                             | none                                    |
| `CyclicBarrier`  | fixed at construction | yes      | no      | yes                                                       | a `Runnable` barrier action             |
| `Phaser`         | dynamic, ≤ 65535      | yes      | **yes** | `awaitAdvance` is **not**; `awaitAdvanceInterruptibly` is | overridable `onAdvance(phase, parties)` |

### Check whether every signaler can run

Count accepted tasks separately from tasks able to reach the synchronization point. With
three barrier participants on a fixed two-worker executor, two tasks can occupy both workers
in `await()` while the third remains queued. All submissions succeeded, but the generation
cannot finish normally. A coordinator waiting for children queued behind it can create the
same dependency through a latch.

Inspect the wait-for chain, including executor slots and locks/permits retained by waiters.
Waiting on a latch/barrier does not release an unrelated lock or permit needed by a signaler.
Virtual-thread parking does not release those application resources. Conversely, a latch
count larger than the pool is valid when tasks can finish sequentially and its coordinator
does not block their execution; do not equate every party count with a minimum pool size.

Choose a schedule/protocol that permits the required signals, and define bounded abort and
cleanup for missing parties. A timeout exposes or ends a failed wait; it does not make an
impossible normal schedule viable. Executor admission, restructuring and lifecycle choices
belong to [Executor lifecycle](../executors-and-task-lifecycle/guide.md); verify the synchronization requirement here first.

### CountDownLatch — a gate, not a rendezvous

"This is a one-shot phenomenon — the count cannot be reset." And: it "doesn't require that threads
calling `countDown` wait for the count to reach zero before proceeding" — nobody meets, one side
signals and the other side learns.

Failure modes:

- **A completion signal skipped on failure** — when the count represents terminal task attempts,
  signal in `finally`; a worker that throws otherwise leaves the coordinator blocked in
  `await()` forever. The dump shows one thread parked in
  `CountDownLatch$Sync` / `AbstractQueuedSynchronizer.acquireSharedInterruptibly`, no progress, no
  error in the log, and a restart appears to fix it.
- **`await()` with no timeout in a request path** — an unbounded hang. Use
  `await(timeout, unit)` and check the returned `boolean`.
- **A count derived from a collection that can change** — it never reaches zero, or reaches it
  early.
- **Swallowing `InterruptedException`** (as the javadoc's own `Worker` sample does). See
  [Cancellation](../cancellation-and-interruption/guide.md).

```java
CountDownLatch done = new CountDownLatch(tasks.size());   // size read once, before any submit
var firstFailure = new java.util.concurrent.atomic.AtomicReference<Throwable>();
for (Runnable t : tasks) {
    executor.execute(() -> {
        try {
            t.run();
        } catch (RuntimeException | Error failure) {
            firstFailure.compareAndSet(null, failure);
            throw failure;
        } finally {
            done.countDown();
        }
    });
}
if (!done.await(30, TimeUnit.SECONDS)) {                  // bounds waiting, not worker lifetime
    throw new TimeoutException("workers did not finish");
}
if (firstFailure.get() != null) throw new ExecutionException(firstFailure.get());
```

If `execute` throws, abort this batch and abandon its private latch. The owner still has
to account for accepted work and arrange cleanup. Never decrement again just because
`execute` threw `RejectedExecutionException`. An [Executor](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Executor.html)
can run the wrapper inline. With `Runnable::run`, let the first of two tasks throw that
exception from a nested submission. Its `finally` has already signalled once. A second
signal would open the gate before the other task even started. Compare a true rejection
before entry, where the wrapper never signals. A protocol that continues after rejection
needs a distinct, exactly-once outcome for each skipped party.

Count zero proves the expected signals, not successful work: capture failures separately before
signalling and check them after successful `await`. A readiness gate must not admit requests
merely because failed initializers ran their `finally`: record each outcome, wait for attempts to
finish, then publish readiness only if its success condition holds. If the count instead denotes
successful events, preserve that meaning and provide a separate failure/abort path; blindly
moving its signal into `finally` changes the contract. A timed-out or interrupted wait does not
establish the latch's successful-await publication guarantee for unfinished workers. This
snippet also assumes a stable task list and an executor that reports rejection. Queued tasks
removed before running or silently discarded never execute their `finally`.
For lexically owned child tasks whose results and lifetime must be joined, compare
`StructuredTaskScope` via [Structured concurrency](../structured-concurrency/guide.md) when the target permits its preview API. Keep a
latch for an appropriate one-shot gate or external completion signal.

### CyclicBarrier — reusable, with all-or-none breakage

Reusable after the waiting threads are released. The optional `Runnable` runs once per barrier
point, "after the last thread in the party arrives, but before any threads are released", so it is
where shared state is updated between phases. `await()` returns the arrival index, which gives the
`if (barrier.await() == 0) { … }` idiom for electing one thread.

Election after `await()` is not the constructor's barrier action: other parties may already
be running. Put aggregation needed by their next phase in the barrier action, or add a second
coordination step. The documented happens-before chain runs from pre-await work through the
barrier action to successful returns; work performed by the elected thread after its return
does not gain that ordering automatically. Post-return election fits work such as logging
that does not require peers to remain suspended.

**Breakage is all-or-none:** if any thread leaves the barrier point early through interruption,
failure or timeout, every other waiting thread leaves abnormally with `BrokenBarrierException`
(or `InterruptedException` if also interrupted around that time).
Failure **before** `await()` does not break the barrier automatically. Arrange bounded waits and
coordinator failure handling; a missing party otherwise strands those that did arrive.

Failure modes:

- **Party-count mismatch** — `new CyclicBarrier(N)` with N−1 live threads parks every one of them
  forever. The dump shows all workers in `CyclicBarrier.dowait`, zero CPU, no error.
- **A barrier action that throws** propagates to the triggering thread _and_ breaks the barrier for
  everyone.
- **Treating `BrokenBarrierException` as retryable** — once broken it stays broken until `reset()`,
  and the javadoc warns that resets after a breakage "can be complicated to carry out … It may be
  preferable to instead create a new barrier for subsequent use". A retry loop without that spins
  hot, failing instantly every phase.

### Phaser — dynamic parties or separate arrival and waiting

Registration can change at any time (`register()`, `bulkRegister(int)`, `arriveAndDeregister()`),
and "tasks cannot query whether they are registered". Arrival and waiting are separate: `arrive()`
and `arriveAndDeregister()` do not wait for other parties' arrivals and return a phase number
(a custom `onAdvance` still runs synchronously when the phase advances);
`arriveAndAwaitAdvance()` is the `CyclicBarrier.await` analogue. `awaitAdvance` keeps waiting even
if the thread is interrupted — use `awaitAdvanceInterruptibly` when that matters.

`isTerminated()` checks termination; a **negative synchronization result** also indicates it.
Do not infer continued operation from a nonnegative arrival result. In OpenJDK 25's
`arriveAndAwaitAdvance`, the last arriver can return the next nonnegative phase even when its
`onAdvance` returned `true` — reproduced on Temurin 25.0.3+9 despite the API's negative-result
wording. Check `isTerminated()` before continuing into another phase. This is an implementation
caveat, not a portable promise of a positive result. The default `onAdvance` terminates when
deregistration drops registered parties to zero. The phase
number wraps to zero after `Integer.MAX_VALUE`. The implementation restricts parties to **65535**
and throws `IllegalStateException` beyond it — reachable with virtual threads, and the documented
answer is tiering phasers into a tree.

Account for exactly one arrival per registered party per phase. A departing, not-yet-arrived party
can use `arriveAndDeregister`; applying it mechanically in `finally` after `arrive()` can count a
second arrival in the same phase and advance before another party finishes. The phaser tracks
counts, not party identities. Interruption/timeout of `awaitAdvanceInterruptibly` changes no
registration or arrival state: track the party's phase explicitly, or use a coordinated group
abort such as `forceTermination()` when that is the intended policy. Termination releases phaser
waiters; it does not stop their work or clean their resources.

A custom `onAdvance` has a different failure contract from a barrier action: if it throws, the
exception reaches the party attempting advancement and the phase does **not** advance. Peers can
remain waiting. Keep the hook bounded; arrival, registration or waiting calls on this phaser from
the hook have unspecified effects. Report failure through a thread-safe outcome channel and let
the owner terminate the group and clean up its tasks, or catch an expected failure in the hook,
record it and return `true` to terminate. Waiters must check termination and the reported outcome,
not proceed to another phase or blindly repeat an arrival. Test a throwing hook as well as a
normal advance and deliberate termination.

Other failures: treating a negative return as normal advancement, or using monitoring counts to
decide who may arrive. `getRegisteredParties()`/`getArrivedParties()` can reflect transient states
and cannot replace the party protocol.

For fixed parties needing only repeated rendezvous, `CyclicBarrier` is usually simpler. Separate
arrival/waiting and explicit termination can justify a phaser even when the party count is fixed.

## Semaphore

**Fairness.** Non-fair permits **barging**: a thread invoking `acquire()` can be allocated a permit
ahead of one already waiting. The javadoc's guidance, quoted rather than rationalised: "Generally,
semaphores used to control resource access should be initialized as fair, to ensure that no thread
is starved out from accessing a resource. When using semaphores for other kinds of synchronization
control, the throughput advantages of non-fair ordering often outweigh fairness considerations."
That is the opposite default from `ReentrantLock`'s javadoc, and neither page explains the
difference. Whether _your_ limit should be fair is a sizing question about hold-time variance and
tail latency — [Bulkheads](../concurrency-limiting-and-bulkheads/guide.md) owns it; do not port one page's default to the
other primitive on the strength of the wording alone.

**The untimed `tryAcquire()` does not honour fairness** — it takes any available permit whether or
not others are waiting. The javadoc names the fix: "If you want to honor the fairness setting, then
use `tryAcquire(0, TimeUnit.SECONDS)` which is almost equivalent (it also detects interruption)."
Proved deterministically on 25.0.3, with one permit free and one thread already queued:

```
fair=true  available=1 queued=1 -> tryAcquire()=true, tryAcquire(0,SECONDS)=false
fair=false available=1 queued=1 -> tryAcquire()=true, tryAcquire(0,SECONDS)=true
```

**No ownership.** "There is no requirement that a thread that releases a permit must have acquired
that permit by calling `acquire()`. Correct usage of a semaphore is established by programming
convention in the application." That makes a binary semaphore releasable by a non-owner — useful
for deadlock recovery, and the reason for the two failure shapes below.

1. **Leak on the exception path — permits vanish.**

   ```java
   sem.acquire();
   doWork();          // throws
   sem.release();     // never reached
   ```

   Available capacity can decay over time and does not recover without a compensating release;
   `availablePermits()` trends to 0; threads pile up parked in `Semaphore$NonfairSync`. The classic
   "fine after a restart, degrades over a week" ticket. Fix: `acquire()` immediately before `try`,
   `release()` in exception-safe cleanup after the protected resource use actually ends.

2. **Over-release — permits multiply.** A double `release()`, or a `release()` on an error path
   that also ran normally, _silently raises the limit_. You observe 12 in-flight calls against a
   semaphore of 8 and nothing anywhere reports it. Fix: a boolean `acquired` flag or a single
   well-defined release site, plus `assert availablePermits() <= configured`.

3. **Interruption.** `acquire()` throws `InterruptedException` _without_ taking a permit, which is
   correct. `acquireUninterruptibly()` does not throw — combined with a leaked permit it produces a
   thread that can never be shut down.

```java
if (!sem.tryAcquire(200, TimeUnit.MILLISECONDS)) {   // honours fairness, bounded, interruptible
    return Response.shedLoad();
}
try {
    return callDownstream();
} finally {
    sem.release();                                    // exactly one release site
}
```

This shape assumes `callDownstream()` ends the protected use before it returns or throws. Returning
a future, timing out a waiter or accepting a cancellation request may leave work running; retain
the permit until that work's terminal cleanup if the limit bounds actual resource use. If closure
fails and the resource remains active, retain or otherwise reserve its capacity and make recovery
the owner's responsibility; attempting cleanup alone does not prove capacity is free.

`reducePermits(int)` is `protected`; dynamic resizing therefore needs an owned abstraction and a
protocol for in-flight holders. `drainPermits()` changes immediately available permits but does not
revoke permits already acquired. Bulkhead framing belongs to
[Bulkheads](../concurrency-limiting-and-bulkheads/guide.md).

## Exchanger

"A synchronization point at which threads can pair and swap elements within pairs … An `Exchanger`
may be viewed as a bidirectional form of a `SynchronousQueue`." The canonical use is
double-buffering: the filler swaps a full buffer for an empty one.

It pairs exactly **two** threads, `exchange(v)` blocks indefinitely without a partner, and
`exchange(v, timeout, unit)` throws `TimeoutException`. With virtual threads and a capacity-1
queue a one-way pipeline may be simpler, but one queue does not implement the two-way ownership
swap: returning reusable buffers needs its own path or pool. (Pre-JDK 24 it also spun in ways hostile to
virtual threads — JDK-8338146, fix version 24.)

## The Condition protocol

`Condition` "factors out the `Object` monitor methods (`wait`, `notify` and `notifyAll`) into
distinct objects to give the effect of having multiple wait-sets per object". Obtain one with
`lock.newCondition()`. Awaiting "atomically releases the associated lock and suspends the current
thread".

### Keep the predicate test and wait registration under one lock

Trace the concrete waiter and signaler, including callbacks and early returns: which lock instance
guards the predicate, where is it tested, and which paths change it? For the usual guarded-state
protocol, acquire that lock before testing the predicate, call `await` inside its `while`, and
change the state and signal while holding the same lock. `ReentrantLock.newCondition()` requires
its lock for both waiting and signalling, otherwise it throws `IllegalMonitorStateException`.
A different `Condition` implementation must document any different semantics. Signalling does
not release the lock; an awakened waiter must reacquire it before proceeding.

The loop alone is insufficient. Consider `while (!ready)` outside the lock, with acquisition and
`await()` inside the loop body:

1. The waiter reads `ready == false` and pauses before acquiring the lock.
2. The signaler acquires the lock, sets `ready = true`, signals and unlocks; no waiter is registered.
3. The waiter acquires the lock and calls `await()` without rechecking, although `ready` is true.

With no further signal it can remain parked. Making `ready` volatile does not make its test and
wait registration atomic, and `signalAll()` cannot notify a waiter that has not yet registered.
Move the predicate test inside the locked region; do not add polling or repeated signals to mask
the gap. Preserve the existing interruption and timeout policy when fixing the critical section.
Validate both signal-before-wait and wait-before-signal schedules with bounded coordination and
cleanup; record actual predicate/wait events rather than treating a sleep or one passing stress
run as proof that the race is impossible.

### The `while` loop is mandatory — three independent reasons

1. **Spurious wakeup**, permitted as a concession to platform semantics.
2. **`signalAll` wakes every waiter** but a state change may enable only one to proceed, as with
   one item becoming available to several consumers.
3. **Barging**: between the signal and the waiter re-acquiring the lock, a third thread can acquire
   the lock and invalidate the predicate. Non-fair locking permits this; it does not guarantee
   that it occurs — which is why `if` is wrong even on a hypothetical platform with no spurious
   wakeups.

Symptom of an `if`: a bounded buffer that occasionally overwrites an element or returns a stale
one; an `ArrayIndexOutOfBoundsException` or a negative count, appearing only under load.

### `signal` vs `signalAll`

For the bounded buffer below, one insertion/removal enables one interchangeable waiter on
the matching condition, and every state change signals it. No application-level onward
signal is required merely because another thread consumed the opportunity; the loop rechecks
the predicate. If one change enables multiple waiters, signal enough or use `signalAll()`.
If waiters on one condition await different predicates, `signal()` can wake
the wrong one and the right one sleeps forever — a **lost wakeup**, permanent and silent, and the
hardest bug here to diagnose because every thread looks normally parked.

Multiple `Condition`s let one lock separate waiters by predicate. An object's monitor has one
wait-set and `notify()` selects a waiter arbitrarily. With different predicates sharing that
wait-set, use `notifyAll()` unless the protocol proves that any selected waiter preserves
progress; alternatively separate predicates with conditions. A monitor with interchangeable
waiters can remain appropriate when each notification enables one waiter and every relevant
state change notifies. Keep the predicate loop and lock discipline in either design; the mere
presence of waiting does not justify replacing an adequate monitor protocol.

### The bounded buffer, and why not to write it

```java
import java.util.Objects;
import java.util.concurrent.locks.*;

final class BoundedBuffer<E> {
    private final Lock lock = new ReentrantLock();
    private final Condition notFull = lock.newCondition();     // one condition per predicate
    private final Condition notEmpty = lock.newCondition();
    private final Object[] items = new Object[100];
    private int putptr, takeptr, count;

    public void put(E x) throws InterruptedException {
        Objects.requireNonNull(x);
        lock.lockInterruptibly();
        try {
            while (count == items.length) notFull.await();     // while, never if
            items[putptr] = x;
            if (++putptr == items.length) putptr = 0;
            ++count;
            notEmpty.signal();                                 // uniform waiters, one-in/one-out
        } finally { lock.unlock(); }
    }

    @SuppressWarnings("unchecked")
    public E take() throws InterruptedException {
        lock.lockInterruptibly();
        try {
            while (count == 0) notEmpty.await();
            E x = (E) items[takeptr];
            items[takeptr] = null;                    // release the consumed reference
            if (++takeptr == items.length) takeptr = 0;
            --count;
            notFull.signal();
            return x;
        } finally { lock.unlock(); }
    }
}
```

This adapts the `Condition` javadoc sample with interruptible acquisition, null rejection and
cleared consumed slots. The javadoc ends with a statement of
"do not write this": "(The `ArrayBlockingQueue` class provides this functionality, so there is no
reason to implement this sample usage class.)" Read it as the shape to copy when your predicate is
genuinely novel — and reach for `ArrayBlockingQueue` when it is not.

### Timeout arithmetic

`awaitNanos` takes nanoseconds specifically so that re-waits do not accumulate truncation error; it
returns "an estimate of the number of nanoseconds remaining to wait", or ≤ 0 if it timed out. The
canonical loop:

```java
boolean aMethod(long timeout, TimeUnit unit) throws InterruptedException {
    long nanosRemaining = unit.toNanos(timeout);
    lock.lock();
    try {
        while (!conditionBeingWaitedFor()) {
            if (nanosRemaining <= 0L) return false;
            nanosRemaining = theCondition.awaitNanos(nanosRemaining);   // carry the remainder
        }
        return true;
    } finally { lock.unlock(); }
}
```

The bug this prevents is re-passing the _original_ timeout inside the loop: with N wakeups the
total wait becomes N × timeout, an unbounded wait dressed as a bounded one. The symptom is a
"5-second timeout" that occasionally takes minutes and never reports a timeout. `await(time, unit)`
returns `false` on timeout but gives no remaining time. A re-wait loop can still be correct by
carrying an absolute monotonic deadline; `awaitNanos` is convenient when carrying a remaining
budget.

This fragment budgets condition waiting after an unbounded `lock.lock()`; it is not an
end-to-end operation deadline. For that contract, include timed lock acquisition and
predicate/processing time in one monotonic budget. Returning from await still requires
reacquiring the lock, so timeout expiration is not a hard bound on response time.

`awaitUninterruptibly()` is appropriate only when the operation deliberately defers cancellation
and the surrounding lifecycle has another bound. In a request path it can delay shutdown
indefinitely if no signal arrives.

Two further contract points. The three waiting forms (interruptible, non-interruptible, timed) are
not required to give identical guarantees, and an implementation "can favor responding to an
interrupt over normal method return" — so an `InterruptedException` does **not** prove the
condition was not signalled. And a `Condition` is an ordinary object: `synchronized (cond) {
cond.wait(); }` compiles, runs, and has no specified relationship with the associated `Lock`. The
javadoc recommends never using a `Condition` that way.

## Authoritative references

- [Java 25 `CountDownLatch`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/CountDownLatch.html)
- [Java 25 `CyclicBarrier`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/CyclicBarrier.html)
- [Java 25 `Phaser`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Phaser.html)
- [OpenJDK 25 GA `Phaser` source](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/java/util/concurrent/Phaser.java) — `arriveAndAwaitAdvance` termination-state update and returned phase.
- [Java 25 `Semaphore`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Semaphore.html)
- [Java 25 `Condition`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/locks/Condition.html)
- [Java 25 `Object.notify`](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/Object.html#notify()>)
- [Java 25 `ReentrantLock.newCondition`](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/locks/ReentrantLock.html#newCondition()>)
- [Java 25 `ThreadPoolExecutor`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html)
