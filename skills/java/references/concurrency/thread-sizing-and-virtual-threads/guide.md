# Size execution independently from admission

Use for virtual threads, CPU parallelism, queue sizing or a change in worker count. Collect effective
CPU quota, throttling, per-phase CPU and wait time, arrival shape, task footprint and provider
capacity. Preserve an adequate bound when evidence cannot justify a new one.

## Decide per phase

| Observed work                                 | Choose                                                                     | Validate                                                                    |
| --------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Many independent, supported blocking waits    | Virtual thread per admitted task on 21+                                    | Actual blocker, carrier availability, retained heap and downstream headroom |
| CPU, compression, parsing or large reductions | Bounded platform workers, batching or dedicated ForkJoinPool               | Quota, competing JVM work, granularity, allocation and tail latency         |
| Native, file-heavy or thread-affine work      | Measure the actual provider. Isolate on bounded platform workers if needed | Native affinity, queue rejection, abort and release                         |
| Serialized state or external order            | Retain a bounded serial owner                                              | Multiple threads cannot recreate ordering by mutual exclusion alone         |

Start CPU experiments near effective CPU capacity and sweep down and up. Do not derive an optimal
size from availableProcessors or a wait/service ratio. Compare equal offered load, useful
completions, rejection, queue age, throttling, GC, peak live state and dependency health.
Stop at the smallest setting meeting the objective with recovery headroom. Never increase
carrier parallelism to fix a saturated dependency.

## Final-API batch without preview

Java 21+. Collect every outcome after a finite batch. Wait for all attempts until the deadline,
even if one fails early. Share one instance per dependency. Input must be
a stable, already bounded list of independent calls. Each call closes its own resources and
honors interruption and the supplied provider budget. Use only when lexical close can wait
for actual exit. The method cannot promise a hard return deadline.

```java
import java.util.*;
import java.util.concurrent.*;

final class VirtualBatch {
    private final int limit;
    private final Semaphore slots;

    VirtualBatch(int limit) {
        if (limit <= 0) throw new IllegalArgumentException("nonpositive limit");
        this.limit = limit;
        slots = new Semaphore(limit);
    }

    interface Call<T> {
        T fetch(long remainingNanos) throws Exception;
    }

    sealed interface Outcome<T> permits Value, Failure, Cancelled {}
    record Value<T>(T value) implements Outcome<T> {}
    record Failure<T>(Throwable cause) implements Outcome<T> {}
    record Cancelled<T>() implements Outcome<T> {}

    <T> List<Outcome<T>> collect(List<Call<T>> input, long end)
            throws InterruptedException, TimeoutException {
        int size = input.size();
        if (size == 0) return List.of();
        if (size > limit || !slots.tryAcquire(size, 0, TimeUnit.NANOSECONDS)) {
            throw new RejectedExecutionException("batch capacity exhausted");
        }
        try {
            List<Callable<T>> work = new ArrayList<>(size);
            for (Call<T> call : input) {
                Objects.requireNonNull(call);
                work.add(() -> {
                    long left = end - System.nanoTime();
                    if (left <= 0) throw new TimeoutException("expired before dispatch");
                    return call.fetch(left);
                });
            }
            List<Outcome<T>> results = new ArrayList<>(size);
            try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
                long left = end - System.nanoTime();
                if (left <= 0) throw new TimeoutException("batch expired");
                for (Future<T> result : executor.invokeAll(work, left, TimeUnit.NANOSECONDS)) {
                    switch (result.state()) {
                        case SUCCESS -> results.add(new Value<>(result.resultNow()));
                        case FAILED -> results.add(new Failure<>(result.exceptionNow()));
                        case CANCELLED -> results.add(new Cancelled<>());
                        case RUNNING -> throw new IllegalStateException("incomplete batch");
                    }
                }
            }
            if (Thread.interrupted()) throw new InterruptedException();
            return List.copyOf(results);
        } finally {
            slots.release(size);
        }
    }
}
```

Require the caller to classify **every** outcome, escalate fatal errors and define whether partial
results are legal. Cancellation can mask a late body failure. Supervise cleanup failures at source
when they must survive result cancellation. Do not use this contract for live resource handles,
unbounded inputs or effects requiring transactional rollback. Apply the original end time across
windows. A larger request needs explicit batching semantics or rejection before materialization.

## Verify

Exercise failure beside success, expiry, simultaneous full batches, pre-start cancellation and
owner interruption. Hold cleanup and confirm admission stays closed until release. Check daemon
lifetime with the real entrypoint. A test runner can keep the JVM alive after main would exit.
Report active and waiting counts, per-task memory and the first binding resource.

See [virtual thread guidance](https://docs.oracle.com/en/java/javase/25/core/virtual-threads.html)
and [timed invokeAll](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ExecutorService.html).
