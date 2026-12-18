# Composition recipes

These are policy templates, not copy-paste defaults. Supply operation-specific executors, deadlines
and result types.

Java blocks are partial snippets for an enclosing application class, with
`java.util.concurrent` imports and named application/client types supplied by the project.
Core recipes need Java 17 without preview. Do not infer a particular client library from
placeholder names such as `Cancellable` or `Response`.

## Preserve branch outcomes

Represent partial failure explicitly instead of losing causality in `Optional.empty()`:

```java
sealed interface Outcome<T> {
    record Success<T>(T value) implements Outcome<T> {}
    record Failure<T>(Throwable cause) implements Outcome<T> {}
}

static <T> CompletableFuture<Outcome<T>> outcome(CompletableFuture<T> input) {
    return input.handle((value, failure) -> failure == null
            ? new Outcome.Success<>(value)
            : new Outcome.Failure<>(failure));
}
```

After `allOf(outcomes...)` completes normally, join each outcome. This retains per-branch failures
and permits a deliberate quorum/partial-response policy.

## Bound graph size and resource use

Submitting every element to a fixed pool bounds running workers, not queued tasks or future objects.
Process a bounded window and launch another item only after one completes. A semaphore can protect a
remote dependency, but acquire it before submitting/starting work when the objective also is bounded
admission.

The helper below is **synchronous**: `action.call()` must not return until the protected
operation is finished. Passing an async-starting action returning `CompletionStage` releases
the permit too early. For an async provider, attach release to its actual completion/cleanup
signal and release on synchronous startup failure too; caller cancellation alone is insufficient.

```java
static <T> T withPermit(Semaphore permits, Callable<T> action) throws Exception {
    permits.acquire();
    try {
        return action.call();
    } finally {
        permits.release();
    }
}
```

Define a timed acquisition or upstream rejection policy; waiting forever merely relocates the queue.
Fair semaphores reduce barging but can reduce throughput. One global semaphore can also create
head-of-line blocking; isolate by dependency or tenant where failure domains differ.

## Publish only the intended completion authority

A `CompletionStage<T>` return type is not a protected view when the returned object is the
owner's base `CompletableFuture<T>`: `toCompletableFuture()` returns that same object. If clients
should observe and compose without completing the owner's result, publish a minimal stage:

```java
static <T> CompletionStage<T> observationOf(CompletableFuture<T> owned) {
    return owned.minimalCompletionStage();
}
```

For base futures, a client can call `toCompletableFuture()` on the minimal stage to obtain a
separate mutable future for waiting, a local timeout or cancellation. Mutating that future does
not complete or cancel `owned`. Do not cast the minimal stage to invoke restricted
`CompletableFuture` methods.

This restricts completion authority, not callback execution or the result value's mutability and
resource ownership. The relay caveats below still apply. If clients must cancel their operation,
retain the documented cancellable handle or expose an explicit cancellation operation; silently
replacing it with a minimal stage changes that contract. Inspect provider overrides before wrapping.

Source: [Java 17 CompletableFuture publication APIs](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/CompletableFuture.html),
especially `toCompletableFuture()` and `minimalCompletionStage()`; no preview API is needed.

## Apply timeout at all relevant layers

For an operation whose owner must keep control of cancellation, relay outcomes into a fresh base
future. `copy()` is sufficient for known base futures, but subclasses may preserve provider
cancellation through `newIncompleteFuture()`; Java 25's default `HttpClient` does so.

Use this helper for shareable values or values whose resource lifetime is independently managed
by the operation owner. It does not implement exclusive resource delivery: the ignored return
value from `view.complete` does not tell that owner whether the view accepted the result. A
stream/response requiring ownership transfer needs a separate claim and cleanup protocol.

```java
static <T> CompletableFuture<T> callerView(CompletionStage<T> operation) {
    var view = new CompletableFuture<T>();
    operation.whenComplete((value, failure) -> {
        if (failure == null) view.complete(value);
        else view.completeExceptionally(failure);
    });
    return view;
}
```

```java
CompletableFuture<Price> visible = callerView(operation)
        .orTimeout(remaining.toMillis(), TimeUnit.MILLISECONDS)
        .exceptionallyCompose(failure -> recoverOrPropagate(failure));
```

This times out a caller-owned view, preserving the internal `operation`. It does not bound
`visible` if recovery returns an unfinished stage: carry the same absolute deadline into recovery
and apply the remaining budget to the final caller-visible result. Do not reset a full timeout
after each fallback, and do not run blocking recovery inline on a timeout-completing thread.
Neither timeout stops the supplier. Configure the HTTP/JDBC/client request deadline and design
late side effects explicitly. Cancelling this base view does not cancel `operation`; any such
bridge must follow the operation owner's cancellation policy. The operation owner still observes
late failures and owns cleanup of late resource-bearing results; relaying a value neither copies
the resource nor creates another ownership claim.

Cancellation isolation is not execution isolation. `view.complete` can run the caller's attached
non-`Async` continuations inline on the provider's completing thread. Use an intentional executor
edge where isolation is required, accounting for executors that execute inline or reject. Merely
changing the relay to `whenCompleteAsync` and discarding its returned stage can leave `view`
unfinished on executor rejection; preserve an observed failure path too.

A view timeout/cancellation also does not unregister this relay's observation. With OpenJDK 25's
`CompletableFuture`, the pending operation retains the observer and its captured view until the
observation can run. Bound caller-view admission and the owner's operation lifetime; many callers
timing out against one stuck operation can still retain many graph nodes. This is an
[implementation observation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/java/util/concurrent/CompletableFuture.java),
not a portable use of dependent-count metrics as synchronization. Do not close a shared response
merely because one caller view lost its completion race: another consumer may still own it.

Provider boundary: [Java 25 HttpClient cancellation](<https://docs.oracle.com/en/java/javase/25/docs/api/java.net.http/java/net/http/HttpClient.html#sendAsync(java.net.http.HttpRequest,java.net.http.HttpResponse.BodyHandler)>)
and [its derived future implementation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.net.http/share/classes/jdk/internal/net/http/common/MinimalFuture.java).

## Adapt a callback with a race-safe contract

This partial adapter requires a nonblocking `client.start` returning its handle before the
public future is exposed. Each successful callback must transfer a **distinct ownership claim**
on its response; `closeLateResponse` consumes that claim, reports close failures and does not
throw. If the client can deliver the same resource object twice without transferring a second
claim, deduplicate callback identity before this adapter: closing it on a failed `complete`
would otherwise invalidate the winner already delivered to the caller.

Decide who can request an abort. Here a trusted caller may observe the result or cancel it,
but may not force a value or exception. A provider reporting its own cancellation counts as a
failed call for this API. Passing a bare `CancellationException` to `completeExceptionally`
would also set `isCancelled()` and send a spurious cancel back to the provider. Wrap that
specific failure on both provider paths.

```java
static Throwable providerFailure(Throwable failure) {
    return failure instanceof CancellationException ? new CompletionException(failure) : failure;
}

CompletableFuture<Response> call(Request request) {
    var result = new CompletableFuture<Response>();
    final Cancellable call;
    try {
        call = client.start(request, new Callback() {
            @Override public void success(Response response) {
                if (!result.complete(response)) {
                    closeLateResponse(response); // nonthrowing, ownership-aware cleanup
                }
            }

            @Override public void failure(Throwable failure) {
                result.completeExceptionally(providerFailure(failure));
            }
        });
    } catch (RuntimeException startupFailure) {
        result.completeExceptionally(providerFailure(startupFailure));
        return result;
    }
    result.whenComplete((value, failure) -> {
        if (result.isCancelled()) {
            try {
                call.cancel();
            } catch (RuntimeException cancelFailure) {
                reportCancelFailure(cancelFailure); // bounded, nonthrowing owner-visible hook
            }
        }
    });
    return result;
}
```

Completion may race with timeout, cancellation and duplicate callbacks. `complete` returning `false`
is operationally meaningful: release any response resource whose ownership was not transferred.
Ensure synchronous exceptions thrown by `client.start` are also represented. The example catches
`RuntimeException`; adapt that boundary to the callback API's declared failures without masking
process-integrity `Error`s.

This policy changes the consumer's failure surface. If provider cancellation must itself
appear as cancellation, or clients cannot be trusted with a mutable future, expose a separate
cancel operation and an observation-only result. Arbitrate the cancel request against provider
completion before forwarding it. A terminal state alone cannot establish who requested it.
See the [Java 17 CompletableFuture cancellation and completion rules](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/CompletableFuture.html).

`call.cancel()` must be safe on a completing/cancelling thread; otherwise dispatch cancellation
through an owned executor with explicit rejection handling. This hook handles cancellation,
not `TimeoutException`: an `orTimeout` result is not `isCancelled()`. Wire deadline abort through
the owner separately. Publishing the result before handle registration requires a remembered
cancellation request and an atomic registration protocol; this sketch avoids that publication order.

## Flatten dependencies, combine independence

```java
CompletableFuture<Order> order = findUser(id)
        .thenComposeAsync(user -> createOrder(user), dependencyExecutor);

CompletableFuture<Page> page = userFuture.thenCombineAsync(
        cartFuture, Page::new, renderExecutor);
```

`thenCompose` encodes dependency. Constructing `cartFuture` inside a continuation on `userFuture`
serializes work; start independent operations before combining them. Do not start speculative calls
when their side effects or capacity costs are unacceptable.

## Normalize known wrappers conservatively

```java
static Throwable unwrapKnownWrappers(Throwable failure) {
    Throwable current = failure;
    int remaining = 32; // example traversal budget for this integration
    while (current instanceof CompletionException || current instanceof ExecutionException) {
        if (remaining-- == 0) return failure;
        Throwable cause = current.getCause();
        if (cause == null) break;
        current = cause;
    }
    return current;
}
```

Keep the original failure in each branch and pass it to `recoverOrPropagate`. Use this helper
inside that policy only when the wrappers represent transport. Classify a known cause there
and propagate the original on an unknown outcome. A `CompletionException` can itself carry
application meaning.

Two instances of a [CompletionException](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/CompletionException.html)
subclass can form a cycle through [initCause](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/lang/Throwable.html).
An unbounded walk can stall the completing thread. The budget limits calls to `getCause()`
and falls back to the original on cycles or excessive depth. It assumes each accessor itself
returns promptly. Test a direct failure, nested wrappers, a missing cause, a two-node cycle
and a chain beyond the budget. Assert identity of the fallback and bound the test externally.

## Test completion-order semantics

Use manually controlled futures to test already-complete and later-complete inputs, both orderings of
two failures, executor rejection, action failure inside `whenComplete`, empty `allOf`/`anyOf`, timeout
races and duplicate callback completion. Tests must assert both the returned outcome and whether
losing work/resources were actually stopped or released.

For the callback adapter, compare provider `failure(new CancellationException())` with caller
`cancel(true)` on a pending result. The former preserves the cause without calling the
provider back. The latter requests one abort even if cancellation is repeated. Exercise a
late success on both paths and count releases of the discarded ownership claims.

For result publication, exercise pending and already-completed owners. Complete or cancel a
client's converted future; the owner and other observers must retain the genuine outcome.
Check normal and exceptional propagation, without treating cancellation isolation as resource cleanup.

For `callerView`, cancel or time out one view while another remains pending, then complete the
operation and assert that the second view still receives its result. Check provider cancellation
separately, exercise an inline caller continuation on the completing thread, and verify that a
late resource remains under its explicit owner's cleanup policy. If an executor is introduced
into the relay, reject scheduling and assert that the public view terminates instead of hanging.
