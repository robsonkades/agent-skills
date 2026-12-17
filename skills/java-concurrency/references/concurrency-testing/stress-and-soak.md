# Stress, soak and fault injection

Partial JUnit Jupiter snippets with application-owned `Account`, service and resource fixtures;
the virtual-thread executor requires Java 21+. Import the shown Java concurrency/collection
types and existing assertion library. Pin the target build and retain all worker results.

## The stress harness

This illustrative `Account` contract atomically accepts an affordable positive withdrawal and
returns `false` only for insufficient funds; there are no deposits, fees or contention refusals.
The starting balance and number of attempts therefore determine the total successful withdrawals,
without determining which workers succeed. Verify that this is the target API's contract first.

```java
@RepeatedTest(20)                       // more sampled executions, not exhaustive coverage
@Timeout(30)
void balanceConservesSuccessfulWithdrawalsAfterWorkersFinish() throws Exception {
    Account account = new Account(10_000);
    int threads = 32, opsPerThread = 1_000;

    CyclicBarrier start = new CyclicBarrier(threads);
    record Counts(int succeeded, int refused) {}

    var exec = Executors.newVirtualThreadPerTaskExecutor();
    List<Future<Counts>> tasks = new ArrayList<>();
    assertAll("workers and teardown",
        () -> {
            try {
                for (int t = 0; t < threads; t++) {
                    tasks.add(exec.submit(() -> {
                        start.await(5, TimeUnit.SECONDS); // overlap with a bounded barrier
                        int succeeded = 0, refused = 0;   // owned by this worker
                        for (int i = 0; i < opsPerThread; i++) {
                            if (account.withdraw(10)) succeeded++;
                            else refused++;
                        }
                        return new Counts(succeeded, refused);
                    }));
                }
                long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
                assertAll("worker outcomes", tasks.stream().map(task -> () ->
                        task.get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS)));
            } finally {
                tasks.forEach(task -> task.cancel(true));
                exec.shutdownNow();
            }
        },
        () -> assertTrue(exec.awaitTermination(2, TimeUnit.SECONDS), "executor survived teardown"));

    // The grouped get calls above established successful completion for every task.
    int succeeded = tasks.stream().map(Future::resultNow).mapToInt(Counts::succeeded).sum();
    int refused = tasks.stream().map(Future::resultNow).mapToInt(Counts::refused).sum();

    // Invariants, not schedules:
    assertTrue(account.balance() >= 0);
    assertEquals(10_000 - succeeded * 10, account.balance()); // conservation
    assertEquals(threads * opsPerThread, succeeded + refused); // accounting
    assertEquals(1_000, succeeded); // required affordable withdrawals actually happened
}
```

Keep measurement state local while workers compete. A shared `AtomicInteger.incrementAndGet()`
after each operation introduces volatile read/write effects between iterations; this can order
accesses and alter the failures the harness exposes. Here each worker returns its own counts,
and successful `Future.get()` calls publish the results to the test thread before aggregation.
`resultNow()` retrieves those already successful results without waiting (available since Java
19, within this example's Java 21 baseline). These choices remove the shared counting edge;
they do not make the harness free of scheduling effects or prove a higher detection rate.

The barrier makes workers eligible together, not simultaneous. Grouped assertions observe each
Future even when an earlier worker fails, using one wait budget rather than a timeout per worker.
The outer group retains a teardown failure alongside worker failures, instead of replacing them
with an assertion in `finally`. This is ordinary failure reporting, not recovery from fatal VM errors.
The final balance assertions run only after successful workers and termination. They check
quiescent conservation, not whether the balance was negative transiently. For that stronger contract, record
the relevant transitions/history and check it against the operation's specification without
adding synchronization that accidentally fixes the race.

Conservation and accounting alone also pass if `withdraw` always returns `false` and never
changes the balance. Use that faulty implementation as a control: it must fail the required-success
assertion, while a conforming implementation passes. This checks the oracle's sensitivity to that
defect, not its coverage of all races. If the API instead permits refusal when busy, as an operation
using [`Lock.tryLock()`](<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/Lock.html#tryLock()>)
might, do not require complete depletion under contention. Test an affordable, uncontended success
separately and retain the applicable conservation/accounting checks for concurrent attempts.

## Choosing the invariant

The invariant is the whole design of the test. Good ones:

| Kind         | Example                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------- |
| Conservation | After physical termination, submissions match disjoint success/failure/cancel/reject outcomes |
| Bound        | `observedConcurrency <= limit` (sampled by the code under test)                               |
| Monotonicity | a sequence number never decreases; a version never goes backwards                             |
| Idempotence  | replaying the same message N times leaves one effect                                          |
| Recovery     | after the run, permits and connections equal their starting values                            |

A sequential model can be a sound oracle when it admits the legal operation orders and required
real-time constraints. Do not demand one arbitrarily chosen serial order when several are legal,
or assert an ordering the API never promised. Quiescent conservation alone does not validate the
entire operation history.

## Varying what the scheduler does

A stress test that always runs the same way finds the same nothing. Vary deliberately:

```text
Thread count      1, 2, cores, 4 × cores        contention shape changes at each
Work size         tiny (maximises contention), realistic
Thread type       platform and virtual           different unmount points
Scheduler         -Djdk.virtualThreadScheduler.parallelism=1 for one run
Machine           CI agents are usually smaller than laptops — that is a feature
```

Use the configuration matrix to explore different contention shapes within a measured CI budget.
Do not assign a coverage multiplier: the harness does not enumerate the reachable schedules.

## What a green stress run is worth

It reports no observed forbidden outcome for those runs, checks, hardware and JDK. Without a
justified sampling/independence model it does not establish a numeric or even uniformly low
probability of missing the defect under another schedule.

For a specific ordering claim — "this field is safely published", "this lock-free queue is
linearisable" — use `jcstress` outcome tests alongside a correctness argument; it samples
executions under stress and classifies observed outcomes, not exhaustively enumerates schedules.
For full operation-history linearizability, use a model/history checker appropriate to the API.
Use [Java Memory Model](../java-memory-model/guide.md) and [VarHandle](../varhandles-and-memory-ordering/guide.md) to establish the permitted outcomes
and their ordering argument; pass the shared accesses, access modes and competing operations.
This guide owns turning that specification into a test. In an existing jcstress harness,
keep actors minimal, record observed values, and classify outcomes from the specification,
not from whichever outcomes happened in an earlier run. Avoid diagnostic synchronization
between the accesses being tested. Record the harness/JDK/configuration and observed forbidden
outcomes; if no compatible harness is available, supply the litmus case and expected outcomes
as unexecuted work. Neither a longer run nor a proposed test completes the correctness argument.

## Soak: finding leaks

Focused tests can catch individual leaks; soak exposes accumulation across mixed paths. Warm
the workload and caches first, then compare repeated quiescent samples. A request for GC does
not guarantee a full collection or a return to the initial heap size.

```java
@Test
@Timeout(600)
@Tag("soak")                                   // nightly, not on every commit
void nothingLeaksOverTenThousandRequests() {
    int permitsBefore = limiter.availablePermits();
    long heapBefore = retainedHeapAfterObservedCollection(); // warmed, isolated fixture

    for (int i = 0; i < 10_000; i++) {
        try { service.handle(request(i)); } catch (ExpectedFailure ignored) { }
    }

    awaitOwnedWorkTerminationWithinBudget();
    assertEquals(permitsBefore, limiter.availablePermits());          // permit leak
    assertEquals(0, pool.getActiveConnections());                     // connection leak
    assertThat(retainedHeapAfterObservedCollection() - heapBefore)
            .isLessThanOrEqualTo(allowedRetainedGrowthBytes); // justified fixture budget
}
```

Include the failure paths in the loop — most leaks are on the exception path, which is exactly
what a happy-path soak never executes. That single detail is the difference between a soak
test that finds leaks and one that runs for ten minutes and finds nothing.

## Fault injection

Load alone exercises the happy path faster. Faults exercise the paths that decide what happens
in an incident.

| Injected fault               | What it should prove                                                        |
| ---------------------------- | --------------------------------------------------------------------------- |
| Dependency slow (p99 → 10 s) | caller timeout plus the specified stop or bounded residual-work policy      |
| Dependency failing           | declared failure or fallback outcome, counted with original failure visible |
| Dependency intermittent      | total attempts obey the retry budget; measure attempts per logical request  |
| Saturation at the limit      | the designed rejection, with its metric                                     |
| Connection dropped mid-call  | the connection is discarded, not returned poisoned to the pool              |
| Slow consumer                | backpressure or a bounded buffer, not unbounded growth                      |

Toxiproxy, WireMock delays and a controllable fake dependency all work. What matters is that
the fault is injected _below_ the code under test, so the real timeout, retry and limit code
runs — mocking the client under test removes the mechanism being verified.

## CI budgets

An illustrative allocation, not a requirement to add every test category: use the smallest
existing or new checks that cover the material risk within the project's CI budget.

```text
Every commit   deterministic tests + a short stress run (< 60 s total)
Nightly        full stress matrix, soak, fault injection
Pre-release    the above on a machine sized like production
```

Use framework-level timeouts plus bounded waits, teardown and an external deadline for the
test process. A JUnit timeout can interrupt its test thread but cannot force an uncooperative
worker or executor close to finish. Preserve a dump on external timeout before terminating
the isolated process.

## Reading a failure

A stress test that fails once in fifty runs has found something. Before touching the test:

1. Retain the failed oracle, all worker failures, inputs, thread count, JDK/flags and machine;
   record the seed when the harness uses randomness. A seed does not replay the OS schedule.
2. Take a thread dump if it hung rather than failed ([Concurrency diagnostics](../concurrency-diagnostics/guide.md)).
3. Inspect the original evidence for a product defect, faulty oracle, harness coordination or
   environment limit. Form a candidate interleaving or failure mechanism before changing the test.
4. Use focused, budgeted reruns or a controlled checkpoint to test that explanation. Preserve the
   original failure even if reruns pass; observed frequency alone is not a probability guarantee.

Increasing a timeout, lowering the thread count or adding a retry moves the failure rate below
the observation threshold. It does not move the bug.

## Sources

- [Java 21 AtomicInteger.incrementAndGet](<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/atomic/AtomicInteger.html#incrementAndGet()>) and [VarHandle.getAndAdd memory effects](<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/invoke/VarHandle.html#getAndAdd(java.lang.Object...)>) — incidental volatile effects in shared measurement counters
- [Java 21 Future](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/Future.html) — result publication through `get` and successful-result retrieval with `resultNow`
- [OpenJDK jcstress: experimental concurrency stress harness](https://github.com/openjdk/jcstress)
- [JUnit 5.11.4 timeouts and thread modes](https://docs.junit.org/5.11.4/user-guide/index.html#writing-tests-declarative-timeouts)
- [JUnit 5.11.4 grouped assertions](<https://docs.junit.org/5.11.4/api/org.junit.jupiter.api/org/junit/jupiter/api/Assertions.html#assertAll(java.lang.String,java.util.stream.Stream)>) — aggregation and unrecoverable-error limits
- [Herlihy and Wing: Linearizability](https://cs.brown.edu/~mph/HerlihyW90/p463-herlihy.pdf) — legal sequential histories and real-time ordering constraints
