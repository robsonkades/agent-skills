# Limit selection and implementation

## Requirements table

| Requirement                                       | Local mechanism                            | Additional question                              |
| ------------------------------------------------- | ------------------------------------------ | ------------------------------------------------ |
| no more than N calls simultaneously at dependency | process-local semaphore/client pool        | is N local or aggregate across replicas/clients? |
| no more than R calls per time interval            | route to rate limiter                      | burst allowance and cluster coordination?        |
| no more than B waiting bytes/tasks                | weighted admission/bounded queue           | expiry, rejection and durability?                |
| tenant A cannot consume tenant B's share          | partitioned bulkhead                       | long-tail cardinality and borrowing?             |
| only one job cluster-wide                         | route to distributed lease/leader election | fencing and lease-loss semantics?                |

## Find the gate actually used

Follow a relevant caller through the selected client/decorator, limiter construction or registry
lookup, acquisition and resource cleanup. Check runtime configuration and object lifetime, not only
the class containing a semaphore. Record the paths and identities needed to establish coverage;
include alternate launch paths that reach the same resource. A test of the wrapper alone does not
establish that production callers use it.

Two instances of `Semaphore(N)` each supply N permits. A gate created per request or per transient
client cannot impose one shared N-operation limit. Use a stable gate for the protected scope, or
account for the sum of intentional allocations. Repeated client construction is harmless to this
bound if those clients really share the gate. Test concurrent requests through distinct entry
objects: occupy the configured capacity, keep those operations open, and verify that an additional
request is refused or waits according to policy.

## Capacity experiment

At representative data and co-tenancy, sweep offered concurrency and record completed throughput,
service/tail latency, errors, resource occupancy, CPU, allocations/GC and downstream saturation.
Repeat with slow-tail and partial-failure injection. The useful ceiling is normally before the point
where added concurrency stops increasing useful throughput or violates a protected SLO.

Use `L = λW` to cross-check averages over a stable interval. If measurements disagree materially,
inspect population boundaries, retries, dropped/cancelled work, non-steady traffic and whether `W`
includes queue time. Do not substitute p99 into the average identity and call the result capacity.

## Scoped permit wrapper

Hide unowned semaphore operations from application code. This complete class compiles with
`javac --release 11`; it is a fixed, single-permit gate, not a weighted or dynamically resized one.
The returned lease has one logical operation owner even though `close()` tolerates races:

```java
import java.time.Duration;
import java.util.Objects;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

final class ConcurrencyGate {
    private final Semaphore permits;

    ConcurrencyGate(int limit, boolean fair) {
        if (limit <= 0) throw new IllegalArgumentException("limit must be positive");
        this.permits = new Semaphore(limit, fair);
    }

    Lease tryAcquire(Duration budget) throws InterruptedException {
        Objects.requireNonNull(budget, "budget");
        if (budget.isNegative()) throw new IllegalArgumentException("negative budget");
        long nanos = saturatingNanos(budget);
        if (!permits.tryAcquire(nanos, TimeUnit.NANOSECONDS)) return null;
        return new Lease(permits);
    }

    private static long saturatingNanos(Duration budget) {
        try {
            return budget.toNanos();
        } catch (ArithmeticException overflow) {
            return Long.MAX_VALUE;
        }
    }

    static final class Lease implements AutoCloseable {
        private final Semaphore permits;
        private final AtomicBoolean open = new AtomicBoolean(true);

        private Lease(Semaphore permits) { this.permits = permits; }

        @Override public void close() {
            if (open.compareAndSet(true, false)) permits.release();
        }
    }
}
```

Zero budget makes one timed, interruptible immediate acquisition attempt, respecting semaphore
fairness. It is not permission to launch work whose end-to-end deadline has expired. Negative
budgets are rejected and null raises `NullPointerException`; positive overflow saturates the wait.
`null` means admission timed out/unavailable; interruption propagates. A richer result type can
distinguish additional lifecycle policies. Double-close is harmless but leaked or prematurely
closed leases remain bugs; idempotent release does not prove that protected work has finished.

Despite the name `tryAcquire`, a positive waiting budget can block the calling thread. If that
thread is an event loop, or all workers in the completion executor wait for permits, admitted work
may be unable to finish and release them. A timeout bounds the stall; it does not make admission
nonblocking. Use `Duration.ZERO` for an immediate attempt with explicit rejection, or an
asynchronous admission mechanism with bounded waiters/bytes and deadline/cancellation cleanup.
Offloading the wait must still bound waiting tasks and retained bytes, and must not occupy all
workers needed for resource completion. Do not hide an unbounded queue behind the semaphore.

Partial usage sketch: `deadline.remaining()` must recalculate from one monotonic request deadline,
clamp expired time to zero and reserve response/cleanup time. The exceptions and client are
application-defined; the client here must finish local resource cleanup before returning/throwing.

```java
ConcurrencyGate.Lease lease = gate.tryAcquire(deadline.remaining());
if (lease == null) throw new DependencyBusyException("pricing admission expired");
try (lease) {
    Duration remaining = deadline.remaining(); // subtract the admission wait
    if (remaining.isZero() || remaining.isNegative()) {
        throw new DependencyBusyException("pricing request deadline expired");
    }
    return client.price(sku, remaining);
}
```

Provider timeout/cancellation remains necessary. The permit protects local concurrency and should
be held until the protected local operation has actually released the scarce resource, not merely
until the caller's future timed out. If the server continues after transport cancellation, local
permits alone do not bound server execution; observe that late work or use server admission.
For asynchronous clients, transfer ownership to their actual completion/cleanup callback, handle
synchronous launch failures, and do not wrap future creation in this lexical try-with-resources.

### Admission before executor submission

An acquired lease needs an owner even before its task starts. A task-body `finally` cannot release
it when submission is rejected, a queued Future is cancelled before execution, or `shutdownNow()`
returns the task without running it. An executor that silently drops or evicts tasks can hide the
same leak: `CallerRunsPolicy` discards after shutdown, and discard policies do not throw a rejection
exception. Prefer observable rejection; any deliberate discard must also settle the task's result
and its never-started resource ownership.

Coordinate task start against withdrawal with one atomic ownership transition. If withdrawal wins
and prevents execution, clean up any buffers/state already charged to the lease before returning
its permits. If start wins, leave release with actual operation cleanup. Track the submitted
wrapper's identity when draining/removing tasks; `submit`
may queue a Future wrapper rather than the application Runnable. Handle submission failure and
returned `shutdownNow()` tasks explicitly instead of assuming executor shutdown runs their cleanup.

Do not replace this protocol with unconditional release in `FutureTask.done()`, `isDone()` polling
or a cancellation callback. A running task can be marked cancelled while its operation continues;
`done()` also runs for cancellation. Interruption requests termination but does not establish it.
The lease's idempotent `close()` prevents over-release, not premature release. Test cancellation on
both sides of start and keep the permit until running resource use ends.

If the permit protects only active dependency use, acquisition inside the worker immediately before
the operation may simplify ownership. This requires a separate bound on accepted backlog/retained
bytes and must not block the workers needed for completion. Keep acquisition before any allocation
or resource use that the permit is intended to bound.

### Keep observer completion separate from resource completion

Java 11 `CompletableFuture.orTimeout` and `completeOnTimeout` mutate their receiver. Applying one
to the future used to release a permit can make the release callback run while protected work
continues. Ordinary `CompletableFuture.cancel(true)` also does not prove the computation stopped.
Keep the cleanup lifecycle private; give callers a separate observer when they can complete,
cancel or time out their result independently.

Partial Java 11 sketch, after successful acquisition and launch: `actualDone` is a private, plain
`CompletableFuture<Result>` completed only after the protected operation's real cleanup, on success
or failure. `lease` is the acquired lease and `remainingNanos` comes from the existing deadline.
Neither `actualDone` nor the stage carrying release is exposed to caller mutation:

```java
CompletableFuture<Result> released =
    actualDone.whenComplete((value, failure) -> lease.close());
return released.copy().orTimeout(remainingNanos, TimeUnit.NANOSECONDS);
```

The non-async `whenComplete` is intentional: here it only returns a permit after cleanup has already
finished. Replacing it with `whenCompleteAsync(..., executor)` adds another admission point. If that
executor rejects the callback, the dependent future can fail without running `lease.close()`; silent
discard can leave both the lease and dependent future unsettled. A `try/catch` around registration
alone is insufficient because dispatch may occur later, when `actualDone` completes. Keep this small
release inline, or establish a completion-delivery and shutdown protocol with a tested fallback.
Non-async actions can run on the completing thread, so do not add blocking stream/client cleanup to
this callback. If real cleanup needs an executor, retain ownership until that cleanup actually runs
and finishes; a dispatch failure is not permission to return capacity early.

The copy protects the private lifecycle from observer mutation; it does not cancel the work.
If cancellation is required, invoke the client's cancellation protocol and retain the permit until
its documented termination/cleanup signal. Verify custom/client future semantics; copying an
arbitrary client future does not turn it into a cleanup signal. If no trustworthy terminal signal
exists, this sketch cannot establish a hard resource bound. Preserve that gap rather than releasing
on a timer. For streaming responses, apply the longer ownership interval below.

Check what the client's completion actually means. With Java `HttpClient` and
[`BodyHandlers.ofInputStream()`](<https://docs.oracle.com/en/java/javase/25/docs/api/java.net.http/java/net/http/HttpResponse.BodyHandlers.html#ofInputStream()>),
the response can be available before its body has fully arrived; the caller must obtain and close
the stream. If the protected unit is the whole streaming exchange, releasing from `sendAsync`'s
response-future callback is too early. Transfer the stream and lease to the body consumer and keep
the permit through body use and required close/cancellation cleanup. Cover read failure, an
abandoned response, and failure to hand ownership to the consumer. A synchronous `send` returning
a stream has the same lifetime issue; method return alone does not establish resource release.

## Weighted admission

Java `Semaphore.acquire(int)` can model coarse units such as memory MiB. Define units and round up
without arithmetic overflow; nonzero protected work must not round down to zero permits. Validate
the weight before converting to `int`; reject negative or over-capacity work rather than waiting
forever. Define whether genuinely zero-cost work is allowed. Acquire the whole weight in one call,
not a loop of single acquisitions: the bulk operation acquires atomically, while partial holdings
can prevent all contenders from obtaining their remainder. Large requests still interact with
fairness and head-of-line blocking.

For actual memory, validate weight estimates against retained/native allocation and concurrent
phases. A body that grows after admission breaks the bound. Reserve a known maximum up front, or
process bounded chunks whose memory is actually released before reserving the next chunk. Retaining
all earlier chunks defeats the bound. If holders all need extra weight before any can finish,
blocking top-ups can deadlock even with one shared semaphore. An immediate failed top-up should
reject/abort with cleanup, or use an explicit protocol that guarantees progress; do not release
memory permits while their memory remains retained.

## Attempts, retries and fan-out

Choose the nesting by the resource lifetime, not annotation/decorator order folklore. In conceptual
`Retry(ResourceGate(attempt))`, each attempt reacquires capacity and releases after its real cleanup;
backoff holds no attempt permit. `RequestGate(Retry(attempt))` instead bounds logical requests,
including backoff, and can deliberately protect their retained state. They solve different problems
and may coexist. Inspect framework/proxy ordering and instrument actual attempt entry/exit before
claiming that configuration implements either arrangement.

Parallel fan-out and hedged attempts must each acquire resource capacity, or consume an equivalent
reserved parent weight with a checked maximum. Never let a parent take the last permit and then wait
for a child that needs another permit from the same gate. A losing hedge keeps its charge until its
protected work ends; cancelling the observer is insufficient. If that work continues remotely after
local cleanup, include it as late-server exposure rather than claiming a server-side hard cap.

Treat local admission refusal separately from a downstream attempt failure. Blind immediate retry
just re-enters the saturated gate; a retry policy needs an explicit deadline/budget and a reason that
capacity may become available. Pass attempt scope, rejection type, cancellation behavior and the
remaining deadline to `distributed-systems` (Retries and backoff) for retry-safety/policy decisions. If unavailable, keep
admission failure explicit and preserve existing retry semantics until their safety is established.

## Hierarchical acquisition

When a request needs global, tenant and dependency permits:

1. define one global acquisition order;
2. use one shared remaining deadline, not a fresh timeout per gate;
3. release in reverse order;
4. avoid holding a scarce downstream connection while waiting for another gate;
5. record which gate rejected and how long preceding permits were held.

Independent code paths that acquire A→B and B→A can deadlock even though each semaphore allows more
than one permit.

Also count multiple simultaneous holdings from the **same** pool. With two connections and two
admitted operations, each can hold an outer connection while waiting for a second; consistent ordering
does not provide a free connection. A JDBC outer transaction can retain its connection while an
intercepted `REQUIRES_NEW` transaction borrows another. Inspect actual transaction/resource behavior,
maximum nesting depth, fan-out and all pool users; method-call depth alone is not a connection count.

When the whole nested operation needs capacity, admit it before the first borrow and hold that
admission through outer cleanup. Options include limiting the number of outer operations with proven
headroom for their inner acquisitions, or atomically reserving a known maximum weight before any
resource is taken. An extra gate reached only after all outer connections are occupied cannot restore
progress. Deadlines bound waiting and enable abort/cleanup; they do not create capacity or establish
useful progress. Do not release the outer lease while its connection remains held, change transaction
semantics, or enlarge the pool beyond the database's measured envelope merely to suppress the symptom.
Route pool sizing and database-specific evidence to `database-performance` (Connection pools); retain the local
admission/ownership analysis here.

## Partition design

| Shape                                      | Benefit                                      | Failure/cost                                         |
| ------------------------------------------ | -------------------------------------------- | ---------------------------------------------------- |
| fixed per dependency                       | clear failure isolation                      | idle capacity cannot serve another dependency        |
| dedicated major tenants + shared long tail | bounded state and important-tenant isolation | classification/config lifecycle                      |
| hashed cells                               | bounded cardinality                          | unrelated tenants collide                            |
| fixed shares + shared reserve              | better utilization                           | borrowing policy can recreate starvation             |
| priority queues before gate                | service differentiation                      | starvation, cancellation and queue memory complexity |

Fairness must be tested with adversarial service-time variance. Report wait/hold distributions per
partition and total useful utilization, not only rejection counts.

A bounded map is not enough: removing tenant A's gate while a lease remains open, then creating a
fresh gate for A, grants a second allocation. Retire a gate only through a protocol that coordinates
lookup/acquisition with its holders and waiters; a momentary idle/queue-size check is not sufficient.
Test removal and reactivation while old work or an admission attempt still holds the old identity.

## Tests

- action throws before/after provider acquisition;
- interruption while waiting and after acquiring;
- double close and forgotten close detection;
- zero/negative/overflowing duration and weight greater than capacity;
- nonzero work rounding to zero, weight-conversion overflow, and contenders retaining partial
  weights while each requests more; verify rejection/cleanup or a progress-preserving alternative;
- executor workers and queue saturated: rejection must not run extra protected work on callers;
  submitted async launch tasks must not be mistaken for completed resource operations;
- acquisition before submission followed by rejection, pre-start cancellation or `shutdownNow()`:
  reclaim never-started leases and settle callers; a discarded task's body must not be required;
- cancellation racing with start, including a running task that ignores interruption: never admit
  replacement resource use before actual cleanup; releasing from `FutureTask.done()` is a negative
  control, not a valid fix for pre-start leaks;
- retry backoff versus ingress lifetime, parallel hedges/fan-out, and a late cancelled loser:
  reconcile resource-attempt occupancy separately from logical-request occupancy;
- slow dependency and caller timeout with residual provider work;
- timeout or cancellation of an observer while a controlled operation remains open: no new admission
  until real cleanup; use a same-future timeout as a negative control for early release;
- release callback registered before and after operation completion, with an executor that rejects
  or silently discards: expose skipped release; verify the chosen cleanup path conserves capacity;
- distinct callers/client instances reaching one resource: a fresh limiter per caller must fail the
  shared-cap check, while intentionally partitioned allocations are checked against their sum;
- response future completes while its streaming body remains active: retain the permit through
  body use/cleanup, including failed consumption or ownership handoff;
- admission waits on the executor needed for release: expose stalled completion, then verify the
  chosen immediate/async admission policy preserves progress and bounds waiting work;
- all outer operations hold a pooled resource before requesting another: expose exhausted inner
  admission, then verify admission before the first borrow allows progress and recovers all capacity;
- replica overlap and another client consuming the same dependency;
- tenant skew, reserve exhaustion and high partition churn;
- limit decrease while more work is already in flight: no early release, and no new admissions
  until the chosen draining policy permits them; the fixed wrapper above does not implement resizing.

## References

- [Java 11 `ExecutorService`](https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/util/concurrent/ExecutorService.html)
  and [rejected-task policies](https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.html):
  queued tasks returned by `shutdownNow()` never commenced; rejection/discard needs explicit ownership.
- [Java 11 `CallerRunsPolicy`](https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.CallerRunsPolicy.html):
  shutdown discards rather than running or throwing.
- [Java 11 `Future`](https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/util/concurrent/Future.html)
  and [`FutureTask.done()`](https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/util/concurrent/FutureTask.html):
  cancellation can mark a running task done without establishing resource cleanup.
- [Java 11 `CompletableFuture`](https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/util/concurrent/CompletableFuture.html)
  — mutating timeout methods, cancellation semantics and defensive copying; a completion state alone
  does not identify the protected resource's lifetime.
- [OpenJDK 11.0.26+4 `CompletableFuture` implementation](https://github.com/openjdk/jdk11u/blob/jdk-11.0.26%2B4/src/java.base/share/classes/java/util/concurrent/CompletableFuture.java)
  — `UniCompletion.claim`, `uniWhenComplete` and `uniWhenCompleteStage` show callback dispatch and
  rejection handling; verify other stage implementations separately.
- [Spring Framework 5.3.39 transaction propagation](https://docs.spring.io/spring-framework/docs/5.3.39/reference/html/data-access.html#tx-propagation-requires_new)
  — `tx-propagation-requires_new` explains retained outer resources and inner connection-pool
  exhaustion. This is a conditional JDBC example, not a required framework or upgrade.
- [Java 11 `Semaphore`](https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/util/concurrent/Semaphore.html)
  — timed fairness, ownership and atomic multi-permit acquisition on the example's baseline.
- [Java 25 `Semaphore`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Semaphore.html)
- [Java 25 `Duration`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/time/Duration.html)
- [Java 25 virtual threads: do not pool to limit concurrency](https://docs.oracle.com/en/java/javase/25/core/virtual-threads.html#GUID-704A6A35-6A18-47C9-A272-1A3BC4972391)
