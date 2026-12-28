# Establish the concurrent-use contract

Use before changing shared state, lazy initialization, callbacks, ownership or close semantics.
Inspect all readers, writers and aliases, including returned views, iterators and asynchronous
consumers. Classify each object by who may access it and for how long. Request scope alone cannot
establish confinement when callbacks or children overlap.

## Choose the smallest protocol that preserves the invariant

| Requirement                         | Implement                                                                                | Reject                                                                 |
| ----------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Single mutable owner                | Confinement, serialize handoff and close                                                 | Sharing a thread-bound session with children                           |
| Read one coherent version           | Deeply immutable snapshot, publish once per version, read once per operation             | Mixing fields from different reads of a volatile reference             |
| Independent keys                    | One atomic operation per affected mapping                                                | Assuming a map serializes changes to its values                        |
| Cross-field or cross-key transition | One guard for every reader and writer, or atomic replacement of the whole state          | Multiple independently atomic updates                                  |
| Exact limit or admission            | Atomic reservation with rollback                                                         | Using an approximate total to authorize work                           |
| External effect after mutation      | Capture committed event under the guard, deliver outside with an explicit failure policy | Retrying a state transition after its effect may already have happened |

For every returned view specify live versus snapshot, freshness and ownership of mutable elements.
A shallow unmodifiable copy still exposes element mutations. For an enqueued buffer, freeze or copy
while stable, or transfer exclusive ownership until the consumer acknowledges release. On a rejected
handoff, keep ownership with the producer.

## Initialization and shutdown

- Prefer eager construction when cheap. For an immutable lazy static use a holder only if sticky
  initialization failure, class-loader scope and recursion are acceptable. Include class initialization
  in the wait graph. NEVER publish `this` from a constructor via registration, callbacks or submission.
- For lazy instances prefer simple guarded initialization when creation is fast and local. Use
  volatile double-check ONLY IF profiling warrants it, the reference is reread under the same
  private lock, and creation is non-null, non-reentrant and safe there. Ban nonvolatile DCL.
- For slow creation, atomically install a pending entry and load outside map/lock callbacks.
  Bound distinct keys, waiters, loader concurrency and lifetime. Decide who can cancel the load,
  whether failures stick, and when conditional removal permits a retry. Reject recursion through
  the same or dependent keys. Never let one abandoning waiter poison other callers' work.
- Race close against creation and use. Stop new claims, wait for existing leases within budget,
  dispose losing or late results once and define the residual owner. Prevent resurrection after close.

## Verify the contract

Write a two-actor history that breaks the old invariant. Name the commit point for each public
operation and the observable state if it throws. Force reverse acquisition, callback reentry,
concurrent first access and close during an active use. Check listener order and effect order
independently. If moving a callback outside a guard permits overtaking, use sequenced delivery or
change the design. Report the owner, guard, snapshot guarantee, failure path and unsupported
caller sequences.
