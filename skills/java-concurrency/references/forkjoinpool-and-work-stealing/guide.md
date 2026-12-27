# Keep CPU decomposition bounded

Use for recursive CPU tasks, parallel reductions and work stealing. Identify the actual pool,
entry thread, split threshold, maximum live tasks and merge cost. Compare with a sequential
implementation under equal semantics. Reject parallelism if splitting, allocation, memory
bandwidth or the serial merge dominates the gain.

## Constrain the graph

- For regular independent units prefer bounded platform workers. Choose ForkJoin for measured
  decomposition with a finite task tree and sufficient leaf work. Bound external submissions
  independently. Limit recursion by input size, minimum chunk and maximum useful splits.
- Enter through the selected pool. A root invoked directly can begin on the caller and fork into
  another pool. Parallel streams expose no portable executor selection. Avoid hidden shared
  capacity for latency-sensitive work. Inspect common-pool users including default async stages.
- Require an acyclic dependency graph and task-local accumulators. No sibling may need a lock
  held across a join. Keep blocking calls outside CPU work. For unavoidable ManagedBlocker use
  an idempotent, cheap isReleasable test, a real completion condition and interruption handling.
  Compensation has limits and can reject. It cannot fix dependency cycles.
- Define the completion owner for **both** branches when one throws. A cancelled task may
  still be executing. Default ForkJoinTask.cancel does not interrupt the worker. Inspect the
  actual adapter and submission overload. Never shut down the common pool.

## Observe both branches

Java 17+. Inside an already admitted dedicated pool task, run two short bounded CPU leaves.
Leaves must poll the supplied stop condition at a justified cadence and throw on cancellation.
Pass the external owner's visible stop token and absolute nanoTime deadline. No third party may
cancel the internal handle or force pool shutdown during this pair.

```java
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;

final class Split {
    interface Leaf {
        long compute(BooleanSupplier stop);
    }

    static long sum(ForkJoinPool owner, Leaf a, Leaf b, BooleanSupplier cancelled, long end) {
        if (owner == null || ForkJoinTask.getPool() != owner) {
            throw new IllegalStateException("wrong pool");
        }
        AtomicBoolean failed = new AtomicBoolean();
        BooleanSupplier stop = () -> failed.get() || cancelled.getAsBoolean()
                || end - System.nanoTime() <= 0;
        if (stop.getAsBoolean()) throw new CancellationException();
        ForkJoinTask<Long> left = ForkJoinTask.adapt(() -> {
            try {
                return a.compute(stop);
            } catch (RuntimeException | Error failure) {
                failed.set(true);
                throw failure;
            }
        });
        left.fork();
        long right;
        try {
            right = b.compute(stop);
        } catch (RuntimeException | Error failure) {
            failed.set(true);
            try {
                left.join();
            } catch (RuntimeException | Error other) {
                if (other != failure) failure.addSuppressed(other);
            }
            throw failure;
        }
        long first = left.join();
        if (stop.getAsBoolean()) throw new CancellationException();
        return Math.addExact(first, right);
    }
}
```

This chooses the right failure as primary when both throw. Preserve suppressed causes in the
owner's failure policy. A join is an internal dependency wait with bounded cooperative leaves,
never a timed interruptible caller boundary. If tasks cannot cooperate, reject this design.
A waiting external owner must enforce its own result deadline and supervise survivors.

## Verify

Fail each leaf and both leaves. Force one to pause until the other signals cancellation.
Assert both exit before release, the original causes remain observable and the pool drains.
Sweep split sizes with skewed inputs and compare CPU, allocation, steals, throughput and tail.
Treat pool counts as estimates. Helping waits may execute work on the caller and extend a deadline.

Check [ForkJoinTask](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ForkJoinTask.html).
