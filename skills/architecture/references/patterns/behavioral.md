# Behavior and dispatch

Find who decides what runs, when it completes and who observes failure. Identify which
contract the direct method, loop or branch cannot express before adding a role.

| Problem                              | Plain Java first                          | Allow more machinery ONLY IF                                                |
| ------------------------------------ | ----------------------------------------- | --------------------------------------------------------------------------- |
| Interchangeable policy               | Branch, table or function                 | Strategy needs independently selectable behaviors                           |
| Deferred action                      | Direct method, `Runnable` or `Callable`   | Command needs data, identity, grouping or undo                              |
| Fixed workflow with variable steps   | Method with functional parameters         | Template Method must honor an inherited hook contract                       |
| Lifecycle-dependent behavior         | Enum and transition function              | State needs distinct payloads or cohesive state-owned operations            |
| External operations on a type family | Method or exhaustive switch               | Visitor needs a dispatch contract the simpler forms cannot preserve         |
| Notifications                        | Direct callback                           | Observer needs independent subscriptions with defined lifetimes             |
| Peer coordination                    | Explicit sequence                         | Mediator owns a specific interaction protocol across peers                  |
| Ordered fallback                     | Switch or loop                            | Chain of Responsibility needs independent handlers with explicit precedence |
| Undo                                 | Retain an immutable value                 | Memento protects private state and restoration rights                       |
| Traversal                            | Existing JDK iterator or stream           | Custom Iterator supplies missing pull, removal or resource semantics        |
| Expressions                          | Typed configuration or existing evaluator | Interpreter serves actual grammar and evaluation requirements               |

## Strategy, Command and Template Method

- If only rates, limits or labels differ, use data. Keep a readable closed switch.
  For one stateless operation pass a lambda or method reference. Use a domain functional
  interface only for a meaningful contract such as a checked failure. Test both policies
  through one caller, including missing or duplicate keys if a registry already exists.
- **BAN** a command class for immediate forwarding. For deferred behavior, decide whether
  to bind the receiver now or read it at invocation. Use an immutable record when the
  caller must inspect intent. Test source mutation after capture, execution failure and
  the real owner of the result. An event describes a fact already established.
- Keep fixed work in one method. Inject the varying step. Preserve inherited hooks only
  when required by supported consumers. Never invoke overridable hooks during construction.
  Test order on failure, cleanup and reentry. A callback returning a stage may still be
  working when it returns. Verify completion before advancing or releasing resources.

## State

Replace mutually exclusive flags with one state and one authoritative transition function.
Keep independent dimensions separate. Prefer an enum for labels and sealed variants for
state-specific data. Make every legal, rejected and intentionally idempotent pair explicit.

For a one-way gate, this Java 17 example has two states and two events. Repeated sealing
is explicitly idempotent. Reopening a sealed gate must fail.

```java
enum Gate {
    OPEN, SEALED;
    enum Event { OPEN, SEAL }

    Gate next(Event event) {
        return switch (this) {
            case OPEN -> switch (event) {
                case OPEN -> OPEN;
                case SEAL -> SEALED;
            };
            case SEALED -> switch (event) {
                case OPEN -> throw new IllegalStateException("SEALED cannot OPEN");
                case SEAL -> SEALED;
            };
        };
    }
}
```

| Current state | OPEN event        | SEAL event        |
| ------------- | ----------------- | ----------------- |
| OPEN          | OPEN, no effect   | SEALED, seal once |
| SEALED        | Reject, no effect | SEALED, no effect |

- Check the full state × event inventory against independently specified outcomes.
  Assert payload guards, failure leaves state unchanged and rejected or repeated events
  produce no unintended effects. NEVER let a catch-all silently accept an unknown input.
- Keep retried transition calculations pure. Commit state changes atomically under the
  actual ownership model. Test racing transitions, same-thread reentry and stale async
  completion before effects. Persist stable codes and reject unknown ones explicitly.

## Visitor

For one intrinsic behavior, use a method. For an external operation over owned closed
variants on Java 21+, prefer a sealed family and an exhaustive switch expression.
Avoid a catch-all that masks a newly permitted variant. Decide how null is handled.

```java
sealed interface Token permits Word, Space {}
record Word(String text) implements Token {}
record Space() implements Token {}

final class Words {
    static int count(Token token) {
        return switch (token) {
            case Word word -> 1;
            case Space space -> 0;
        };
    }
}
```

- On older releases use supported method dispatch. Preserve existing `accept` protocols
  for external visitors. Open plugin types need an extension and unknown-type policy.
  A fixed list of visit overloads cannot cover arbitrary new types.
- Test each variant through the base API. Inherited `accept` can select the base overload.
  Check supported old consumers and the effect of adding a variant. Preserve traversal
  order, pruning and depth limits separately from dispatch.

## Observer

**STOP** at a direct call for one known recipient without a lifecycle boundary.
If a response or ordered approval is required, use an explicit operation or pipeline.

- Identify who unregisters each listener and when. A strong reference can retain a
  captured owner. Return a closeable subscription or keep the exact registration.
  Never rely on reconstructing a method reference or on garbage collection for cleanup.
- Define activation, duplicate handling, initial snapshot, order and in-flight removal.
  Snapshot iteration alone does not serialize concurrent publishers. Publish committed
  state outside locks. Reject nested publication or bound queued events and drain work.
- Isolate and report independent callback failures so later listeners still run.
  Define a fallback if reporting itself fails. Fail fast only for an explicit essential
  dependency. Reporting or propagation cannot undo earlier effects. Check thread and
  transaction context when delivery changes. Never assume automatic context transfer.
- Test close during dispatch, the next notification after close, recursive publication,
  a throwing first listener, failed reporting and delivery to the next listener. For
  post-commit delivery identify who detects lag and terminal failure. A failed callback
  cannot roll back a completed transaction.

## Mediator and Chain of Responsibility

- For a Mediator name one protocol, state owner and completion signal. Split unrelated
  responsibilities. Correlate callbacks to the current attempt and reject stale results.
  Test reverse completion, duplicates, reentry and failure after state changes. For a
  queue, check saturation and shutdown. Measure arrivals, service time and backlog over
  the same interval before diagnosing throughput.
- For a chain specify first-match, all-stage or wrapping semantics. Make precedence,
  ties, stopping and the no-match result explicit. **NEVER** both handle and forward
  in a first-match chain. Test overlapping matches, bypassed handlers, exceptions and
  cleanup on short circuit. Check that each required effect occurs exactly once locally.

## Memento, Iterator and Interpreter

- **Memento.** Snapshot required state consistently. Avoid mutable aliases and bound
  history. Reject foreign or stale captures before changing live state. Move history
  only after successful restoration. Test failed undo, edit after undo and observable
  state outside the snapshot itself. Restoring memory cannot compensate external effects.
- **Iterator.** Prefer the existing `Iterable`, `Iterator` or stream. A custom cursor must
  preserve repeated `hasNext()`, direct `next()`, exhaustion via `NoSuchElementException`
  and supported removal. Declare only true spliterator characteristics. Test empty input,
  lookahead, early exit and failure. Close owned streams explicitly even on short circuit.
  Bound page fetches and cancellation separately from emitted item count.
- **Interpreter.** Require examples that a direct predicate or validated configuration
  cannot handle. Restrict operations and fields. Bound input, depth, nodes and work before
  recursive evaluation. Check permissions and types even in skipped branches. Never expose
  arbitrary reflection or turn a rejected expression into unrestricted results. Test
  malformed input, short circuit, denied fields and budget failure under negation.
