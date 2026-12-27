# Implement finite admission

Use when creating or auditing a limit. First decide whether a permit covers queued plus running
tasks, or just active resource use. Place the acquisition at that boundary. Keep a finite ingress
bound even when there is also a provider gate.

## Synchronous dependency gate

Java 17+. Create one gate per protected resource at component scope. Only already-admitted,
bounded callers may use the waiting form. On an event loop reject immediately and dispatch
through a bounded bridge instead of invoking a blocking client. The body must apply its remaining
budget to the provider and finish using the resource before returning or throwing.

```java
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

final class DependencyGate {
    private final Semaphore permits;

    DependencyGate(int limit) {
        if (limit <= 0) throw new IllegalArgumentException("nonpositive limit");
        permits = new Semaphore(limit, true);
    }

    @FunctionalInterface
    interface Call<T> {
        T run(long remainingNanos) throws Exception;
    }

    <T> T call(long end, Call<T> body) throws Exception {
        long remaining = end - System.nanoTime();
        if (remaining <= 0 || !permits.tryAcquire(remaining, TimeUnit.NANOSECONDS)) {
            throw new TimeoutException("admission expired");
        }
        try {
            remaining = end - System.nanoTime();
            if (remaining <= 0) throw new TimeoutException("call expired");
            return body.run(remaining);
        } finally {
            permits.release();
        }
    }
}
```

Use a local absolute nanoTime deadline. Validate durations before conversion. Reject weights
outside 1 through total capacity. Avoid acquiring a large request one permit at a time while
other large requests can retain partial allocations.

## Choose the release point

| Boundary                    | Acquire                                                                    | Return capacity                                                               |
| --------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Finite fan-out              | Reserve a whole bounded window before launch, or maintain a sliding window | After each protected lifetime or after a completely drained batch             |
| Queued plus running         | Before submission with atomic entry/withdrawal ownership                   | Upon confirmed nonentry or after actual execution exits                       |
| Synchronous provider        | Inside the admitted task, before borrowing or dispatch                     | After the provider and cleanup finish, including failure                      |
| Async or streaming provider | Before starting, including synchronous startup failure handling            | On an independent resource-completion signal, after body consumption or close |

For async work keep a private completion path that cannot be cancelled, timed out or completed
by callers. Register bounded cleanup where dispatch rejection cannot drop it. If registration
fails after launch, retain the handle and supervise abort and release. Never attach permit release
to a public timeout stage. A stream delivered in a response can still hold the connection.
Do not return a Future or live resource through the synchronous helper.

If the bound covers remote execution, verify what a client timeout or disconnect proves.
When server work can continue, transfer the lease and operation handle to a bounded supervisor.
Reclaim only on confirmed completion or abort. If neither is observable, reject further work
at capacity and require enforcement at the resource before promising a hard limit.

## Check ownership with hostile schedules

- Interrupt acquisition before success. Verify no release. Interrupt after success and check one
  release only after the body exits. A status flag alone cannot establish ownership.
- Race cancellation against entry and rejection. Force the completion executor to shut down
  during cleanup. Confirm no lost lease, no over-release and bounded retained wrappers.
- Run two independent callers through the same resource. Hold one call open after its observer
  times out. The other must remain limited until actual release. Check recovery after both fail.
- Measure unfairness under mixed weights. Fair semaphore acquisition can still cause head-of-line
  blocking. Report peak active users and oldest waiter, plus observed release count at quiescence.
