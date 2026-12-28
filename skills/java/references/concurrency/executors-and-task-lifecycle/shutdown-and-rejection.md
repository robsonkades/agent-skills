# Reject visibly and drain owned executors

Use for queue design, rejection, shutdown and ownership transfer. Establish the exact queue
element, the corresponding caller result, when work starts and who controls ingress.

## Choose the handoff

- Prefer AbortPolicy with explicit business-level overload or closed-service handling. Never
  retry a rejected submission into the same saturated executor without new capacity and budget.
- Ban silent discard for result-bearing work. DiscardOldest can evict a previous caller's result.
  On a saturated SynchronousQueue there may be nothing to evict.
- Existing CallerRunsPolicy can exceed the worker limit, bypass hooks, reenter locks or block an
  event loop. It discards after shutdown. Pool termination cannot establish that an external
  caller-run body has exited. Track it at ingress or remove this policy.
- If an admission lease predates submission, coordinate NOT_STARTED → RUNNING versus
  NOT_STARTED → WITHDRAWN atomically. Only the winner releases. Running work releases at physical
  exit. Include rejection, queue removal, cancellation and shutdown. FutureTask.done alone can
  release early. Returning a permit does not remove a cancelled wrapper from queue storage.

## Drain a dedicated bounded platform pool

Java 17+. The private pool accepts only its own ordinary submit wrappers, with no decorators,
hooks or caller-runs. Each submitter retains and observes its returned Future. Tasks enforce
their own deadline and close resources inside the body. Supply measured positive worker and queue
sizes. Call stop once from the lifecycle owner after ingress stops. Use two ordered absolute
nanoTime deadlines within one local budget. Both may already have expired.

```java
import java.util.concurrent.*;

final class CpuWorkers {
    private final ThreadPoolExecutor pool;

    CpuWorkers(int workers, int capacity) {
        pool = new ThreadPoolExecutor(workers, workers, 0L, TimeUnit.MILLISECONDS,
                new ArrayBlockingQueue<>(capacity), new ThreadPoolExecutor.AbortPolicy());
    }

    <T> Future<T> submit(Callable<T> work) {
        return pool.submit(work);
    }

    record Drain(boolean terminated, boolean interrupted, int withdrawn) {}

    private boolean await(long end) throws InterruptedException {
        return pool.awaitTermination(Math.max(0L, end - System.nanoTime()),
                TimeUnit.NANOSECONDS);
    }

    Drain stop(long gracefulEnd, long finalEnd) {
        boolean interrupted = false;
        int withdrawn = 0;
        pool.shutdown();
        try {
            try {
                if (await(gracefulEnd)) return new Drain(true, false, 0);
            } catch (InterruptedException signal) {
                interrupted = true;
            }
            for (Runnable queued : pool.shutdownNow()) {
                ((Future<?>) queued).cancel(false);
                withdrawn++;
            }
            if (!interrupted) {
                try {
                    await(finalEnd);
                } catch (InterruptedException signal) {
                    interrupted = true;
                }
            }
            return new Drain(pool.isTerminated(), interrupted, withdrawn);
        } finally {
            if (interrupted) Thread.currentThread().interrupt();
        }
    }
}
```

**Require the caller to inspect Drain.** If interrupted, exit ordinary processing. If termination
is false, retain the service supervisor and resources, report surviving work and escalate within
the outer service grace. Never claim successful shutdown. Budget even queue processing, cleanup
and reporting. Timed waits cannot force body exit. Never generalize the Future cast to arbitrary
executors, execute submissions, completion-service wrappers or durable jobs.

Use try-with-resources on Java 19+ ONLY IF lexical ownership and waiting for every user fit the
contract. Default close waits for termination even after interruption and can discard the drained
list. It cannot enforce a bounded service shutdown. Never close the pool from a required worker.

## Verify

Block a worker after entry, queue a second task, reject a third. Force drain and check the queued
Future becomes cancelled without running. Hold the worker through forced grace and verify a
nonterminal report. Release independently, then verify exit and result observation. Interrupt the
shutdown caller and check restored status. Repeat with an empty pool and normal completion.

Check [ExecutorService termination](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ExecutorService.html).
