# Behavioural and creational lookalikes

Each section: the discriminating question, a misclassification that happens, and what it costs.

## Strategy vs State

**Question: policy selection or lifecycle transitions?**

```java
// Strategy — the caller supplies it; it does not change itself
var priced = pricer.price(order, PricingPolicy.CONTRACT);

// State — the object changes its own; the variants relate to each other
order.apply(new Pay(now, reference));    // Draft → Paid, decided inside
```

**The ambiguous case:** an `OrderStrategy` field reassigned by the order itself after each
operation.

**Check:** adaptive strategy selection can reassign a policy internally; a state machine can
accept external transition requests. If variants represent lifecycle states, inspect guards and
illegal transitions such as `Shipped → Paid`. Naming alone enforces nothing ([State](../state/guide.md)).

## Strategy vs Template Method

**Question: composition or an inherited algorithm skeleton?**

**The candidate refactor:** a Template Method with one hook may be simpler as an injected
function when the application owns its extension set. One hook is still a valid Template Method;
framework/public extension contracts can justify retaining it.

**Cost to inspect:** subclass coupling to the base's self-use and the actual difficulty of combining
steps. Injected behavior can reduce that coupling, but a final-class rewrite can break public or
protected extension contracts; it does not automatically preserve validation, cleanup or behavior.
Keep a working extension design unless a change has a concrete benefit ([Template Method](../template-method/guide.md)).

The converse also happens: strategies repeat the same setup and teardown around a differing step.
If those lifecycle contracts really match, compare a shared caller-owned sequence; superficially
similar setup is not enough to merge independently owned behavior.

## Strategy vs Command

**Question: is it a way of doing something, or a request to do something?**

```java
interface PricingRule { Money price(Order order); }        // Strategy: a how
record CancelOrder(OrderId id, Reason reason) { }          // Command: a what
```

A Strategy supplies behavior; a Command represents a request. Commands can execute synchronously
without storage, and a request can carry a policy identifier. Queueability is a possible use,
not the definition. Inspect whether the object selects how or requests what.

**Cost of confusing them:** a "strategy" serialised into a message becomes a versioned contract
nobody designed, and a "command" passed as a parameter to configure behaviour gains an
`execute()` that nobody calls.

## Command vs Event

**Question: a requested decision or an established fact?**

| Command                       | Event                                         |
| ----------------------------- | --------------------------------------------- |
| `PlaceOrder`                  | `OrderPlaced`                                 |
| One logical handler           | Any number of subscribers                     |
| May be rejected               | Already happened                              |
| The sender expects an outcome | Fact stands even if delivery/processing fails |

**The candidate:** `OrderValidated` reaches a subscriber that may approve or reject the order.

**Check:** establish what "validated" promises and trace the producer and consumer decisions.
If the subscriber is being asked to perform that very validation, the message reports a fact
that is still pending; inspect the decision owner and how the requester learns the outcome.
If validation is already complete and the subscriber decides a separate credit approval,
its rejection does not undo the validation fact. Preserve that valid event contract.

**Cost:** presenting a pending decision as completed can hide the owner/result protocol;
relabeling a genuine fact as a command can instead break consumers or move the wrong decision.
Tense, subscriber count and a broker acknowledgment do not settle either case ([Command](../command/guide.md)).
[Fowler's event-notification discussion](https://martinfowler.com/articles/201701-event-driven.html)
distinguishes notification from a disguised request;
[Microsoft's choreography description](https://learn.microsoft.com/en-us/azure/architecture/patterns/saga#choreography)
shows events triggering later local transactions. Inspect that workflow's contract rather than
assuming every downstream decision makes the original message a command.

## Observer vs Mediator

**Question: does the notifier decide what happens next?**

```java
// Observer — the subject states a fact and is indifferent
events.publish(new PriceChanged(sku, newPrice));

// Mediator — the hub decides, and calls participants
void priceChanged(Sku sku, Price p) {
    if (basket.contains(sku) && !checkout.isLocked()) basket.reprice(sku, p);
}
```

**The potential misclassification:** a bus that itself owns participant sequencing is also a
mediator. A listener with domain conditions does not turn the transport/bus into a mediator;
identify where the coordination rules actually live.

**Risk:** coordination can accumulate unnoticed when the name suggests only dispatch. Review
protocol ownership and independent reasons to change; retain a cohesive mediator that meets its
contract. The label alone does not require splitting ([Mediator](../mediator/guide.md)).

## Facade vs Mediator

**Question: does it simplify access or own participant interaction rules?** Callbacks can supply
progress/results to a facade without making it a mediator. A mediator can also expose a facade.

**The ambiguous case:** a `Coordinator` described as a facade because it "simplifies access".

**Risk:** either label can hide growing responsibilities. A facade may own a cohesive workflow;
a mediator may remain small. Inspect the actual interaction rules, cohesion and consumer contract
rather than inferring complexity or a required split from the name.

## Chain of Responsibility vs Decorator

**Question: what is the continuation and responsibility protocol?**

First-match chains stop when a handler accepts; processing chains may handle and forward.
Decorators wrap a component to add behavior and may short-circuit (a cache hit, for example).
Count of executed layers does not decide the pattern.

**The contract defect:** a chain documented as first-match forwards after accepting.

**Cost:** downstream handlers receive a request that has already been handled, and the
first-match-wins contract silently does not hold. Deciding which shape it is fixes the
unhandled-request and terminal-result policy for either a processing chain or first-match chain
([Chain of Responsibility](../chain-of-responsibility/guide.md)).

## Composite vs Decorator

**Question: how many children, and why?**

Both can hold objects of their own interface. Composite models part/whole even with zero or one
child; Decorator augments a wrapped component. Intent matters more than current cardinality.

**The possible overlap:** a one-child composite that also augments behavior. Inspect aggregate
semantics and the delegated contract before imposing a single label.

**Cost:** real in expectations. Composite requires defined part/whole operations, but does not
dictate whether a particular `size()` counts direct children, leaves or another domain measure.
Decorator suggests augmentation of a component contract. Document justified overlap without
changing established consumer semantics to fit either label.

## Visitor vs Iterator

**Question: what is being supplied — the elements, or the operation?**

An Iterator gives you elements and knows nothing about what you do with them. A Visitor gives you
the operation and usually needs a traversal from somewhere.

Separate traversal from dispatch. In classical Java Visitor, an element's `accept` selects the
appropriate visitor operation for its concrete kind; the visitor implementation supplies that
operation's behavior. The caller, element, visitor or a separate iterator can own traversal.
Passing a `Consumer<Node>` to a walker establishes a callback contract, not by itself this
element-specific dispatch protocol. Iterator and Visitor can therefore collaborate in one walk.

**The dispatch trap:** with `Node n = new Text(...)`, calling `visitor.visit(n)` does not select
an overload `visit(Text)` from `n`'s runtime type. Java overload resolution uses compile-time types.
An appropriate `Text.accept` implementation calling `visitor.visit(this)` can select that overload.
Inspect the actual call path and fallback; test subtype objects held through the base interface.
Otherwise a supposedly specialized operation can silently run generic handling.

The [Java 17 `ElementVisitor` contract](https://docs.oracle.com/en/java/javase/17/docs/api/java.compiler/javax/lang/model/element/ElementVisitor.html)
demonstrates element-directed dispatch; [JLS 17 §15.12.2](https://docs.oracle.com/javase/specs/jls/se17/html/jls-15.html#jls-15.12.2)
defines overload selection. Framework names can be broader: Java 17
[`FileVisitor`](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/nio/file/FileVisitor.html)
is a file-tree callback protocol with directory, file and failure hooks. Preserve that public API
and inspect continuation/error semantics; do not add `Path.accept` or rename it to force the
classical structure.

**The review candidate:** a "visitor" that walks the structure and does one thing, with one
implementation.

**Check:** a single visitor may implement a required public traversal API or keep operations
outside a closed element model. If those constraints are absent, compare a direct method or
baseline-compatible switch; operation count alone does not invalidate Visitor ([Visitor](../visitor/guide.md)).

If dispatch or traversal needs redesign, pass the element/operation matrix, actual call path,
fallback behavior and extension constraints to [Visitor](../visitor/guide.md) for a compatible design and checks.
If that skill is unavailable, report the observed dispatch defect and required behavior here;
classification alone does not authorize changing the hierarchy.

## Bridge vs Strategy

**Question: does the abstraction side have variants of its own?**

Strategy selects behavior through composition. Bridge separates abstraction and implementation
axes for independent evolution; those axes need not both have multiple deployed variants yet.

**The misclassification:** calling every composed interface a bridge.

**Cost:** mostly vocabulary — but it obscures the real Bridge test, which is whether the class
count or changes are coupling independent axes. A sparse current matrix can still justify a Bridge
([Bridge](../bridge/guide.md)).

## Factory Method vs Abstract Factory vs Builder vs static factory

| What you have                                        | It is                                                   |
| ---------------------------------------------------- | ------------------------------------------------------- |
| Product creation deferred to subtype overrides       | Factory Method (GoF)                                    |
| `static X of(...)` on the product type               | A static factory — not this pattern                     |
| Several products that must come from the same family | Abstract Factory                                        |
| Staged construction with intermediate choices        | Builder                                                 |
| A `Supplier` field                                   | A function; inspect its role before assigning a pattern |

Factory Method does not require an inherited algorithm: a Template Method can call it, but a
separate client can also use the creation operation directly. Abstract Factory and Factory Method
can coexist: the original GoF [Abstract Factory example](https://www.informit.com/articles/article.aspx?p=1398599)
uses overridable creation operations for a product family, called by a separate maze-building client.
Inspect each role without adding an inherited workflow or breaking an extension contract to fit a label.

**The misclassification:** calling `Money.of(...)` a Factory Method.

**Cost:** it invites someone to "complete the pattern" by adding a hierarchy the static factory
never needed. The static factory's value — a name, instance control, returning a subtype — has
nothing to do with subclassing ([Factory Method](../factory-method/guide.md)).

## Singleton vs Flyweight

**Question: is one instance the requirement, or is sharing an optimisation?**

Singleton exists because uniqueness matters. Flyweight exists because memory matters, and it
usually has many instances — one per distinct value.

**The misclassification:** a "cache singleton" that is both, and neither well.

**Cost:** the two need different checks. Singleton needs the "one per what?" question and a
testability answer; Flyweight needs safe shared intrinsic state (often immutable), a retention
policy and evidence for any claimed memory benefit.
Conflating them means neither list is applied ([Singleton](../singleton/guide.md), [Flyweight](../flyweight/guide.md)).

## Memento vs snapshot vs event sourcing

| Property           | Memento                               | Snapshot                         | Event sourcing                           |
| ------------------ | ------------------------------------- | -------------------------------- | ---------------------------------------- |
| Lives              | Transient or durable                  | In memory or storage             | Authoritative event history              |
| Readable by others | Opaque to caretaker                   | Depends on the consumer contract | Events have a reader/replay contract     |
| Compatibility      | For durable/cross-version restoration | For durable/cross-version use    | For retained events and supported replay |
| Answers "why"      | Not implied by capture                | Not implied by capture           | Only recorded reasons                    |

A capture can be both a snapshot and a memento. Neither its location nor its label supplies
unrecorded causes; stored reasons are evidence only for what was recorded. Preserve the actual
event retention/recovery contract, including history still required for reconstruction.

**The mistake:** treating a persisted memento as exempt from snapshot compatibility duties.

**Cost:** cross-version restoration fails without a schema identity and migration/rejection
policy. A memento can be durable; a literal version field is one possible mechanism
([Memento](../memento/guide.md)).

## Proxy vs a remote client

**Question: does the interface admit that the call is remote?**

A remote Proxy can also be called a client. Expose deadline and failure semantics, including
unknown outcomes, and appropriate bulk operations regardless of label; do not conceal network cost.

**Cost of the wrong one:** the loop that calls `directory.byId(...)` per element — correct against
a local table, 2 000 network calls against a service ([Proxy](../proxy/guide.md),
`distributed-systems` (Distributed use of GoF)).
