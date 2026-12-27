# Bound work at the resource that saturates

Record arrival rate and burst shape, in-flight requests, latency distribution, errors,
CPU including container quota, allocation/GC, blocking durations and downstream saturation.
Inspect the actual Boot/Java/Tomcat versions and executor customizations. For each relevant
pool, measure active/idle/pending work, acquisition time and resource hold time. Include all
replicas and background jobs in the database's global connection budget.

| Evidence                                                         | Candidate decision                                                               | Condition that changes it                                                                             |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Many independent blocking waits, CPU headroom, worker scarcity   | Trial virtual request threads on a supported JDK, retaining downstream admission | Database/network already saturated: reduce work or bound admission before increasing waiting requests |
| CPU quota saturated, hashing/serialization/compression dominates | Bound CPU parallelism, reduce work or add justified capacity                     | If evidence instead shows blocking/worker starvation, revisit executor choice                         |
| Hikari waiting, database healthy and global capacity available   | Investigate hold time/transactions and cautiously test a pool adjustment         | Slow SQL/locks or global connection exhaustion: a larger pool can amplify pressure                    |
| Queue grows while completions plateau                            | Bound admitted work and reject/degrade within the contract                       | Brief tolerable bursts with spare downstream capacity may justify a measured small buffer             |
| Idle-to-burst acquisition dominates                              | Compare maintained idle capacity against connection cost and deployment budget   | Steady traffic or expensive idle connections can favor another minimum-idle policy                    |

Do not pool virtual threads to enforce a concurrency ceiling: use a bounded semaphore,
bulkhead or admission policy around the resource. Bound the wait to obtain that permit,
release it when the protected work actually ends, and decide rejection behavior. Thousands
of cheap waiting threads still retain request objects, deadlines and downstream demand.
Virtual threads do not increase CPU cores, connection capacity or lock throughput.

## If exposure or quotas change

Identify the consumer, trusted quota key, replica topology, burst, time window, enforcement
point and outage policy. Confirm gateway coverage including bypass paths before adding a
second limiter. Bound state cardinality. Distinguish caller-rate rejection from shared
saturation. Verify allowed traffic, the first rejected operation, absence of effects,
recovery, independent tenants and cross-replica behavior when promised.

## Choose the MVC execution boundary

| Where the result comes from                                                 | Appropriate MVC mechanism                                                   | Ownership to verify                                                                             |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Ordinary work completed within the request's existing budget                | Direct DTO/`ResponseEntity` return                                          | Request execution and downstream limits remain adequate, including with virtual request threads |
| Work deliberately submitted to MVC's executor while the response stays open | `Callable`; `WebAsyncTask` when a per-request timeout or executor is needed | Actual executor, queue/admission, rejection and worker cleanup                                  |
| An existing callback/event producer supplies the result later               | `DeferredResult`                                                            | Application owns producer registration, cancellation and removal of expired requests            |

In Boot **4.1.1**, MVC's auto-configured executor integration uses an `AsyncTaskExecutor`
named `applicationTaskExecutor`. An unrelated `Executor` bean can make Boot's default back
off without becoming MVC's executor. Inspect bean selection, `configureAsyncSupport` and
per-request overrides before tuning `spring.task.execution.*`; an `@Async` executor or
Tomcat worker setting does not prove which executor runs a `Callable`.

If worker work needs a transaction, enter the existing transactional service through its
Spring proxy on that worker thread, or retain an established programmatic boundary. A
thread-bound `PlatformTransactionManager` transaction on the controller's initial call
does not follow the returned task. Do not copy transaction/connection ThreadLocals to
simulate propagation. Pass the needed input explicitly and test the actual worker-side
transaction and rollback with the persistence owner.

## Match the knob to the mechanism

- `spring.threads.virtual.enabled` is a Boot integration switch on compatible Java; inspect
  which executors it actually supplies. Custom executors may change that composition.
- With virtual threads enabled, Boot's `server.tomcat.threads.max` and `min-spare` do not
  control virtual workers. With platform threads, sizing remains workload/queue dependent.
- Tomcat `max-connections` is about connections, `accept-count` about the connector's listen
  backlog; neither is a database bulkhead. HTTP/2 multiplexing further separates connection
  count from concurrent operations. Inspect the exact connector/protocol semantics.
- A JDBC pool and outbound HTTP connection pool own different resources. Size them using
  measured resource occupancy and backend limits, not the servlet thread count. A connection
  pool wait timeout is not a query timeout or request deadline.
- Compression trades bytes for CPU; test representative payload sizes and compressibility.
  HTTP/2 requires checking the full client/proxy/server path, not just setting a property.

## Time budget and terminal paths

Separate request-header/body reads, idle keep-alive, Servlet async timeout, permit wait,
connection acquisition, connect/read to downstream, query/lock and end-to-end deadline.
Document units, when the timer starts, what gets cancelled and what can continue running.
Tomcat connection timeout is not a universal maximum request execution duration.

Propagate remaining budget rather than granting a fresh full timeout at every nested call.
Avoid an automatic retry when time has already expired; classify idempotency and failure
before retrying. On timeout/disconnect/shutdown, request cancellation through the owner and
clean up registrations and resources through their supported lifecycle. A timeout response
or a cancelled `Future` does not prove that an in-progress call has stopped or a write rolled
back. A task that ignores interruption can continue consuming a connection and performing
side effects after the response is complete.

Keep a resource-concurrency permit until that resource use actually ends, normally in the
worker's `finally`; releasing it merely because the HTTP request expired can admit more work
than the bound allows. If a permit was acquired before submission, handle rejection or
cancellation before start too, with a single owner so cleanup cannot leak or double-release it.
Do not return a still-used connection to its pool from a timeout callback.

For `DeferredResult`, register timeout/error/completion cleanup for the producer or listener
that the application owns. Setting a timeout/error result does not cancel that producer.
Check the boolean from `setResult`/`setErrorResult`: a late result can lose to completion or
expiration. Dispose any resources owned by a discarded result and make cleanup idempotent.
Use controlled latches/callbacks to test success versus timeout races and a producer that
ignores cancellation. Assert the final response separately from worker termination and permit
count; record any late side effects instead of claiming cancellation undid them. Use a real
server for container timeout/disconnect claims. Existing Customer tests do not establish
these producer-lifecycle guarantees.

Check graceful shutdown against ingress draining and the actual long-running request types.
Virtual threads are daemon threads; use Boot keep-alive only when needed to keep a process
alive for its lifecycle, not as a capacity setting.

Verify changes with representative load including saturation/recovery and the same workload
and environment before/after. Observe p95/p99, completions, errors, queueing and resource cost;
do not claim scalability from a faster single request. Keep a working setup if no evidence
supports a bottleneck or contract violation.

For uploads bound file, request, part count, headers and temporary storage. Check cleanup
on disconnect. For streaming, verify backpressure or bounded buffering, slow readers and
failure after headers. Never convert a committed response into a second error body.

Check [Boot task execution](https://docs.spring.io/spring-boot/reference/features/task-execution-and-scheduling.html)
and [MVC async processing](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-async.html).
