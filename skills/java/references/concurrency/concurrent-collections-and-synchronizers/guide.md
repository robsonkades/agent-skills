# Select a collection or coordination primitive

Use for shared maps, counters, bounded handoff, permits or waiting parties. State the atomic unit,
order, capacity, expiry, wait policy and who owns a rejected or abandoned item.

## Choose by operation

| Required operation         | Use                                                                        | Failure to exclude                                                                  |
| -------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Install if absent          | ConcurrentHashMap.putIfAbsent, dispose losing candidates                   | containsKey followed by put                                                         |
| Per-key transformation     | Short, pure compute or merge                                               | Blocking I/O, recursion, updating other mappings inside the callback                |
| Stable traversal           | Immutable snapshot or copy-on-write for rare writes                        | Treating weak iteration or fail-fast detection as a snapshot                        |
| Exact transition           | CAS, guarded state or permit reservation                                   | LongAdder.sum or map size as an admission decision                                  |
| High-rate telemetry        | LongAdder with defined observation interval                                | Exact concurrent snapshot or reset during updates                                   |
| Producer/consumer transfer | Explicitly sized ArrayBlockingQueue and timed offer or immediate rejection | No-arg LinkedBlockingQueue, ignored false or a producer waiting on its own consumer |
| Rendezvous                 | SynchronousQueue with bounded participants and wait                        | Treating zero queue depth as available capacity                                     |
| Timed or priority ordering | External finite admission before the specialized queue                     | Assuming DelayQueue or PriorityBlockingQueue enforces capacity                      |

Check the concrete map contract. A ConcurrentMap implementation may retry a mapping function.
For expensive loads reserve a bounded pending value, load outside coordination and remove failures
conditionally by identity. A counter fetched from a map can be incremented after removal.
Serialize eviction with updates if the total must include that increment. Ban new Vector and
Hashtable uses. Preserve null handling, ordering, external locking and iteration when migrating.

## Make every wait releasable

- For a one-shot latch fix the party set before submission. Distinguish attempts finished from
  successes. Observe every failure separately. On rejection, withdrawal or pre-start cancellation
  settle never-started parties exactly once. A task-body finally cannot signal for a skipped body.
- For repeated barriers prove all parties can run together. A failure **before** arrival can strand
  peers. Use timed waits, fail the generation and cancel or drain peers on any lost party.
  For a Phaser handle negative termination, partial registration, failed advance actions and
  deregistration. Use interruptible timed phase waits when callers can abandon.
- Acquire a semaphore only within a remaining budget or reject immediately. Release only after
  successful acquisition and physical resource release. Untimed tryAcquire may barge on a fair
  semaphore. Detect over-release and weighted requests larger than total capacity.
- For conditions guard the predicate and wait registration together. Loop on the predicate,
  account for lock acquisition and reacquisition, and signal on every transition that enables
  progress. Use separate conditions or signalAll for mixed predicates. Audit historical raw
  monitor waits for lost signals and held secondary locks. Never generate a new wait/notify loop.

## Verify

Fill the queue, cancel a queued producer and close during handoff. Assert explicit overload,
bounded retained bytes and exactly one disposition per accepted item. Stop producers before
claiming drained. An empty poll cannot establish quiescence. Hold a required signaler behind
saturated workers and confirm the design rejects the arrangement or still makes progress.
Report the atomic operation, finite bounds, signaling owner, failure accounting and teardown.
