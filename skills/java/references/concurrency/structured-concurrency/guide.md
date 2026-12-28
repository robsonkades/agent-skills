# Own lexical child lifetimes

Use for fan-out and scopes. Before choosing an API, check the effective release and read [the release matrix](api-by-jdk-version.md). Confirm children
are independent, share a deadline and belong to the caller until termination. Preserve sequential
execution for dependent calls. Detached jobs require a service owner.

## Choose the outcome before the API

| Requirement             | Enforce                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| Every value required    | Cancel unfinished siblings on failure, retain the cause and wait for cleanup                        |
| First successful result | Specify all-failed behavior and disposal of late successes. Bound redundant load                    |
| Partial success         | Retain each outcome, distinguish failure, expiry and unavailable results, define minimum usable set |
| Quorum                  | Define agreement, impossible quorum, nulls, concurrency of callbacks and early cancellation         |

**FORBIDDEN** joining with awaitAll and discarding handles. It does not surface individual child
failures. A nested failure must reach the parent or be recorded as a typed partial result.
Inspect SUCCESS before get and FAILED before exception. Never read owner results before the target
join contract permits it. For a custom Joiner use a fresh instance per scope and synchronize
concurrent callbacks with snapshots. Cancellation can suppress later callbacks.

## Bounded all-required pair

**Java 25 preview only.** Invoke from finite ingress. Share this component across callers of the
same constrained dependency. Each call occupies one slot, honors its remaining provider budget,
cooperates with interruption and closes all handles before returning a materialized value.
No child reacquires these permits. Reject immediately if a whole pair cannot be admitted.

```java
import java.time.Duration;
import java.util.List;
import java.util.concurrent.*;

final class RequiredPair {
    private final Semaphore slots;

    RequiredPair(int capacity) {
        if (capacity < 2) throw new IllegalArgumentException("pair needs two slots");
        slots = new Semaphore(capacity);
    }

    interface Call<T> {
        T fetch(long remainingNanos) throws Exception;
    }

    private static long left(long end) throws TimeoutException {
        long nanos = end - System.nanoTime();
        if (nanos <= 0) throw new TimeoutException("expired before dispatch");
        return nanos;
    }

    <T> List<T> fetch(Call<T> first, Call<T> second, long end)
            throws InterruptedException, TimeoutException {
        if (!slots.tryAcquire(2, 0, TimeUnit.NANOSECONDS)) {
            throw new RejectedExecutionException("pair capacity exhausted");
        }
        try {
            List<T> values;
            Duration budget = Duration.ofNanos(left(end));
            try (var scope = StructuredTaskScope.open(
                    StructuredTaskScope.Joiner.<T>allSuccessfulOrThrow(),
                    config -> config.withTimeout(budget))) {
                scope.fork(() -> first.fetch(left(end)));
                scope.fork(() -> second.fetch(left(end)));
                values = scope.join().map(task -> task.get()).toList();
            }
            if (Thread.interrupted()) throw new InterruptedException();
            return values;
        } finally {
            slots.release(2);
        }
    }
}
```

The owner releases the reservation after scope close, even on failed fork or skipped children.
A pre-dispatch timeout inside a child surfaces through FailedException. Distinguish its cause
from the scope's own TimeoutException. Close waits for physical thread exit. A deadline requests
cancellation and cannot guarantee a return bound against an uncooperative child.

## Scale without losing ownership

For larger inputs use a finite window. Reserve a whole batch within capacity before opening it,
pass the same deadline through all batches, and decide if a later failure invalidates previous
results. Never reserve one permit per fork while retaining them until close. The parent could
block before reaching join. Never fork an entire stream and park every child at a semaphore.

Do not race live response handles without an explicit transfer protocol. A result can arrive
after cancellation and never reach a joiner callback. Close inside the child whenever possible.
If a handle must escape, track acquired, adopted and discarded handles through owner failure,
timeout and cleanup. A detached callback may outlive the child.

Verify success order, admission refusal, timeout before dispatch, a nested child failure while
a sibling owns a resource, owner interruption and cancellation before fork. Observe the exact
cause, sibling termination, resource release and successful readmission. Measure close separately
from join. See [JDK 25 scope lifecycle](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.html).
