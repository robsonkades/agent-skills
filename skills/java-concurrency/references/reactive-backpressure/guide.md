# Enforce demand and bounded retention

Use for Flow, demand, buffering, fan-out and producer/consumer imbalance. Mark the unit at every
boundary. An item, batch, byte buffer, queued task and live downstream request can each have a
different lifetime and limit.

## Trace one credit

1. Record who requests, who emits, where items wait, when business work finishes and who releases
   resources. Count deliveries against cumulative demand per subscription. Treat Long.MAX_VALUE
   demand as effectively unbounded. Never infer available memory from requested count.
2. For a pull-capable producer request an initial finite window. Replenish only after the protected
   work releases capacity. Replenishing on submission to another executor can create an unbounded
   task queue while technically obeying demand.
3. If request can trigger synchronous delivery, update accounting before requesting. Serialize
   demand changes, avoid recursive stack growth, handle reentry and defer external calls until
   internal state is consistent. Protect shared counters across asynchronous completions.
4. Bound subscriber count, active keys, pending timers, batch size, per-inner prefetch, outstanding
   calls and bytes. Account for fan-out multiplication. A group waiting for a subscriber can
   prevent other groups from draining. Prove at least one progress path.
5. At stop, stop new demand and handle in-flight deliveries, queued outcomes and abandoned payloads.
   A source can signal completion before dispatched work finishes. Await the owned consumers or
   transfer them to a bounded supervisor before reporting completion.

## Select an explicit overflow outcome

| Source and contract                   | Policy                                                    | Verify                                                           |
| ------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------- |
| Can pause or pull                     | Propagate demand to the actual producer                   | Outstanding work and bytes plateau under sustained delay         |
| Burst with known upper envelope       | Finite buffer with age and overflow rule                  | Measured drain time and retained bytes                           |
| Replaceable updates                   | Coalesce or drop only under explicit loss semantics       | Count losses, preserve required order, dispose replaced payloads |
| Loss forbidden, producer cannot pause | Reject visibly or use an existing bounded durable handoff | No silent discard and no unlimited backlog                       |
| Many subscribers                      | Specify independent versus slowest-subscriber pressure    | One stalled subscriber cannot consume unbounded shared memory    |

## Check the protocol

For a custom publisher enforce serialized subscriber signals, positive request accounting with
overflow protection, exactly one terminal outcome and no post-terminal delivery. An active
subscription receiving a nonpositive request must report IllegalArgumentException. Make cancellation
idempotent. Tolerate in-flight signals after cancellation and release their resources. Define
ownership on delivery refusal, cancellation before consumption and partial downstream failure.

Test zero demand, one credit, a fast producer, nonpositive demand, cancellation during delivery,
a stalled consumer, executor rejection and retained buffers after shutdown. Assert useful
deliveries, bounded live work, no lost required item and one release per discarded ownership claim.
Report where pressure stops and which mechanism limits work beyond that point.

See [Flow.Subscription](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/Flow.Subscription.html).
