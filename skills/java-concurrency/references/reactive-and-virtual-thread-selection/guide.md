# Decide between a blocking lifetime and a demand protocol

Use when choosing between reactive and virtual-thread execution. Trace one unit from producer
to final consumption. Identify who can slow the producer, what is retained while waiting, and
whether the result is one value, a bounded group or a continuing sequence.

| Workload                                          | Prefer                                                                                  | Reject the choice if                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Dependent finite request with blocking clients    | Direct calls, virtual thread per admitted request when waiting concurrency justifies it | Thread affinity or provider behavior conflicts with the model              |
| Independent bounded values with common owner      | Owned batch or approved structured scope                                                | A child must outlive the request or work cannot be cancelled or supervised |
| Existing callback graph                           | Preserve completion stages with named placement and ownership                           | The graph exists only to make sequential code look asynchronous            |
| Continuing source with variable consumer capacity | Pull or demand propagated to the real source                                            | A hot producer ignores demand without a finite overflow policy             |
| Time windows, grouping or independent subscribers | Keep an existing bounded stream protocol                                                | Arbitrary key count, retained windows or slow consumers are unbounded      |
| CPU-heavy transformation                          | Bounded CPU stage in either model                                                       | The design relies on scheduler choice for capacity                         |

## Preserve the actual contract

1. Write down each limit in the old design, including prefetch, requests per subscription,
   outstanding client calls, retained bytes, timer count and per-key state. Map each to a new
   enforceable boundary. A cheaper waiting thread cannot replace producer feedback.
2. If bridging a stream into one result, define the maximum item and byte count, first/last/empty
   semantics, deadline and cancellation of the remaining subscription. Never collect an open-ended
   stream into memory. Never wait synchronously on its required event loop.
3. If bridging a blocking client into a stream, delay launch until admitted. Track its actual
   lifetime, including cancellation after dispatch. Bound execution and backlog independently.
   Do not block an event loop or assume a subscription cancel interrupts the supplier.
4. Preserve working systems when a rewrite lacks demonstrated benefit. Delegate Spring WebFlux,
   servlet, scheduler configuration and operator wiring to the framework layer. Keep demand,
   blocking and ownership analysis here.

## Verify

Slow one consumer while holding the others at baseline. Check backlog, drops by policy, useful
throughput, cancellation-to-release latency and ownership of discarded elements. Compare equal
arrival and failure conditions. If the producer cannot be paused, demonstrate the overload
outcome. Report the selected model, the deciding observation and the contract a migration
must preserve.
