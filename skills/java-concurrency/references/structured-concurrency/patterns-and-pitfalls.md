# Patterns and pitfalls

Examples target **JDK 25** unless marked. Later `Joiner` signatures and timeout behavior are in
`api-by-jdk-version.md`. Application examples are partial; supply domain functions/types,
metrics and imports. The partial-result example also uses `ConcurrentHashMap`; the cancellation
test uses JUnit 5; the custom joiner uses `java.util`.

## Completion policies and their uses

| Need                                                    | Joiner                                                        | `join()` returns                |
| ------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------- |
| Every subtask must succeed; abandon the rest on failure | `open()` (default)                                            | `null`; read `Subtask`s         |
| Same, but the results are homogeneous                   | `allSuccessfulOrThrow()`                                      | `Stream<Subtask<T>>`            |
| First success wins; cancel the losers                   | `anySuccessfulResultOrThrow()` (26: `anySuccessfulOrThrow()`) | the winning result              |
| Collect everything, successes and failures alike        | `awaitAll()`                                                  | `null`; inspect each            |
| Stop when a condition is met                            | `allUntil(Predicate<Subtask<? extends T>>)`                   | all subtasks (a `Stream` in 25) |

On [JDK 25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.Joiner.html),
`allSuccessfulOrThrow()` lets the owner collect values with
`scope.join().map(Subtask::get).toList()`. On JDK 26 and 27, `scope.join()` already
returns a `List<T>` for this policy. Check [the version matrix](api-by-jdk-version.md)
before changing the joiner or its failure handling.

Choosing `awaitAll()` means _you_ decide what each failed or missing result means. Independent
optional widgets may remain useful after a partial failure; an operation requiring every result
must detect failure before acting. Select from that contract, not from the feature's label.

## Fan-out where partial failure is acceptable

This example permits partial results on widget failure or scope timeout, but owner interruption
aborts the response with `InterruptedException` after child cleanup.

```java
record Panel(String id, Optional<Data> data) {}

List<Panel> render(List<Widget> widgets) throws InterruptedException {
    Map<Subtask<? extends Panel>, Panel> completed = new ConcurrentHashMap<>();
    List<Subtask<Panel>> tasks;
    try (var scope = StructuredTaskScope.open(
            Joiner.<Panel>allUntil(t -> {
                if (t.state() == Subtask.State.SUCCESS) completed.put(t, t.get());
                return false; // observe completion; do not cancel on a widget result
            }),
            cf -> cf.withName("dashboard").withTimeout(Duration.ofMillis(800)))) {

        tasks = widgets.stream()
                .map(w -> scope.fork(() -> new Panel(w.id(), Optional.of(load(w)))))
                .toList();

        try {
            scope.join();
        } catch (StructuredTaskScope.TimeoutException expected) {
            metrics.increment("dashboard.scope.timeout");
            // Owner get() is invalid here on JDK 25: join did not complete.
            // The joiner callback has retained successful results independently.
        }
    } // close waits for subtasks and any completion callbacks still in progress

    if (Thread.interrupted()) {
        throw new InterruptedException("caller interrupted");
    }

    List<Panel> panels = new ArrayList<>(tasks.size());
    for (int i = 0; i < tasks.size(); i++) {
        panels.add(completed.getOrDefault(tasks.get(i),
                new Panel(widgets.get(i).id(), Optional.empty())));
    }
    return List.copyOf(panels);
}
```

Note what the timeout does: it cancels the scope and makes `join` throw. It does **not**
return a partial-result object. On JDK 25, owner `get()` inside the scope after a timed-out join
throws even for a successful subtask. The callback above uses its documented permission to read
successful results, with a concurrent map because callbacks may overlap. After close, render
the recorded successes and fallbacks; a missing result does not prove a remote request stopped.
This is a snapshot of recorded completions, not a precise wall-clock cutoff at 800 ms.
Leaving the block still invokes `close()`, which waits for every subtask thread to terminate;
an uninterruptible loser can therefore make the method return after the nominal 800 ms bound.

The timeout catch intentionally leaves `InterruptedException` from join to propagate. On JDK 25,
an owner interrupted while close waits continues waiting and returns with interrupt status set.
The post-close check consumes that observed status and propagates interruption under this caller
contract. It does not atomically prevent cancellation after the check or during later response
publication; honor the framework's cancellation/publication protocol there. If interruption is
not the caller's cancellation signal, adapt the boundary to that contract rather than clearing it.

See the [JDK 25 subtask contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.Subtask.html)
and [joiner callback contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.Joiner.html),
plus [close interruption behavior](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.html#close()>).

## Racing redundant sources

```java
Price price(Sku sku) throws InterruptedException {
    try (var scope = StructuredTaskScope.open(Joiner.<Price>anySuccessfulResultOrThrow())) {
        scope.fork(() -> primary.price(sku));
        scope.fork(() -> secondary.price(sku));
        return scope.join();            // first success triggers cancellation; close waits
    }
}
```

This is the construct `CompletableFuture.anyOf` is mistaken for: `anyOf` returns the first
_settled_ stage, including the first failure. Here, failures are ignored until every subtask
has failed, and only then does `join` throw.

Two costs to evaluate: an eager second attempt can increase downstream request volume and work
(see `java-performance` (Tail latency) before doing this on a hot path), and interruption stops a loser
only if it responds by exiting and releasing its resources. Measure actual attempts and residual
work; cancellation timing and admission affect the load increase.

### A result can still own a resource

The price race above returns values. Racing calls that return an open response body, stream
or connection adds another contract: who closes every acquired handle? A loser can finish
normally near cancellation, or finish after ignoring/delaying interruption. Scope `close()`
waits for its thread but does not call `close()` on its return value. The same leak can occur
when one task returns a resource and a sibling fails before the owner adopts any results.

Prefer consuming and closing each resource inside its callable, then returning an independently
usable value, when response size and streaming needs permit it. Do not close a returned stream
inside that callable and then hand its unusable view to the caller. If a live handle must cross
the boundary, define explicit ownership for acquisition, publication, accepted result, discarded
result, join failure and scope-close failure. Track acquired handles through a thread-safe
protocol that remains reachable even if no result is delivered. After all producers terminate,
clean up unadopted handles; transfer an accepted handle only when the return path commits to its
caller-close contract. Prevent both leaks and double-close, including cleanup failures.

On JDK 25, `Joiner.onComplete` is not invoked for completion after scope cancellation, so a
custom joiner that closes losing results only in that callback is insufficient. Nor is a
pre-return `isCancelled()` check an atomic resource transfer. Reuse a tested ownership protocol
or avoid the resource-returning race when that protocol is unjustified complexity. For transfer
design, pass the handle's close semantics, cancellation path and accepted/discarded-result
contract to `java-language` (resource management); if unavailable, keep that ownership gap explicit.

Test both a loser that already acquired a resource and a late return after cancellation, plus
failure before result adoption. Count actual releases after scope close, and verify an adopted
result stays usable until its owner closes it. Thread termination alone does not prove cleanup.
These distinctions follow the [JDK 25 scope close contract](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.html#close()>)
and [completion callback contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.Joiner.html).

## Bounding concurrency inside a scope

A scope does not impose an admission limit. Cancellation can prevent later forks from
starting threads, but it does not establish a safe concurrency cap.

```java
Semaphore permits = new Semaphore(20);            // sized for the downstream, not for the JVM

try (var scope = StructuredTaskScope.open()) {
    for (Id id : tenThousandIds) {
        scope.fork(() -> {
            permits.acquire();                     // interruptible: cancellation still works
            try {
                return enrich(id);
            } finally {
                permits.release();
            }
        });
    }
    scope.join();
}
```

`permits.acquire()` (not `acquireUninterruptibly`) keeps the subtask cancellable while it
waits for a permit — otherwise a cancelled scope waits for permits it will never use.
This semaphore is local to this fan-out. Share the limiter at the dependency boundary for a
process-wide cap; it still leaves up to 10,000 threads waiting, so bound admitted fan-out size.
`enrich` must finish using the protected resource before release. Returning an asynchronous
handle or timing out does not prove the underlying work stopped.

Keep acquisition and release inside the same callable when possible, as above. On JDK 25,
[`fork` may return an `UNAVAILABLE` subtask without starting its thread](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.html#fork(java.util.concurrent.Callable)>),
if the scope is cancelled. A socket, permit or other resource acquired before that call cannot
rely solely on the callable's `finally` for cleanup. When acquisition must happen first, retain
parent ownership and close/release after the scope closes, including when `fork` throws;
do not also release it in the callable. Checking `isCancelled()` before acquisition or forking
does not make that handoff atomic: another subtask can cancel the scope between the check and fork.

Check whether the parent can still reach `join()`. If it takes one permit per fork and
retains all permits until after close, a 20-permit parent blocks on item 21 even if the
first 20 tasks finish. A scope timeout cancels children but cannot release permits held
by the owner. Prefer acquisition in each task. If parent reservation is essential, reserve
a whole bounded batch atomically within the remaining deadline, reject or defer on failure,
and release the batch after its scope closes. Check that no child must reacquire that capacity
and that batch boundaries preserve the required result and cancellation policy.

## Nesting, and what it buys

```java
Report build(Query q) throws InterruptedException {
    try (var outer = StructuredTaskScope.open(Joiner.<Section>awaitAll(),
                                              cf -> cf.withTimeout(Duration.ofSeconds(2)))) {
        outer.fork(() -> summary(q));
        outer.fork(() -> details(q));     // details() opens its own scope internally
        outer.join();
        …
    }
}

Section details(Query q) throws InterruptedException {
    try (var inner = StructuredTaskScope.open()) {       // a child scope, owned by this subtask
        inner.fork(() -> rows(q));
        inner.fork(() -> totals(q));
        inner.join();
        …
    }
}
```

Cancelling `outer` interrupts the thread running `details`, which exits its `try`, which
closes `inner`, which cancels _its_ subtasks and waits for them. Cancellation flows down the
tree when the intermediate code propagates interruption. The outer timeout requests subtree
cancellation; it neither forcibly stops nested calls nor automatically configures downstream
network deadlines. Pass the remaining operation budget where those clients need their own bounds.

The corollary: the deepest uninterruptible call in the tree sets how long the _outer_ close
takes.

## A custom joiner

Implement `Joiner` when the policy is neither "all" nor "any" — for example, enough
successes to answer.

```java
final class QuorumJoiner<T> implements Joiner<T, List<T>> {
    private final int needed;
    private final List<T> results = new ArrayList<>();

    QuorumJoiner(int needed) {
        if (needed <= 0) throw new IllegalArgumentException("needed must be positive");
        this.needed = needed;
    }

    @Override public synchronized boolean onComplete(Subtask<? extends T> subtask) {
        if (subtask.state() == Subtask.State.SUCCESS && results.size() < needed) {
            results.add(subtask.get()); // a successful Callable may return null
        }
        return results.size() >= needed;
    }

    @Override public synchronized List<T> result() {
        if (results.size() < needed) throw new IllegalStateException("quorum not reached");
        return Collections.unmodifiableList(new ArrayList<>(results));
    }
}
```

`onComplete` may run concurrently from subtask threads; the monitor protects both accumulation
and snapshot, including callbacks already in progress during cancellation. It is not called for a subtask that completes after the
scope has already been cancelled. `result()` runs on the owner after `join` has observed
either completion or cancellation; cancelled sibling threads may still be winding down,
and `close()` is what waits for their termination. A production quorum joiner must also
decide whether a count quorum means agreement on a value. This example chooses at most `needed`
successful callback arrivals (unordered, null allowed), fails when fewer than `needed` succeed,
and does not short-circuit when quorum becomes impossible. Validate `needed <= submitted tasks`
before forking when that count is known. It is not a distributed-consensus quorum.

## Anti-patterns

- **Treating the scope as an executor.** A reference can be stored or passed without throwing;
  misuse of owner-only methods on JDK 25 throws `WrongThreadException`. Keep lifecycle lexical;
  structure checks do not automatically close a forgotten scope.
- **Work escaping its parent lifetime.** A bounded or long-lived parent may own a scope, including
  an accept loop with handlers. Make stop-admission and shutdown/wait behavior explicit. A detached
  job must have its own owner; a request's scope does not manage it after the request returns.
- **Owner reading a result before joining.** It throws. Joiner completion callbacks may read
  successful results; a partial-result join still requires checking each subtask's state.
- **Classifying `FailedException` without inspecting its cause.** Match the underlying failure
  through `e.getCause()`. Preserve the chain when propagating the error. For routine telemetry,
  prefer a bounded failure category. Messages, suppressed exceptions and stack traces can
  expose request data and credentials. Redact sensitive fields before sharing diagnostics.
- **Assuming close is fast.** It waits for every subtask. Measure it — the difference
  between "scope failed" and "scope returned" includes termination, cleanup and scheduling.
- **Reusing a `Joiner`.** One per `open`, always.
- **Assuming virtual threads add CPU capacity.** They make blocking concurrency cheap; they
  do not increase available cores. For fine-grained recursive CPU work, compare a dedicated
  `ForkJoinPool`, batching, and sequential execution under a representative benchmark.

## Testing a scope

Use the [JDK 25 sibling cancellation test](../concurrency-testing/deterministic-tests.md#a-structured-scope).
Start the failing action after its sibling has acquired a resource. Assert the exact failure
cause, interruption of the sibling, resource return after close and elapsed time. A fixture
timeout can also produce `FailedException` and interrupt a sibling, so checking the wrapper
and interruption alone can let the wrong failure pass.

Also cancel before a later `fork`: assert that its body never starts and that a resource acquired
by the owner is still released exactly once. Successful-path cleanup alone misses this case.

Tests need `--enable-preview` too — including in the IDE, in Maven Surefire
(`<argLine>--enable-preview</argLine>`) and in whatever runs the build in CI.
Use a bounded forked-test-process watchdog for deliberately interruption-resistant fixtures;
an in-process timeout that merely interrupts the owner can itself remain stuck in scope close.

## Reading the thread dump

For an authorized `Thread.dump_to_file` capture, use the `tracked` view in
[thread dump coverage and safeguards](../concurrency-diagnostics/thread-dump-reading.md).

Follow container IDs and parent references to trace the captured threads. An owner parked in
`join` directs attention to its children. A dump can miss threads and samples them at different
times. Corroborate a suspected stall with repeated captures and progress counters. A stable role
such as `cf.withName("checkout")` helps identify scopes without exposing request or tenant data.
