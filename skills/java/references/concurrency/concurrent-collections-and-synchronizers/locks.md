# Lock acquisition and progress

Use for multiple guards, condition waits, lock conversion or a lock held across a call.
Draw every acquisition edge, including class initialization, callbacks, pooled resources,
completion threads and workers needed to release a held resource.

## Choose the capability

| Need                                                    | Choice                 | Non-negotiable constraint                                                             |
| ------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------- |
| Short, local, single invariant                          | Private monitor        | Entry cannot be timed or interrupted                                                  |
| Timed or interruptible entry, separate conditions       | ReentrantLock          | Release only holds actually acquired, in finally                                      |
| Measured long concurrent read sections                  | ReentrantReadWriteLock | Never upgrade while retaining only a read hold. Release and recheck                   |
| Measured read-mostly snapshot of safely readable fields | StampedLock            | Non-reentrant. Validate before using speculative values. Fall back under a read stamp |

Prefer a single guard. Otherwise enforce the same stable total order on **every** path. Resolve
identity collisions or reject them. Never invoke unknown code or perform I/O under these holds.
If the caller already holds a conflicting guard, ordering inside the callee cannot repair the cycle.

## Acquire two guards with one deadline

Java 17+. These application-owned slots have distinct immutable IDs. Callers hold neither lock.
The deadline is an absolute local `System.nanoTime()` value within the supported half-range.
A false result commits nothing. The deadline governs admission, with a short, nonblocking commit.

```java
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;

final class Slot {
    private final long id;
    private final ReentrantLock guard = new ReentrantLock();
    private int value;

    Slot(long id, int value) {
        this.id = id;
        this.value = value;
    }

    private boolean acquire(long end) throws InterruptedException {
        long left = end - System.nanoTime();
        return left > 0 && guard.tryLock(left, TimeUnit.NANOSECONDS);
    }

    static boolean swap(Slot a, Slot b, long end) throws InterruptedException {
        if (a == b) return true;
        if (a.id == b.id) throw new IllegalArgumentException("duplicate lock rank");
        Slot first = a.id < b.id ? a : b;
        Slot second = first == a ? b : a;
        if (!first.acquire(end)) return false;
        try {
            if (!second.acquire(end)) return false;
            try {
                if (end - System.nanoTime() <= 0) return false;
                int old = a.value;
                a.value = b.value;
                b.value = old;
                return true;
            } finally {
                second.guard.unlock();
            }
        } finally {
            first.guard.unlock();
        }
    }
}
```

Readers of both values must take both guards in that order. Single-slot readers still need their
guard. Never extend this protocol to callbacks, network transfers or reversible multi-step effects.

## Validate the difficult paths

- Force reverse requests, identical slots, a rank collision and interruption while waiting for the
  second guard. Verify no partial update and reacquisition by another thread after every exit.
- For a timed condition, acquire within budget and recompute remaining time before each await.
  Reacquisition can exceed expiry. Bound the holder's work and test shutdown with waiting consumers.
- With optimistic stamps, copy only safe scalar fields to locals. Reject zero/failed validation and
  retry under a real read stamp. Never dereference inconsistent mutable structures speculatively.
  On failed conversion preserve the original stamp until released. Recheck the predicate after
  unlocking and acquiring write access. Release the mode actually held.
- Report the global order, progress bound and residual starvation risks. A fair lock alone cannot
  guarantee scheduling fairness or latency.

Check the [StampedLock contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/locks/StampedLock.html).
