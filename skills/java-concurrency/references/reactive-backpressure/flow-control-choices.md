# Choosing where and how to control flow

## Concurrency versus flow control

| Question                                                      | Axis         | What answers it                                                          | What happens if it is ignored                                                                        |
| ------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Does a blocking call occupy a scarce carrier/platform thread? | Concurrency  | Virtual threads can unmount; non-blocking I/O is another option          | Waiting may constrain throughput; verify actual carrier/resource occupancy                           |
| How many work items/bytes may remain pending?                 | Flow control | Reactive backpressure or explicit bounded admission/queues               | Sustained retained input above departures can grow backlog; finite bursts may drain                  |
| Is the producer structurally faster than the consumer?        | Flow control | Nothing about the concurrency model decides this — it is rate arithmetic | The mismatch simply migrates from "explicit buffer full" to "implicit queue of suspended tasks full" |
| Must an I/O task wait without occupying a whole OS thread?    | Concurrency  | Virtual threads or non-blocking I/O, subject to the deployed stack       | Check actual blocking paths and resource bounds before choosing a model                              |

Much of Project Reactor's historical justification — do not block an expensive platform
thread while waiting on I/O — lost force as a standalone argument once virtual threads made
a blocked thread cheap (JEP 444, final in JDK 21) and JEP 491 (JDK 24) removed ordinary
`synchronized` pinning with default HotSpot locking. Version alone is insufficient: on
HotSpot 25.0.3+9, the deprecated `-XX:LockingMode=1` retains monitor pinning. Inspect effective
flags and actual carrier evidence before ruling it out or changing the concurrency model.
Native/foreign blocking and particular I/O paths can still occupy carriers; do not assume
every wait unmounts. What did
**not** lose force is real backpressure: a producer
structurally faster than its consumer. That was never about the cost of a thread.

## The three conditions

These signals make reactive backpressure progressively more valuable; they need not all hold:

1. **Sustained rate mismatch** — the producer generates items faster than the consumer
   processes them, persistently under normal load, not as an occasional burst a small buffer
   absorbs.
2. **End-to-end propagation** — flow control must cross a process or protocol boundary, for
   example a slow HTTP/2 client that must actually slow the server's reads from the database,
   not merely the response write.
3. **Multiple stages at different rates** — parse, enrich, validate, persist, each with its
   own sustainable rate, where the bottleneck can move between stages as load changes.

With none present — a parallel fan-out with an aggregated response, a simple request/response
endpoint, an isolated I/O task — thread-per-request is often simpler, subject to the team's
existing stack and migration cost.

## Scenario comparison

| Scenario                                                                     | Candidate choice                                                                    | What to verify                                                                                                 |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Fan-out of three downstream HTTP calls, simple aggregation, no rate mismatch | Existing async/reactive composition or supported thread-per-task orchestration      | Lifetime, failure/cancellation and resource admission; no automatic migration                                  |
| Kafka topic at 200K msg/s with a handler sustaining 20K msg/s                | Partition/scale consumers or reduce ingress; pause/resume only bounds local intake  | A persistent 10× deficit cannot be repaired by a client API; broker lag and retention become the durable queue |
| Simple REST endpoint, 1:1 request/response, no streaming                     | Existing supported stack or virtual threads for suitable blocking I/O               | Actual blocking/carrier behavior, retained request state and downstream capacity                               |
| Streaming export to a slow client                                            | Streaming driver/transport with verified demand propagation; reactive is one option | Test that slow writes bound database fetching; HTTP/2 or limitRate alone does not establish the link           |
| Parallel calls with timeout and partial-failure tolerance                    | Existing combinators or supported task-lifetime orchestration                       | Deadline, partial-result and actual cancellation semantics                                                     |
| Multi-stage pipeline with different per-stage rates (parse, enrich, persist) | Reactive demand or explicit bounded stage admission/queues                          | Propagation, per-stage budgets and cleanup; operator demand is not the only flow-control mechanism             |

Virtual threads require Java 21+; structured concurrency is a separate, version-sensitive
API (still preview in JDK 25), not a prerequisite for every fan-out. Keep an adequate existing
stack and apply the project's compatibility contract before choosing either.

## Overflow strategies

| Strategy                                       | Real operator                                                                   | Behaviour on overflow                                                                 | When to use                                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Unbounded buffer                               | `onBackpressureBuffer()` (no arguments)                                         | Operator supplies no item-count ceiling                                               | Only with a proven external finite item/byte envelope, including subscriber multiplicity and failure paths |
| Bounded buffer, overflow is an error (default) | `onBackpressureBuffer(int maxSize, Consumer<? super T> onOverflow)`             | Calls overflow callback, cancels upstream; error follows buffered drain               | Fail with an explicit recovery contract; error alone does not preserve data                                |
| Bounded buffer, drop the newest                | `onBackpressureBuffer(maxSize, onOverflow, BufferOverflowStrategy.DROP_LATEST)` | Keeps the older items; discards the arrival; the sequence **continues**               | Series where old items still matter and a passing spike can lose only its edge                             |
| Bounded buffer, drop the oldest                | `onBackpressureBuffer(maxSize, onOverflow, BufferOverflowStrategy.DROP_OLDEST)` | Evicts the oldest buffered item to make room; the sequence **continues**              | Queues where the newest item matters but a small window of context is still worth keeping                  |
| Pure drop, no buffer                           | `onBackpressureDrop()` / `onBackpressureDrop(Consumer<? super T>)`              | Any item emitted with no pending demand is discarded immediately; nothing accumulates | Telemetry and logs where losing individual items is acceptable                                             |
| Keep only the latest                           | `onBackpressureLatest()`                                                        | A single slot; the newest item overwrites the previous unconsumed one                 | Gauges and dashboards — the current value matters, the intermediate history does not                       |
| Fail immediately                               | `onBackpressureError()`                                                         | No pending downstream demand causes an overflow error                                 | Reject local overload explicitly; this operator requested unbounded upstream demand                        |

Do not infer drop-and-continue from the two-argument `onBackpressureBuffer(maxSize, onOverflow)`:
without an explicit strategy it notifies and errors after draining queued values in 3.7.5.
That form is appropriate when its cancellation, drain and recovery behavior matches the contract.
These overflow operators request unbounded demand upstream and implement a local policy;
overflow is not by itself evidence that the source violated Reactive Streams. Failing loudly
does not preserve records unless the source/consumer has a durable retry or acknowledgement
contract. `limitRate` batches upstream requests; it is not a requests-per-second limiter or
proof that an HTTP driver's flow control reaches the database cursor.

Operator order matters. In `source.limitRate(32).onBackpressureBuffer()`, the buffer's
unbounded request is split into batches that replenish as the buffer receives values; a
slow final subscriber does not bound that buffer. Moving `limitRate` after the buffer does
not undo the buffer's unbounded upstream request either. For a demand-aware source, keep
the demand path intact when no decoupling buffer is needed. Observe requests and retained
items on both sides with zero downstream demand; a small request batch is not a backlog bound.

## Adapting callback sources

For Reactor 3.7.5, `Flux.create(callback)` defaults to `FluxSink.OverflowStrategy.BUFFER`,
which can accumulate without an item limit when the producer outpaces demand. Choose an
explicit loss/error policy only when the data contract permits it, or connect demand to an
actual pause/poll/request API. `ERROR` is a subscription failure, not durable delivery;
`IGNORE` bypasses demand and is not a bounded-admission solution.

Use `create` for callbacks that may emit concurrently; `push` requires only one producer
thread to invoke signals at a time. Their `onRequest` contracts differ: `create` can notify
downstream demand increments (concurrent requests may be accumulated); `push` invokes this
callback with `Long.MAX_VALUE`. Do not use `onRequest` on a `push` sink to drive demand-sized reads.
For a pullable source, adapt via `create` and issue work only within the real request and
resource budget; an observation from `requestedFromDownstream()` alone is not a reservation
between competing producers. For an unpausable source, preserve the explicit overflow or
durable-transfer decision rather than pretending the wrapper slows it down.

Own each subscription's listener registration. `FluxSink.onDispose` handles completion,
error and cancellation; `onCancel` is for cancellation-specific action and runs before
disposal on that path. Arrange deregistration/cleanup once, including races during setup;
check how late callbacks release their values using the discard policy below. Test zero
demand, controlled requests and each terminal/cancel path with the actual callback API.

## Shared sinks and a slow subscriber

For manual fan-out, inspect the actual `Sinks.Many` factory, emission method/result handling
and each consumer's demand. In Reactor 3.7.5, these direct multicast variants behave differently
when one subscribed consumer has demand and another has zero demand, without cancellation races:

| Factory after `Sinks.many().multicast()` | `tryEmitNext(value)` outcome | Consumer observation                              |
| ---------------------------------------- | ---------------------------- | ------------------------------------------------- |
| `directBestEffort()`                     | `OK`                         | Only the consumer with demand receives this value |
| `directAllOrNothing()`                   | `FAIL_OVERFLOW`              | Neither consumer receives this value              |

Both direct variants have no replay: requesting later does not recover that missed value.
With subscribers but no demand anywhere, both return `FAIL_OVERFLOW`; with no subscribers,
both return `FAIL_ZERO_SUBSCRIBER`. Handle the result according to the producer's ownership
and loss contract. Ignoring a failure does not retain or retry the value. `EmitResult.OK`
describes emission state, not completed processing or durable acceptance; cancellation can
also race with emission. All-or-nothing demand gating is not a transactional broadcast.

The emission API matters too. A rejected `tryEmitNext` reports failure without itself
terminating these sinks. In this version, `emitNext(value, FAIL_FAST)` on overflow instead
signals an overflow error and terminates the sink. Distinguish capacity failure from producer
contention (`FAIL_NON_SERIALIZED`); an unbounded retry loop can move overload to the producer.

Keep best-effort fan-out when independent consumers may miss intermediate updates. If every
consumer needs every record, changing the method name is insufficient: connect admission to
the producer and choose bounded retention or durable replay with explicit consumer progress.
A multicast buffering sink follows the lowest demand; its capacity and failure/last-cancel
policy still need inspection. Per-consumer buffers isolate slow consumers only within their
individual and aggregate byte budgets; unbounded replay is not a capacity plan.

Verify with two controlled subscribers: give demand only to one, emit an identified value,
then request on the other and emit a second value. Assert each received sequence and emission
result, not just the producer's success count. Include zero demand and no subscribers, and
check the chosen failure API and cancellation policy separately.

## Prefetch and concurrency limits

Count demand in the element type at each boundary. With exact `buffer(100)`, a downstream
`request(2)` requests two lists and is reshaped into a request for 200 source elements,
before accounting for other operators. A queue of lists must be budgeted in retained
records and bytes, not just list count. Overlapping, timed or boundary-driven buffers have
different retention/request behavior; inspect the actual overload rather than extending
this exact-size calculation to all batching operators.

```java
// publishOn takes a prefetch — default Queues.SMALL_BUFFER_SIZE (256)
Flux.range(1, 1_000_000)
    .publishOn(Schedulers.parallel(), 64)   // smaller buffer, more handoffs
    .subscribe();

// flatMap takes maxConcurrency (default 256) and a per-inner-source prefetch (default 32)
Flux.range(1, 100)
    .flatMap(n -> remoteCall(n),
             16,   // at most 16 active inner subscriptions per outer subscription
             1)    // prefetch from EACH inner publisher, not the outer source
    .subscribe();
```

`remoteCall` must create lazy work whose lifetime is represented by the inner publisher.
An already-running future, eager call or detached task can escape this bound. Two outer
subscriptions each allow 16 inners; a shared dependency may require a separate global bulkhead.
Budget outer requests, per-inner prefetch, publishOn queues, payload bytes, client buffers and
scheduler queues separately. Replacing `flatMap` must preserve the required admission scope.

`groupBy` adds another progress constraint: groups are live publishers and must be consumed.
When more groups exist than the consuming `flatMap` can subscribe to, unconsumed groups can
fill the upstream prefetch budget while active groups wait for source completion. Neither
side can advance; this can happen even with a finite source. Inspect key cardinality, group
lifetime, prefetch and consumption order together; low concurrency is not automatically a
safe bound at this level.

If the finite group count fits the resource budget, subscribing to all groups concurrently
is one option; bound expensive per-item operations separately. For an unbounded key space,
consider bounded partitions or another topology only if it preserves required per-key
ordering and aggregation semantics. Raising concurrency or adding an unbounded buffer does
not establish a resource bound. Test more interleaved keys than active group subscriptions,
not only a small or conveniently ordered fixture; use a deadline and cancellation so a
progress failure cannot hang the test suite.

For a blocking operation, defer invocation itself:

```java
// Partial: blockingCall returns a value; errors flow through the Mono.
Mono.fromCallable(() -> blockingCall())
    .subscribeOn(Schedulers.boundedElastic());
```

`Mono.just(blockingCall())` calls it before the scheduler can intervene. Bounded elastic
offloads blocking but its shared task queue is not the application's admission budget.
Cancellation may request interruption without stopping the underlying call: releasing a
permit merely on reactive cancellation can admit replacement work while the old work runs.
Release resources according to actual ownership and termination, not just observer completion.

The only two properties `reactor.util.concurrent.Queues` exposes:

```java
System.setProperty("reactor.bufferSize.small", "256"); // Queues.SMALL_BUFFER_SIZE
System.setProperty("reactor.bufferSize.x", "32");      // Queues.XS_BUFFER_SIZE
```

There is no `reactor.bufferSize.large` in Reactor 3.7.5; it is not read, and
it fails silently in this version. Defaults are captured when `Queues` initializes, so prefer
explicit operator arguments; setting a property later may not change initialized defaults.

## Reactive Streams, the parts that constrain a design

| Interface        | Methods                                          | Normative rules                     |
| ---------------- | ------------------------------------------------ | ----------------------------------- |
| `Publisher<T>`   | `subscribe(Subscriber<? super T>)`               | produces signals under the protocol |
| `Subscriber<T>`  | `onSubscribe`, `onNext`, `onError`, `onComplete` | consumes serialized signals         |
| `Subscription`   | `request(long n)`, `cancel()`                    | controls demand and cancellation    |
| `Processor<T,R>` | `Publisher<R>` plus `Subscriber<T>`              | obeys both sides                    |

- Cumulative `onNext` count must not exceed cumulative positive requested demand per subscription.
  Outstanding demand is requested minus delivered, not buffered items or active business work.
- The valid sequence is `onSubscribe`, zero or more `onNext`, then at most one `onError` or
  `onComplete`. The terminal signals are mutually exclusive and need no item demand.
- Calls to one subscriber must be serialised — a custom operator has to guarantee this itself.
- Requests add up. Reactive Streams permits treating demand at `Long.MAX_VALUE` as effectively
  unbounded; Reactor 3.7.5 adopts this convention and caps additions there. Do not require every
  compliant publisher to stop counting at that point. Another resource admission limit may remain.
- Nonpositive requests on an active subscription must signal `IllegalArgumentException` under
  the Reactive Streams contract; verify custom publishers/adapters with the relevant TCK.
- `cancel()` must be idempotent and eventually stop signaling; already in-flight signals may
  race with it. It need not emit a terminal signal and does not prove external work stopped.

## Discard and resource ownership

For pooled buffers or other owned resources, distinguish consumed, overflowed, queued then
cancelled, and late signals. Use the operator's documented discard support and place
`doOnDiscard(type, cleanup)` downstream of the operators it must cover. Local overflow
callbacks and discard cleanup can both see the same item: make cleanup idempotent or assign
one release owner, and avoid releasing a value still used by another consumer. Use `using`/
`usingWhen` where subscription-scoped resource acquisition/cleanup fits; asynchronous cleanup
must itself be observed. A global dropped-signal hook is not a universal resource finalizer.

For a changed demand/ownership boundary, select checks with zero/one-item demand, a full buffer, cancellation with buffered owned values,
two simultaneous subscriptions and work that ignores interruption. Assert counts/bytes and
exactly the intended release ownership, not merely eventual reactive completion.

For batching changes, start with controlled downstream demand and observe requests before
and after the operator: exact `buffer(100)` with a total request of two lists should request
200 source elements when no other operator reshapes demand. Repeat with `buffer(1)` to
distinguish list count from record count. For grouping, compare a finite many-key source
whose groups await completion with a known two-key source consumed concurrently; retain the
ordering/loss contract while testing any proposed fix. These are test recipes, not recorded runs.

## When retained input outpaces departures

If admitted arrivals remain above actual departures for long enough, a finite buffer fills.
Account for bytes, queued and executing work, cancellation and other disposal at that boundary:

1. **Unbounded buffer** — retained inventory can grow with the accumulated deficit. Roughly
   linear retained-byte growth additionally assumes roughly stable rates and retained bytes
   per item; heap occupancy also includes other objects and GC behavior. A finite envelope
   or burst that drains has a different outcome.
2. **Bounded buffer with an overflow policy** — drop/replace can continue with measurable
   loss; an error policy instead terminates this subscription according to its drain policy.
3. **Admission control at the source** — a `request(n)` the publisher honours, a consumer
   `pause()`, a semaphore acquired before dispatch. Effective `λ` is forced towards `μ`, and
   the producer waits rather than the consumer drowning.

Admission can bound local in-memory backlog while preserving work from a source that can
actually defer production. For externally paced arrivals, explain what happens before admission:
waiting, rejection/drop or durable retention. No finite resource preserves an indefinitely
growing excess of offered work. A durable queue moves the backlog to bounded storage and makes
retention/replay/recovery explicit. Preserve the required bounds during a refactor; admission
itself needs bounded waiters/deadlines, not an unbounded queue of waiting producer tasks.

## Sources

- [HotSpot 25.0.3+9 continuation implementation](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/runtime/continuationFreezeThaw.cpp) and [locking defaults](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/runtime/globals.hpp) — legacy locking retains the monitor-pinning path; lightweight locking is the default.
- [Reactive Streams JVM 1.0.4 rules](https://github.com/reactive-streams/reactive-streams-jvm/blob/v1.0.4/README.md)
- [Reactor 3.7.5 Flux API](https://projectreactor.io/docs/core/3.7.5/api/reactor/core/publisher/Flux.html) — demand, prefetch and discard support.
- [Reactor 3.7.5 bounded-buffer implementation](https://github.com/reactor/reactor-core/blob/v3.7.5/reactor-core/src/main/java/reactor/core/publisher/FluxOnBackpressureBuffer.java)
- [Reactor 3.7.5 demand reshaping](https://github.com/reactor/reactor-core/blob/v3.7.5/docs/modules/ROOT/pages/subscribe-backpressure.adoc) — exact buffers change the unit of requested demand.
- [Reactor 3.7.5 batching and grouping](https://github.com/reactor/reactor-core/blob/v3.7.5/docs/modules/ROOT/pages/advancedFeatures/advanced-three-sorts-batching.adoc) — group consumption, key cardinality and prefetch can form a progress cycle.
- [Reactor 3.7.5 callback-source guide](https://github.com/reactor/reactor-core/blob/v3.7.5/docs/modules/ROOT/pages/producing.adoc) — source overflow defaults and producer concurrency.
- [Reactor 3.7.5 FluxSink contract](https://github.com/reactor/reactor-core/blob/v3.7.5/reactor-core/src/main/java/reactor/core/publisher/FluxSink.java) — `create` versus `push` request callbacks and disposal hooks.
- [Reactor 3.7.5 sink choices](https://github.com/reactor/reactor-core/blob/v3.7.5/docs/modules/ROOT/pages/processors.adoc) — multicast slow-consumer policies, buffering and replay.
- [Reactor 3.7.5 Sinks contract](https://github.com/reactor/reactor-core/blob/v3.7.5/reactor-core/src/main/java/reactor/core/publisher/Sinks.java) — emission results do not guarantee consumption; direct multicast and buffered demand contracts.
- [Reactor 3.7.5 direct multicast implementation](https://github.com/reactor/reactor-core/blob/v3.7.5/reactor-core/src/main/java/reactor/core/publisher/SinkManyBestEffort.java) — demand gating and `tryEmitNext` outcomes.
- [Reactor 3.7.5 emission failure handling](https://github.com/reactor/reactor-core/blob/v3.7.5/reactor-core/src/main/java/reactor/core/publisher/InternalManySink.java) — overflow and serialization failure differ between emission APIs.
