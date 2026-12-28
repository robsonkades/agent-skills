# Compose observable stages

Use for CompletableFuture, callback bridges or CompletionStage graphs. Start at the result
returned to the caller. Trace every branch back to its provider. Record the thread that registers,
submits and executes each continuation, including rejection, fallback and completion paths.

## Make dependencies and failure explicit

| Intent                        | Choose                                                             | Guard against                                                                 |
| ----------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Dependent asynchronous action | thenCompose with explicit placement for heavy work                 | Nested futures or joining an unfinished sibling                               |
| Independent prerequisites     | thenCombine or allOf with separately retained branches             | Assuming fail-fast behavior or complete exception aggregation                 |
| Partial result                | Convert each branch to an explicit outcome with its original cause | Treating cancellation, failure and legitimate absence identically             |
| First success                 | Explicit success policy, all-failed case and loser cleanup         | anyOf can expose failure first. Either methods cannot guarantee first success |
| Observe                       | A bounded whenComplete observer whose returned stage has an owner  | Observer failure can alter a successful outcome                               |
| Recover                       | Classified recoverable failures within remaining budget            | Blanket exceptionally fallback that hides defects or cancellation             |

Handle empty inputs explicitly. allOf on zero inputs completes normally. anyOf on zero inputs
can remain pending forever. Observe every required branch even when another wins. Avoid
unbounded cause traversal for malformed exception chains. Preserve original causes when
unwrapping transport exceptions.

## Control placement and admission

- Non-async actions can execute inline on the registering or completing thread. Keep them
  bounded, nonblocking and safe for reentry. Never complete a public result under a state lock.
- Set an intentional executor at **each** async edge. A previous explicit executor does not carry
  forward automatically. Inspect the concrete defaultExecutor, common-pool capacity and JDK.
  An explicit Executor can run inline. Never block the common pool or an event loop on I/O.
- Capture request context at registration when later submission could run under the provider's
  identity. Restore the worker's previous context after success or failure.
- Reserve a bounded window before constructing the graph. Stop creating nodes on cancellation,
  saturation or deadline expiry. Observe immediate factory rejection and later dependent-stage
  rejection. Retain supervision until deferred scheduling has finished.

## Isolate one caller's timeout

Java 17+. Use for bounded observers of a shared **materialized** value in a plain CompletableFuture
owned elsewhere. The owner must separately observe failure, enforce the provider deadline and
handle termination. No caller owns cancellation of the shared supplier.

```java
import java.util.concurrent.*;

final class CallerView {
    static <T> CompletionStage<T> observe(CompletableFuture<T> owner, long end) {
        if (owner.getClass() != CompletableFuture.class) {
            throw new IllegalArgumentException("verify provider cancellation first");
        }
        if (end - System.nanoTime() <= 0) return CompletableFuture.failedStage(new TimeoutException());
        CompletableFuture<T> view = owner.copy();
        long remaining = Math.max(0L, end - System.nanoTime());
        return view.orTimeout(remaining, TimeUnit.NANOSECONDS).minimalCompletionStage();
    }
}
```

Copying can wrap a failure or cancellation in CompletionException. Inspect the cause. Keep callbacks
attached to the view safe on the completing thread. Timed-out relays may remain attached until
owner completion. Bound observers and owner lifetime. Never use this bridge to discard a live
stream or when the caller must abort the operation.

`orTimeout` mutates its receiver. Base CompletableFuture cancellation does not interrupt a supplier.
For owned work, retain the actual task or request handle and propagate abort, including cancellation
before handle publication. Some provider futures also forward cancellation from derived stages.
Check the actual provider. Release capacity at physical completion and close losing responses.

## Verify

Complete inputs before and after registration, reverse completion order, fail both branches,
reject after shutdown and time out one observer while another succeeds. Check no shared mutation,
unhandled failure, early lease release or continuing unowned work. For a callback bridge also
force duplicate completion and a late resource after abort.

See [CompletableFuture](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/CompletableFuture.html)
and [HTTP exchange cancellation](https://docs.oracle.com/en/java/javase/25/docs/api/java.net.http/java/net/http/HttpClient.html).
