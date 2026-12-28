# Force adverse schedules without hanging the suite

Use when writing, reviewing or repairing concurrent tests. Identify both the control that
proves a state was reached and the independent action that releases it on **every** test exit.

## Pick a schedule

| Target                  | Arrange                                                                | Assert                                                                  |
| ----------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Submitted but unstarted | Occupy the only worker, queue another task, cancel and drain           | Body never entered, pre-acquired resources reclaimed, observable result |
| Running cancellation    | Hold the operation after acquisition, cancel, delay cleanup            | Caller can finish first, capacity remains held until physical release   |
| Sibling failure         | Block a sibling after acquisition, throw a unique sentinel in its peer | Exact cause, sibling interrupted, exit and release after close          |
| Lost signal             | Pause between predicate check and registration in the faulty design    | Corrected design always rechecks under the guard, including shutdown    |
| Context bleed           | Register under A, complete under B, run under C                        | Task sees A, subsequent use sees C or declared absence                  |
| Shared timeout          | Expire one observer while another waits                                | Other observer receives the original result, exactly one provider call  |
| Failure during teardown | Fail a worker and make cleanup report a second failure                 | Both are visible, no masking by a throwing finally                      |

Use one deadline per group of waits. Ensure the barrier has enough runnable participants.
In JUnit, assertTimeout checks elapsed time after return. Separate-thread preemption can change
transaction and ThreadLocal behavior and leave work active. Same-thread timeouts require cooperation.
Use an independent process deadline when a broken implementation could stall teardown.

## Saturate a real gate with an independent observer

For this Java 17+ probe, also read and compile the gate `references/concurrency/concurrency-limiting-and-bulkheads/limit-selection.md`
and the owned pool `references/concurrency/executors-and-task-lifecycle/shutdown-and-rejection.md`.
Exercise the real application boundary in project tests. Two workers
allow a second attempt to run while the first holds the sole permit. A bounded wait outside
the attempt catches a broken implementation that waits indefinitely. The fixture releases the
holder even if rejection fails. A test-process watchdog remains required for injected hangs.

```java
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

final class AdmissionProbe implements AutoCloseable {
    private final CpuWorkers workers = new CpuWorkers(2, 2);
    private final DependencyGate gate = new DependencyGate(1);
    private final CountDownLatch acquired = new CountDownLatch(1);
    private final CountDownLatch release = new CountDownLatch(1);
    private final AtomicInteger entries = new AtomicInteger();
    private Future<Integer> holder;

    private static long end(long millis) {
        return System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(millis);
    }

    private void exercise() throws Exception {
        holder = workers.submit(() -> gate.call(end(8000), remaining -> {
            entries.incrementAndGet();
            acquired.countDown();
            if (!release.await(remaining, TimeUnit.NANOSECONDS)) {
                throw new AssertionError("fixture release missing");
            }
            return 1;
        }));
        try {
            if (!acquired.await(2, TimeUnit.SECONDS)) throw new AssertionError("no holder");
            Future<Boolean> refused = workers.submit(() -> {
                try {
                    gate.call(end(100), remaining -> entries.incrementAndGet());
                    return false;
                } catch (TimeoutException expected) {
                    return "admission expired".equals(expected.getMessage());
                }
            });
            if (!refused.get(2, TimeUnit.SECONDS) || entries.get() != 1) {
                throw new AssertionError("admission exceeded");
            }
        } finally {
            release.countDown();
        }
        if (holder.get(2, TimeUnit.SECONDS) != 1) throw new AssertionError("holder");
        holder = null;
        int next = gate.call(end(2000), remaining -> entries.incrementAndGet());
        if (next != 2) throw new AssertionError("failed recovery");
    }

    public void close() {
        release.countDown();
        CpuWorkers.Drain drain = workers.stop(end(1000), end(2000));
        if (!drain.terminated() || drain.interrupted() || drain.withdrawn() != 0) {
            throw new AssertionError(drain);
        }
        if (holder != null) {
            try {
                holder.get(0, TimeUnit.NANOSECONDS);
            } catch (InterruptedException signal) {
                Thread.currentThread().interrupt();
                throw new AssertionError(signal);
            } catch (ExecutionException | TimeoutException failure) {
                throw new AssertionError(failure);
            }
        }
    }

    public static void main(String[] args) throws Exception {
        try (var fixture = new AdmissionProbe()) {
            fixture.exercise();
        }
    }
}
```

Keep fixture thresholds local. The expected timeout must originate inside admission.
An outer observation timeout fails the test. For immediate rejection, assert the application's
exact overload classification instead. This probe covers one refusal and recovery.
Also test multiple waiters, cancellation during acquisition,
provider failure and shutdown. Preserve all worker outcomes on a failing run.
