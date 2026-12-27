---
name: gof-design-patterns
description: >-
  Decide whether to introduce, keep, simplify or remove a Gang of Four (GoF) pattern in Java.
  Use for object construction, wrappers, dispatch, listeners, state transitions and reviews
  of unnecessary abstraction. Challenge named patterns against the caller and simpler Java.
  Defer domain modeling, service architecture and Spring wiring to their owners.
---

# Decide whether a Java pattern earns its cost

Treat a requested pattern as a hypothesis. **NEVER** let its name skip a gate.
Challenge the proposed mechanism without praise or a textbook recap. Preserve the
requested behavior. A review or comparison alone authorizes no edits.

## 1. Set scope

Own object-level decisions within a process. Route the following work first.

| Primary question                                           | Owner                                 |
| ---------------------------------------------------------- | ------------------------------------- |
| Aggregate invariants, value objects, repositories          | `java-ddd`                            |
| Layers, persistence, integration and transaction ownership | `enterprise-application-architecture` |
| Bean scope, DI configuration, AOP and transaction advice   | `spring-boot`                         |
| General syntax, JDK idioms and language contracts          | `java-language`                       |
| Cross-process delivery, recovery, coordination or outbox   | `distributed-systems`                 |
| Scheduling, synchronization and publication                | `java-concurrency`                    |
| Profiling, allocation or speed claims                      | `java-performance`                    |

For specialist-only requests, stop here. For mixed work, isolate the local contract and
hand off the rest. If a companion is absent, name the unresolved guarantee and continue
independent work. Never infer a remote or framework guarantee from a class diagram.

## 2. Lock the Java target

Inspect the affected module and source set. Resolve Maven compiler `release` in `pom.xml`
including parents and active profiles, or Gradle compile task `options.release` in
`build.gradle[.kts]` including conventions. Check source/target settings, API availability,
toolchains, CI and supported runtimes. An explicit release governs over the host JDK.
On conflicting or missing evidence stay within confirmed support and flag the uncertainty.
Use **Java 21 without preview** only as the default for an untargeted standalone example.

**BAN** implicit upgrades, new preview dependencies and changes to published contracts
just to express a pattern. Records require 16+, sealed types 17+, type-pattern switch 21+
without preview. On older targets use supported constructors, enum dispatch or methods.

## 3. Prove the need

1. Trace a caller, a required result and a failure path. State what breaks without naming
   a pattern. Use supplied requirements, code, tests and wiring. Never invent a second caller.
2. Permit new indirection **ONLY IF** there are two concrete, current behavioral variants
   or a real boundary. Name both behaviors or the incompatible APIs, owner, lifecycle,
   authority or extension contract and the failure it prevents. A mock, precedent, a name,
   different constants or possible future options do not qualify.
3. Try the existing code, a plain class or method, constructor, named static factory,
   value table, lambda or small switch. Identify exactly which requirement each serious
   alternative misses. If a direct solution works, use it. Two variants alone never
   justify an extra layer.

**STOP searching on rejection.** Push back briefly, show only the simplest solution when
code was requested, and verify it. NEVER append the rejected implementation “for completeness.”
If evidence is missing, ask only for a fact that could reverse the decision. Keep working
code intact while that fact is unresolved.

## 4. Eliminate ceremony

| Proposed mechanism                 | Try first                                                        | FORBIDDEN in new code                                                |
| ---------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| Factory Method, Abstract Factory   | Named factory, supplier or direct assembly                       | Subclass per key, unrelated products, single-family Abstract Factory |
| Builder                            | Validating constructor or record and named factories             | Fluent builder for a simple value with four or fewer fields          |
| Prototype                          | Immutable sharing, copy constructor, factory or explicit `withX` | Custom `Cloneable` or speculative copy hierarchy                     |
| Singleton                          | Inject an owned instance                                         | Manual double-checked locking or hidden mutable globals              |
| Strategy, Command, Template Method | Direct call, method reference or functional parameter            | Class hierarchy for a stateless single operation                     |
| Visitor                            | Intrinsic method or exhaustive switch over owned sealed variants | New double dispatch when direct dispatch preserves the contract      |
| State                              | Enum or sealed states and one transition function                | Independent flags encoding mutually exclusive states                 |
| Observer, Iterator                 | Direct callback or existing JDK traversal                        | Unowned listeners or bespoke cursors duplicating a JDK contract      |
| Decorator, Proxy                   | Direct delegation or existing interception                       | Layers with no distinct observable obligation                        |

## 5. Route by the outstanding contract

Skip references for a simple rejection resolved by a direct call, value or constructor.
Otherwise, **MUST read** the matching category before recommending or coding the design.
This includes modeling transitions or dispatch with plain Java, enforcing complex
construction rules, and reviewing, comparing or removing existing layers even when
adoption fails. Read multiple categories only for distinct contracts. If a category
check fails, use the simpler solution.

| If the decision concerns                                                     | Read                                   |
| ---------------------------------------------------------------------------- | -------------------------------------- |
| Construction invariants, compatible products, copying, instance ownership    | [Creational](references/creational.md) |
| Translation, wrapping, access, independent dimensions, trees, sharing        | [Structural](references/structural.md) |
| Policy, dispatch, hooks, transitions, callbacks, undo, traversal, evaluation | [Behavioral](references/behavioral.md) |

## 6. Implement and challenge the result

Change only what enforces the proven contract. Trace selection, ownership and failure
through the real caller. Remove each proposed layer mentally. If no observable guarantee
is lost and direct code remains clear, omit it. For existing layers, first check external
consumers, generated or reflective wiring, extension points and lifecycle. Characterize
behavior before removal. Retain a required public adapter or hook even with one implementor.

Run the narrowest target checks for a normal call and the failure that distinguishes
the designs. Verify wiring where behavior depends on it. Report actual results separately
from proposed checks, skipped work and missing tools. Never claim a speedup from structure.

Only when checking the packaged examples, read the corresponding
[Iterator fixture](references/iterator/worked-example.md) or
[Interpreter fixture](references/interpreter/worked-example.md) and follow its runner
instructions. These checks establish nothing about the target application.

## 7. Return the decision

Lead with **REJECT** for an unjustified proposal, **RETAIN** for an adequate existing
contract, **SIMPLIFY** for removing machinery or **APPLY** for a justified addition.
State the caller's problem.
Name the variations or boundary, the simpler solution and why it wins or fails. State
the exact added or removed types, dispatch hops and lifecycle cost, if any. For code
requests give the smallest compatible change and a representative use. For reviews cite
the location and reachable consequence. Close with verification and any material gaps.
A short rejection needs no catalog, alternative hierarchy or invented trade-off.
