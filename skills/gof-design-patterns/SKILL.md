---
name: gof-design-patterns
description: Choose, implement, compare, simplify or review Gang of Four (GoF) design patterns. Use
  for the 23 creational, structural and behavioral patterns, lookalikes, antipatterns and modern
  Java alternatives, including Factory Method, Builder, Adapter, Decorator, Proxy, Strategy, State,
  Observer, Command and Visitor. For application layering and persistence use
  enterprise-application-architecture.
---

# Gang of Four design patterns

## Start with the change

Trace a concrete caller and identify what varies, who owns the decision and
what must stay stable. If the request names a pattern, check the intended role
against that caller. For a comparison, inspect both candidates. For a focused
implementation, go directly to the relevant pattern below.

Start with the smallest viable design. A function, constructor or explicit
branch may already satisfy the requirement. Compare the cost of another
abstraction with the next plausible change. Keep the existing behavior unless
the request calls for a change. Check the project's language version, ownership
rules and test conventions before borrowing a Java example.

Read the guides needed for this decision. Each links to its examples and
additional checks.

## Choose or challenge a pattern

| Decision                                                                  | Guide                                                              |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Identify the change pressure and test a direct solution first             | [Problem framing](references/pattern-thinking/guide.md)            |
| Compare candidates once the forces and constraints are known              | [Selection and composition](references/pattern-selection/guide.md) |
| Distinguish similar structures by intent and ownership                    | [Lookalikes](references/pattern-confusion/guide.md)                |
| Find layers or indirection that no longer earn their cost                 | [Antipatterns](references/pattern-antipatterns/guide.md)           |
| Compare a pattern with records, sealed types or lambdas on the target JDK | [Modern Java](references/patterns-in-modern-java/guide.md)         |

## Creational patterns

| Decision                                                          | Guide                                                    |
| ----------------------------------------------------------------- | -------------------------------------------------------- |
| Keep a family of related products compatible                      | [Abstract Factory](references/abstract-factory/guide.md) |
| Separate construction steps from the finished object's invariants | [Builder](references/builder/guide.md)                   |
| Let a creator vary a product without changing its workflow        | [Factory Method](references/factory-method/guide.md)     |
| Specify what a copy shares, duplicates or resets                  | [Prototype](references/prototype/guide.md)               |
| Check whether uniqueness is necessary and define its scope        | [Singleton](references/singleton/guide.md)               |

## Structural patterns

| Decision                                                         | Guide                                      |
| ---------------------------------------------------------------- | ------------------------------------------ |
| Translate one interface into a contract a client already expects | [Adapter](references/adapter/guide.md)     |
| Evolve the abstraction and implementation independently          | [Bridge](references/bridge/guide.md)       |
| Treat leaves and groups uniformly while preserving tree rules    | [Composite](references/composite/guide.md) |
| Add responsibilities and decide their order                      | [Decorator](references/decorator/guide.md) |
| Expose a simpler operation over a subsystem                      | [Facade](references/facade/guide.md)       |
| Share stable state while keeping context separate                | [Flyweight](references/flyweight/guide.md) |
| Control access, loading or invocation through the same interface | [Proxy](references/proxy/guide.md)         |

## Behavioral patterns

| Decision                                                        | Guide                                                                  |
| --------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Pass a request between handlers with explicit stopping rules    | [Chain of Responsibility](references/chain-of-responsibility/guide.md) |
| Represent an action that may be scheduled, logged or undone     | [Command](references/command/guide.md)                                 |
| Define a small language and evaluate expressions within bounds  | [Interpreter](references/interpreter/guide.md)                         |
| Control traversal, exhaustion and resource lifetime             | [Iterator](references/iterator/guide.md)                               |
| Coordinate participants without making them know every peer     | [Mediator](references/mediator/guide.md)                               |
| Restore a snapshot without exposing internal representation     | [Memento](references/memento/guide.md)                                 |
| Define notification order, reentrancy and subscription lifetime | [Observer](references/observer/guide.md)                               |
| Move behavior behind explicit lifecycle transitions             | [State](references/state/guide.md)                                     |
| Vary a policy independently of its caller                       | [Strategy](references/strategy/guide.md)                               |
| Keep a workflow stable and vary selected steps                  | [Template Method](references/template-method/guide.md)                 |
| Add operations to a stable family of element types              | [Visitor](references/visitor/guide.md)                                 |

## Verify the choice

For a review, identify the behavior at risk, the simplest viable alternative
and the condition that would change the recommendation. For implementation,
check a representative caller and the failure mode introduced by the pattern.
For example, verify wrapper order after an exception, or unsubscribe a listener
during notification. Distinguish tests of the example from tests of the target.

The [Iterator checks](scripts/check-contracts.mjs) and [Interpreter extractor](scripts/extract-probe.mjs)
are optional. Follow the corresponding guide and use disposable output directories.
For application layering, persistence and transaction ownership, use
`enterprise-application-architecture`. For calls that cross a process boundary,
use `distributed-systems` (Distributed use of GoF) if available. Explicitly account for deadlines,
duplicate delivery and partial failure before relying on a local pattern remotely.
