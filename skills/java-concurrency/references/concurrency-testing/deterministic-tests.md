# Deterministic tests

Partial test snippets: supply the enclosing test class, application fixtures and imports from
`java.util`, `java.util.concurrent`, `java.util.concurrent.atomic`, `java.time` and JUnit Jupiter. Awaitility
examples require the project's existing Awaitility dependency. Ordinary virtual-thread examples
require Java 21+; the structured-scope section specifically requires Java 25 preview.
Every blocking fixture needs independent release/abort in teardown, including assertion failures.
`@Timeout` requests termination according to its thread mode; it cannot forcibly stop a task,
and `ExecutorService.close()` can still wait indefinitely. Use an external process deadline for
deliberately uncooperative cases.

Use the section that matches the contract under test:

| Situation                                        | Start here                                                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Timeout with setup-thread context                | [Timeout thread modes](#choose-a-timeout-without-changing-the-thread-contract)                                                  |
| Waiting for progress or observing a shared field | [Synchronization and polling](#synchronisation-points-instead-of-sleeps)                                                        |
| Queued versus running cancellation               | [Lifecycle checkpoints](#choose-the-lifecycle-checkpoint-before-the-cancellation-oracle), then [permit recovery](#cancellation) |
| Interrupt handling or status restoration         | [Interruption](#interruption)                                                                                                   |
| Caller timeout and residual work                 | [Timeout cancellation](#timeout-and-its-cancellation)                                                                           |
| Saturation and rejection                         | [Limit boundary](#the-limit-at-its-boundary)                                                                                    |
| Java 25 preview sibling cancellation             | [Structured scope](#a-structured-scope)                                                                                         |
| Suspected virtual-thread carrier capture         | [Isolated screening](#screening-for-carrier-capture)                                                                            |

## Choose a timeout without changing the thread contract

JUnit Jupiter 5.11.4 distinguishes these mechanisms:

| Mechanism                                                        | Execution and deadline behavior                                                                                                     |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `assertTimeout`                                                  | Runs the callback on the calling thread and checks elapsed time after it returns; does not interrupt it on expiry.                  |
| `@Timeout` with `SAME_THREAD`                                    | Runs the annotated method on the test thread; another thread interrupts it when the deadline expires. The method must cooperate.    |
| `assertTimeoutPreemptively` or `@Timeout` with `SEPARATE_THREAD` | Runs the body on another thread and attempts interruption on expiry; timed-out work can continue after the caller receives failure. |

An unqualified `@Timeout` uses `INFERRED`, which consults
`junit.jupiter.execution.timeout.thread.mode.default`; absence of a local mode does not
establish same-thread execution. Inspect project/runner configuration and select `SAME_THREAD`
explicitly when required and supported by the project's JUnit version (`threadMode` requires
JUnit 5.9+). See the [JUnit thread-mode contract](https://docs.junit.org/5.11.4/user-guide/index.html#writing-tests-declarative-timeouts-thread-mode).

For a synchronous operation that must use its setup thread's ordinary `ThreadLocal` state,
keep that context when adding a timeout. A preemptive wrapper can invalidate the test even
when it never expires: Spring's test-managed transaction, for example, does not cover work
moved to that callback thread, so its side effects may escape test rollback. Do not turn a
hang into unrelated persistent writes. If dispatch to another thread is the product's actual
contract, preserve that boundary and test its specified context and resource ownership;
switching to direct execution would test a different contract. See
[JUnit's preemptive-timeout caveats](https://docs.junit.org/5.11.4/api/org.junit.jupiter.api/org/junit/jupiter/api/Assertions.html#preemptive-timeouts-heading).

Neither preserving the caller thread nor reporting a timeout proves work terminated. Keep
the independent release, bounded cleanup and process deadline described above; a plain
`assertTimeout` cannot rescue a callback that never returns.

## Inject the executor, then most tests stop being concurrent

```java
class OrderService {
    private final Executor executor;                      // injected, not created
    OrderService(Executor executor) { this.executor = executor; }
}

// Unit test: no scheduling, no timing, no flakiness
new OrderService(Runnable::run);

// Concurrency test: the real thing, only where concurrency is the subject
// Retain the executor in the fixture and shut it down in bounded teardown.
ExecutorService workers = Executors.newVirtualThreadPerTaskExecutor();
new OrderService(workers);
```

An internally created executor makes controlled execution and cleanup harder. Prefer injection
where useful, while testing the real asynchronous boundary separately: a direct executor can
hide races, reentrancy differences and thread-local propagation defects.

## Synchronisation points instead of sleeps

```java
// "Wait until it has started" — a latch, not a sleep
CountDownLatch started = new CountDownLatch(1);
CountDownLatch release = new CountDownLatch(1);

Future<?> f = executor.submit(() -> {
    started.countDown();
    release.await();                       // held open until the test decides
    return null;
});

try {
    assertTrue(started.await(2, SECONDS)); // reached this checkpoint, not necessarily await()
    // … do the thing under test while it is in flight …
} finally {
    release.countDown();
}
f.get(2, SECONDS);                        // expose worker failure, not just start
```

```java
// "Start together" — a barrier, to maximise the chance of the interleaving you want
CyclicBarrier start = new CyclicBarrier(THREADS);
// each thread: start.await(2, SECONDS); then the contended operation
```

```java
// "The effect eventually happened" — a bounded poll, not a fixed wait
await().atMost(Duration.ofSeconds(2))
       .untilAsserted(() -> assertEquals(expected, repository.count()));
```

The bound is part of the assertion: `atMost(2s)` says "this must happen within two seconds",
which must come from the contract or an explicitly calibrated test budget. It does not prove a
two-second production bound. `Thread.sleep(2000)` alone cannot establish that the effect happened.
The condition also needs a valid observation path: the example assumes `repository.count()` is
safe to call concurrently and can observe the effect. For a fixture-owned completion flag, use
a volatile field, `AtomicBoolean.set/get`, or the same lock on both sides; wrapping a plain shared flag in
`untilAsserted` does not supply visibility. [Awaitility's synchronization caveat](https://github.com/awaitility/awaitility/wiki/Usage#important)
and [JLS 21 sleep and yield](https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html#jls-17.3)
apply even when a particular run happens to see the update.

Keep coordination outside accesses whose missing ordering is under test: a latch between a
payload write and read can add the very happens-before edge the product lacks. When the plain
flag is part of the product's publication protocol, do not change it to volatile just to make
the test wait reliably. Let actors record the values they read under the original protocol,
then collect results after completion; use [Java Memory Model](../java-memory-model/guide.md) to classify outcomes and the
[jcstress guidance](stress-and-soak.md#what-a-green-stress-run-is-worth) to exercise them.

## Choose the lifecycle checkpoint before the cancellation oracle

Use the application's real submission/cancellation API with an injected, manually drained
executor when the contract includes deferred execution. Hold accepted commands in a queue,
invoke the returned handle, then drain commands explicitly. Do not replace the application's
handle with a separately constructed `FutureTask`: that would test the JDK instead of the
application's cancellation bridge. A direct executor cannot expose cancellation while queued.

| Checkpoint                         | What the test must distinguish                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Submission fails without execution | No task took ownership; any resource acquired by the submitter is recovered and the caller receives the configured outcome.                       |
| Accepted, not started              | If the API promises prevention, cancel and then drain; the operation must not start or cause effects. Pre-acquired resources still need recovery. |
| Started, resource acquired         | Cancel after a positive acquisition signal; assert the specified stop or residual-work policy and release at physical completion.                 |
| Completed before cancel            | Preserve the completed outcome and resource balance; late or repeated cancellation must not release twice.                                        |

For `FutureTask`, cancellation before `run()` prevents the callable from executing, including
its `finally`. After execution starts, cancellation can complete the Future while physical
work remains. A completion callback or `isDone()` alone is therefore not a safe oracle for
resource release. Test the ownership transition itself: exercise both start/cancel orderings,
then use real competing workers when their race is material. Do not insert a checkpoint
between the competing state updates that would serialize away a double-release or leak.
The [Cancellation](../cancellation-and-interruption/guide.md) skill owns uncertain handle/ownership contracts; pass it
the submission path, returned handle, acquisition/release sites and observed outcomes. Keep
an unresolved contract explicit if that analysis is unavailable.

At saturation, inspect the configured `RejectedExecutionHandler`. An exception oracle fits
`AbortPolicy`; `CallerRunsPolicy` needs a caller-execution/backpressure oracle, and behaves
differently after shutdown. Silent discard can leave a submitted Future unfinished. Exercise
shutdown separately and use bounded result/cleanup checks, rather than assuming every
rejection throws or completes a Future.

Contracts: [Java 21 FutureTask](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/FutureTask.html)
and [ThreadPoolExecutor rejection policies](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html).

## Cancellation

```java
@Test
@Timeout(10)                                          // supplement bounded waits/teardown
void cancellationReleasesThePermit() throws Exception {
    int before = limiter.availablePermits();
    // Fixture signals only AFTER the real limiter has acquired its permit and entered I/O.
    CountDownLatch acquired = client.holdNextCallAfterPermitAcquisition();

    Future<?> f = executor.submit(() -> {
        return client.slowCall();                     // blocked in an interruptible call
    });
    try {
        assertTrue(acquired.await(2, SECONDS));
        assertEquals(before - 1, limiter.availablePermits()); // positive acquisition control
        assertTrue(f.cancel(true));
        await().atMost(Duration.ofSeconds(2))
               .until(() -> limiter.availablePermits() == before);
        client.assertOperationTerminatesWithin(Duration.ofSeconds(2)); // physical work signal
    } finally {
        client.releaseOrAbortHeldCall(); // independent teardown even when cancel fails
        f.cancel(true);
    }
}
```

Write the same test for each scarce resource on the path: the connection, the permit, the
file handle, the downstream request. A successful `cancel()` assertion is useful setup evidence,
but never substitutes for observed termination and release.

## Interruption

```java
@Test
@Timeout(10)
void taskStopsPromptlyWhenInterrupted() throws Exception {
    CountDownLatch entered = worker.holdAtInterruptibleOperation();
    AtomicBoolean finished = new AtomicBoolean();
    AtomicReference<Throwable> workerFailure = new AtomicReference<>();

    Thread t = Thread.ofVirtual().uncaughtExceptionHandler((thread, error) ->
            workerFailure.set(error)).start(() -> {
        try {
            worker.runUntilInterrupted();
        } finally {
            finished.set(true);
        }
    });

    assertAll("interruption and teardown",
        () -> {
            try {
                assertTrue(entered.await(2, SECONDS));
                t.interrupt();
                assertTrue(t.join(Duration.ofSeconds(2)));
                assertNull(workerFailure.get(), "unexpected worker failure");
                assertTrue(finished.get());
                worker.assertInterruptionObserved();
            } finally {
                worker.abortForTeardown(); // independent, bounded, nonthrowing fixture release
                t.interrupt();
            }
        },
        () -> assertTrue(t.join(Duration.ofSeconds(2)), "worker survived teardown"));
}
```

The fixture signals entry to the targeted operation, not merely thread startup. A checkpoint
before a blocking call also permits interrupt-before-block; testing an already blocked provider
needs provider-specific evidence. Joining a thread proves termination, not successful handling:
uncaught assertions and exceptions must reach the test. This worker's terminal contract handles
interruption and returns normally; assert a different expected outcome when its API propagates it.
The separate teardown assertion preserves the original failure through JUnit's `assertAll`;
an assertion thrown from `finally` would replace it. Aggregation handles ordinary test failures,
not recovery from fatal VM errors.

For a boundary whose contract translates interruption to an unchecked exception while preserving
the caller's status, test that specific policy:

```java
@Test
void interruptStatusIsRestoredRatherThanSwallowed() {
    try {
        Thread.currentThread().interrupt();
        assertThrows(SomeExpectedException.class, () -> service.doWork());
        assertTrue(Thread.currentThread().isInterrupted());
    } finally {
        Thread.interrupted(); // clear even when an assertion fails; isolated test thread
    }
}
```

Run this on an isolated test thread with a known initial status; clearing belongs to that fixture's
cleanup. A terminal owner may deliberately consume interruption, so restoration is not universal.

## Timeout and its cancellation

This example requires a client whose contract stops a dispatched operation on timeout; its
configured deadline fits within the five-second Future wait. The held dependency is below the real
timeout mechanism. When an injectable clock/timer exists, advance it after dispatch to avoid a
race between slow test setup and expiry. For accepted durable jobs or a provider that cannot stop,
assert the documented residual-work ownership/budget and recovery instead of inventing cancellation.

```java
@Test
@Timeout(10)
void timeoutReleasesTheCallerAndStopsTheWork() throws Exception {
    CountDownLatch entered = dependency.holdNextRequest(); // records actual dispatch
    Future<?> call = executor.submit(() -> client.fetch(id));
    try {
        assertTrue(entered.await(2, SECONDS));             // positive execution control
        ExecutionException failure = assertThrows(ExecutionException.class,
                () -> call.get(5, SECONDS));              // harness timeout must fail too
        assertInstanceOf(TimeoutException.class, failure.getCause());
        dependency.assertOperationTerminatesWithin(Duration.ofSeconds(2));
        assertEquals(0, dependency.inFlightRequests());
    } finally {
        dependency.releaseOrAbortHeldRequest();           // independent of client timeout
        call.cancel(true);
    }
}
```

For this client's stop contract, the observed operation-termination and resource assertions
detect residual work after timeout. The caller outcome alone cannot verify cleanup.

## The limit at its boundary

```java
@Test
void rejectsWithTheDesignedResponseWhenSaturated() throws Exception {
    int before = limiter.availablePermits();
    assertEquals(LIMIT, before);                          // isolated, initially idle limiter
    var rejected = meterRegistry.counter("limit.rejected", "dep", "pricing");
    double rejectedBefore = rejected.count();
    CountDownLatch acquired = dependency.holdCallsAfterPermitAcquisition(LIMIT);
    List<Future<?>> holders = new ArrayList<>();
    assertAll("rejection and holder completion",
        () -> {
            try {
                for (int i = 0; i < LIMIT; i++) holders.add(executor.submit(() -> client.price(sku)));
                assertTrue(acquired.await(2, SECONDS));   // real permits, not just task starts
                assertEquals(0, limiter.availablePermits());
                DependencyOverloadedException e =
                        assertThrows(DependencyOverloadedException.class, () -> client.price(sku));
                assertEquals("pricing", e.dependency());
                assertEquals(rejectedBefore + 1, rejected.count());
            } finally {
                dependency.releaseAllHeldCalls();         // bounded, nonthrowing fixture release
            }
        },
        () -> {                                         // also runs when rejection assertions fail
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(2);
            assertAll("holder outcomes", holders.stream().map(task -> () ->
                    task.get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS)));
        });
    assertEquals(before, limiter.availablePermits());
}
```

The enclosing fixture still owns bounded executor teardown, including when a worker does not
terminate after release. Preserve the original assertion alongside any cleanup failure in its
test report. Assert the _designed_ rejection, and assert it was counted. A limit whose rejection path has
never run in a test is a 500 with extra steps.

## A structured scope

```java
@Test
@Timeout(10)
void scopeCancelsSiblingsAndReturnsPromptly() {
    AtomicBoolean siblingInterrupted = new AtomicBoolean();
    CountDownLatch siblingEntered = new CountDownLatch(1);
    Semaphore permit = new Semaphore(1);
    IllegalStateException expectedFailure = new IllegalStateException("boom");
    long start = System.nanoTime();

    var failure = assertThrows(StructuredTaskScope.FailedException.class, () -> {
        try (var scope = StructuredTaskScope.open()) {
            scope.fork(() -> {
                if (!permit.tryAcquire()) throw new AssertionError("fixture permit missing");
                try {
                    siblingEntered.countDown();
                    new CountDownLatch(1).await(4, SECONDS); // only interruption should end this wait
                    throw new AssertionError("sibling was not interrupted");
                } catch (InterruptedException e) {
                    siblingInterrupted.set(true);
                    throw e;
                } finally {
                    permit.release();
                }
            });
            scope.fork(() -> {
                if (!siblingEntered.await(2, SECONDS)) throw new AssertionError("sibling absent");
                throw expectedFailure;
            });
            scope.join();
        }
    });

    assertSame(expectedFailure, failure.getCause());
    assertTrue(siblingInterrupted.get());
    assertEquals(1, permit.availablePermits());
    assertTrue(System.nanoTime() - start < TimeUnit.SECONDS.toNanos(5));
}
```

The failing task waits until its sibling holds the permit. Only interruption can satisfy
the sibling assertion. Its private latch has no signaler and times out independently of
the owner, because teardown after `close()` cannot unblock a child that `close()` is waiting for.
Check the permit after close, including the double-release case. Replace `throw expectedFailure`
with a setup `AssertionError` as a negative control. The cause check must fail even if the sibling
was interrupted. Elapsed time covers this run only. Test an uninterruptible provider in a
forked process with an external deadline and an independent abort path.

Requires JDK 25 `javac --enable-preview --release 25` and `java --enable-preview`.

## Screening for carrier capture

```java
// Dedicated test class, run with:
//   -Djdk.virtualThreadScheduler.parallelism=1 -Djdk.virtualThreadScheduler.maxPoolSize=1
@Test
@Timeout(30)
void clientDoesNotHoldTheCarrier() throws Exception {
    long start = System.nanoTime();
    var exec = Executors.newVirtualThreadPerTaskExecutor();
    List<Future<?>> tasks = new ArrayList<>();
    assertAll("client calls and teardown",
        () -> {
            try {
                for (int i = 0; i < 20; i++) tasks.add(exec.submit(() -> client.call()));
                long deadline = start + TimeUnit.SECONDS.toNanos(10);
                assertAll("call outcomes", tasks.stream().map(task -> () ->
                        task.get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS)));
            } finally {
                client.abortForTeardown(); // bounded, nonthrowing fixture release
                tasks.forEach(task -> task.cancel(true));
                exec.shutdownNow();
            }
        },
        () -> assertTrue(exec.awaitTermination(2, SECONDS), "executor survived teardown"));
    assertTrue(System.nanoTime() - start < allowedElapsedNanos); // calibrated fixture bound
}
```

Run in a separate JVM so scheduler properties take effect before scheduler initialization.
Use a controlled dependency and a known unmounting positive control; account for CPU quota,
client connection limits and service latency before attributing serialization to carrier capture.
Elapsed time is a screening signal, not proof of pinning. Corroborate with JFR/stacks and
record the effective JVM locking mode. JDK 24 removed monitor-induced pinning with default
HotSpot locking; supported legacy locking is an exception. On HotSpot 25.0.3+9,
`-XX:LockingMode=1` retains monitor pinning, as shown by the pinned
[continuation freeze implementation](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/runtime/continuationFreezeThaw.cpp).
Preserve the deployment's actual flags in the screening baseline; do not silently remove an
override to make the test pass. Native/foreign behavior also remains version-sensitive.

## Anti-patterns

- `Thread.sleep` anywhere in a test as a synchronisation mechanism
- Asserting incidental thread names or pool sizes that the API contract does not promise
- `@Disabled("flaky")` on a concurrency test
- A test that catches `InterruptedException` and ignores it — the test now can no longer fail
  for the reason it exists
- Retrying a failed concurrency test automatically in CI
- Shared static mutable state between tests, which makes parallel test execution a race in
  the suite itself

## Sources

- [JUnit 5.11.4 grouped assertions](<https://docs.junit.org/5.11.4/api/org.junit.jupiter.api/org/junit/jupiter/api/Assertions.html#assertAll(java.lang.String,java.util.stream.Stream)>) — ordinary failures are aggregated while remaining assertions run
- [JLS 25 try-finally completion](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.20.2) — abrupt cleanup can discard the original failure
- [Java 25 StructuredTaskScope](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.html) — default joiner, failure cause and closing behavior; preview API
- [Java 25 Thread termination and uncaught exceptions](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/Thread.html)
- [Java 25 Future result, failure and cancellation contracts](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Future.html)
- [Java 25 CountDownLatch memory effects](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/CountDownLatch.html)
