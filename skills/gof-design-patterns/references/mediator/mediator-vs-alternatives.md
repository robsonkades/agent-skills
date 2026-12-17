# Mediator against the alternatives

## The four candidates

| Pattern                | Who knows whom                                               | Coupling removed                    | Coupling added                                |
| ---------------------- | ------------------------------------------------------------ | ----------------------------------- | --------------------------------------------- |
| **Direct references**  | Participants reference needed peers                          | —                                   | Can grow toward N×(N−1) directed dependencies |
| **Mediator**           | Participants ↔ hub through ports/messages                    | Protocol dependencies between peers | Hub owns the collaboration rules              |
| **Observer / events**  | Publisher knows subscription mechanism; listeners know event | Concrete subscriber implementations | Event/delivery contracts                      |
| **Command dispatcher** | Sender knows the command; one handler exists                 | Sender → handler                    | Command/result contracts and dispatch policy  |

Two discriminations matter in review.

**Mediator versus Observer.** A mediator _decides_: it knows that when A finishes, B should start
unless C is pending. An observer publisher can enforce its own invariants and choose when to
notify; subscribers own their reactions. If your hub's methods contain conditional logic about other
participants, it may be a mediator; forwarding alone may be an event bus with useful dispatch,
subscription or delivery policy. Classify the responsibility instead of inferring value from the name.

**Mediator versus command dispatcher.** Libraries in other ecosystems popularised calling a
request-to-handler dispatcher a "mediator". Dispatch may own useful validation, routing and result
policy without owning a peer collaboration protocol. Distinguish those roles; an established
library/API name alone is not a reason to rename or replace a useful dispatcher ([Command](../command/guide.md)).

## God-object criteria

A mediator deserves closer inspection when these signals reveal unrelated change or ownership:

- **The interaction protocol is hard to follow.** Participant count alone supplies no failure threshold.
- **Methods serving unrelated protocols.** Disjoint state is supporting evidence, not proof by itself.
- **Participants used by unrelated methods.** Check whether a shared protocol orders those calls;
  one call site per participant can still be cohesive coordination.
- **Tests repeatedly require unrelated fakes and setup.** Interaction tests scale with protocol
  participants; unrelated setup is stronger evidence of mixed protocols than any fixed count.
- **Every feature touches it.** Merge conflicts concentrate there because it is the application.

### Splitting

Split by **protocol** and its state/lifecycle ownership, not by a noun alone. Preserve supported
caller methods through delegation when changing them would break consumers.

```java
// before: one hub for "orders"
class OrderCoordinator {          // 9 participants, 14 methods
    void onOrderPlaced(...)       // fulfilment protocol
    void onStockReserved(...)     // fulfilment protocol
    void onPaymentSettled(...)    // fulfilment protocol
    void onReturnRequested(...)   // returns protocol
    void onRefundIssued(...)      // returns protocol
    void onCatalogueUpdated(...)  // pricing protocol
}

// after: one hub per interaction
final class FulfilmentCoordinator { }   // 4 participants
final class ReturnsCoordinator { }      // 3 participants
// pricing had no protocol at all — it was one event and one listener
```

The last line is the common outcome: part of a god mediator is not coordination and becomes a
plain listener or a direct call. Extract that first; it is the cheapest reduction.

## Reentrancy

```java
class LayoutMediator {
    void changed(Widget source) {
        for (Widget w : widgets) {
            w.setEnabled(rule(w));      // setEnabled fires changed(w) → re-enters
        }
    }
}
```

Symptoms range from an infinite loop, to a `StackOverflowError`, to the subtler case: a
participant observing the hub's state part-way through an update and acting on it.

Candidate strategies, with different semantics:

```java
// 1. flag: single-threaded, and only if dropping nested notifications is allowed
private boolean updating;
void changed(Widget source) {
    if (updating) return;
    updating = true;
    try { ... } finally { updating = false; }
}

// 2. queue notifications, drain after the current update completes
private final Deque<Widget> pending = new ArrayDeque<>();

// 3. make the update a pure function of state, applied once
State next = protocol.apply(current, event);   // no callbacks during computation
applyTo(participants, next);
```

Pure computation prevents callbacks during computation, but applyTo can still re-enter. Commit
state before effects and route callbacks through the chosen delivery policy. Queues require a
drain guard, capacity/overflow rules and convergent or deduplicated transitions; they do not stop
an endless feedback loop by themselves ([State](../state/guide.md)).

## Threading models

```text
Shared, synchronised hub
  + participants call from any thread
  − lock ordering across participants is now the hub's problem
  − contention depends on overlapping calls and critical-section duration

Single-threaded hub (queue + one consumer)
  + confined protocol state needs no locks if all callbacks enqueue, never invoke inline
  + easy to reason about and to test deterministically
  − one active handler at a time, not a fixed throughput; callers must accept queued completion
  − a slow participant blocks the whole protocol unless calls are offloaded

Immutable state + CAS
  + state publication can avoid a lock; CAS retries and downstream effects may still stall
  − only workable when the transition is a pure function and effects
    can be applied after the swap
```

Choose confinement when its latency/capacity contract fits. Separate submission order, completion
order and the order in which outcomes may change protocol state. A single consumer processes
arrivals one at a time; it does not make offloaded work finish in submission order. For example,
[ExecutorCompletionService](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/ExecutorCompletionService.html)
queues completed tasks. Require sequence only where the protocol needs it; independent outcomes
may commute, while a dependent step must wait for its prerequisite rather than merely its dispatch.

Correlate each callback with the operation/protocol instance that created it and check whether the
current state still accepts that outcome. A generation token can prevent an old search preview
from replacing a newer one, or a disposed dialog's callback from updating its replacement. Dropping
that local result is valid only under a latest-result contract. A late payment or reservation
outcome still belongs to its original operation and may require reconciliation or compensation;
discarding its callback does not undo the effect. Retrying that effect retains its deduplication
identity; creating a new protocol generation must not bypass the participant's retry contract.

Cancellation and shutdown also need failure and resource ownership rules: returning from a
handler does not release resources still used by offloaded work. Close only owned resources after
actual use ends, and define how late completions reach their recovery owner after the hub closes.
CAS publication does not atomically deliver an effect; use claimed effect identities and a
delivery/recovery policy (`distributed-systems` (Idempotency), Transactions and sagas).

### Saturation must preserve the threading contract

A bounded mailbox needs separate decisions for new requests and outcomes of already accepted
work. Inspect the actual submission path, including inline participant callbacks and shutdown:

- If the only consumer calls a participant which synchronously submits a callback using
  [`BlockingQueue.put`](<https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/BlockingQueue.html#put(E)>)
  into that same full mailbox, it waits for space that only it can create. Queuing has replaced
  recursive notification with a wait cycle. Use nonblocking admission with an explicit refusal
  policy, or reserve completion capacity under a verified bound on in-flight work and callbacks
  per operation. An unbounded queue removes the capacity wait but still needs a separate
  memory/admission bound.
- [`CallerRunsPolicy`](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/ThreadPoolExecutor.CallerRunsPolicy.html)
  executes rejected work on the submitting thread unless the executor is shut down, when it
  discards it. It is not a safe fallback for a hub whose correctness requires one owner and no
  inline reentrancy. Inspect rejection handling rather than inferring confinement from a pool
  size of one. It can be legitimate backpressure for stateless work when inline execution and
  shutdown behavior fit the caller's contract.
- Rejecting a new request before accepting responsibility differs from losing a required
  completion. If `offer` returns false or an executor rejects a callback, define how its outcome
  remains owned for failure handling or recovery. Silently dropping a reservation result can
  strand the resource even though the state map remains race-free.

Blocking admission from an external producer can be acceptable when its deadline permits it
and it holds no resource needed by the consumer. Test full capacity and shutdown from both
external producers and the consumer's callback path; record execution thread, rejection and
retained outcome rather than checking only that submission returned.

## Orchestration versus choreography

The distributed forms of Mediator and Observer respectively.

|                           | Orchestration (a mediator)                  | Choreography (events)                                                                   |
| ------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------- |
| Where the flow is visible | Central protocol definition                 | Distributed protocol; documentation and projections may provide an overview             |
| Adding a step             | Usually change the orchestrator             | Independent reactions may need only a subscriber; protocol changes may affect producers |
| Availability              | Dependent progress may wait for recovery    | Broker/storage and participants can be shared failure dependencies                      |
| Cancellation              | Central state can help enforce policy       | Requires explicit distributed ownership and protocol                                    |
| Debugging a stuck flow    | Query the orchestrator's state              | Query a durable workflow view where supplied; otherwise correlate participant evidence  |
| Coupling                  | Orchestrator knows required roles/contracts | Participants depend on the event contracts they use                                     |

Neither is correct in general. The decision rules that hold up:

- **Compensation, deadlines and cancellation can favor an orchestrator** for explicit ownership;
  choreography can implement them too, with additional distributed protocol state.
- **Independent fan-out often favors choreography.** Central coordination may still be needed for
  bounded concurrency, aggregate completion or another explicit requirement.
- **Hybrid flows need one authority per transition.** Orchestrated core work can publish events for
  independent reactions; duplicated decisions about the same transition are the problem.

For flows required to survive restart, persist progress under the chosen owner, centrally or distributed;
an in-memory coordinator alone cannot supply that recovery contract
(`distributed-systems` (Transactions and sagas), Event-driven architecture).
