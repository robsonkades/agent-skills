# Catalogue: reshaping a signature

These steps change what a caller writes. Inside a deployable you rebuild atomically the
compiler checks compiled source, but overload fallback can keep a changed call compiling;
it does not find reflective callers, and a `private`
modifier is no protection when JPA field access or Jackson reaches past it. Close the caller
set both ways (`behaviour-preservation.md`) and classify the symbol
(`compatibility.md`) before picking the step; across a published, exported, serialised or
framework-mapped boundary each of these stops being a refactoring and becomes API evolution.

## Change Function Declaration

The parent technique: any change to a name, parameter list, or return type. It has two
mechanics, and choosing wrong is what makes signature changes painful.

**Simple** — rename or reshape in place, let the compiler list the callers, fix them all in
one commit. Available only when every caller is in reach.

**Migration** — add the new signature alongside; make the old one delegate; move callers in
separate commits; delete or `@Deprecated(since = …, forRemoval = true)` the old one last.
Required whenever callers are out of reach, and the sane choice inside a codebase too
whenever "all callers" exceeds a reviewable diff.

**Precondition on the delegate:** preserve the old signature's inputs, results, failures,
effects and evaluation order. A literal/default or argument adaptation can preserve the old
policy; prove that correspondence with existing consumer checks, not the number of calls in
the shim. An invented default that changes the old policy is a separate behavior change.

## Encapsulate Variable

A field or global accessed directly gains an accessor, so the access point becomes one place
that can later validate, copy, log or compute.

**Precondition:** every access is redirected. Make the field `private` in the same commit
and let the compiler expose affected source sites, checking inherited-field fallback too; the framework half needs the string
search, because JPA field access, Jackson and anything binding by field name reach past the
accessor.

This is the enabler for Replace Derived Variable with Query, Encapsulate Collection
(`techniques.md`) and Replace Primitive with Object. For mutable shared data it can make the
access protocol easier to enforce, but accessors are not a prerequisite for synchronization
and do not create thread safety. Guard the whole required compound operation under the same
lock or another suitable atomic protocol; separately synchronized getters and setters alone
do not protect a `get`/modify/`set` sequence. Retain an already adequate lock boundary rather
than adding indirection merely to synchronize; java-concurrency (Java Memory Model) owns that argument.

## Separate Query from Modifier

A method that returns a value _and_ changes state splits into a query and a command.

**Why it matters more than it looks:** callers start calling the query from logging,
assertions and debuggers, and every such call currently mutates. Splitting removes a class
of Heisenbug — but only if the split is real; leaving the query returning a cached value the
command populates recreates the coupling.

**Precondition:** enumerate the call sites and classify each as wanting the value, the
effect, or both, and convert each in the same commit. A site whose intent you cannot read
gets a characterisation test first — splitting it blind silently deletes the mutation for
that caller.

**Where it does not apply:** operations whose return and update form one required contract.
`ConcurrentMap.putIfAbsent` and `AtomicInteger.getAndIncrement` provide atomic operations;
splitting them into a query followed by a mutation can introduce a race. The default
`Map.putIfAbsent` has no atomicity guarantee, and `Queue.poll`'s concurrency guarantees depend
on the implementation. Inspect the concrete collection and surrounding synchronization rather
than inferring thread safety from the method name. Even under confinement, a `poll` that returns
the removed element is a cohesive operation and need not be split for style.
See the [Map default-method contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/Map.html)
and [ConcurrentMap atomic contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/ConcurrentMap.html).

## Parameterize Function

Several methods differing only in a literal merge into one taking that value.

**Precondition:** the bodies are otherwise identical, and the parameter is a _value_ rather
than a switch over behaviour. The inverse — splitting one function back into named ones when
the parameter selects behaviour — is Remove Flag Argument below. Older sources call that
inverse _Replace Parameter with Explicit Methods_; it is the same refactoring under its
former name, not a separate one.

## Remove Flag Argument

`process(order, true)` becomes `processImmediately(order)` and `processDeferred(order)`.

**Precondition:** the flag selects between distinct behaviours, not a genuine two-valued
property (`withRetries(true)` in a builder is a property, and fine). Steps: extract the
shared body first; add the two named methods delegating to the flagged one; migrate call
sites, resolving each literal; inline the flagged method into each. Where some caller passes
a variable, the flag stays for that path and the boolean lives at exactly one `if`.

**Cost:** two entry points where there was one — and duplication if the shared part was not
extracted first, which is why that is step one and not step three.

## Preserve Whole Object / Replace Parameter with Query / Replace Query with Parameter

Three ways to move the same decision: who fetches the data.

**Preserve Whole Object** — pass the object rather than three values pulled from it.
Precondition: the object is immutable, or mutation cannot race/change the values during the call.
For a JPA entity, either all required state is initialized or the callee runs in an intended
persistence context; otherwise replacing scalar snapshots with an entity can introduce
`LazyInitializationException`, extra SQL, or a later snapshot. Across a serialisation boundary it
can also put more state on the wire, which is a contract change and sometimes a disclosure
(enterprise-application-architecture (Remote Facade and DTO)).

**Replace Parameter with Query** — drop a parameter the callee can derive. Precondition: the
callee can reach the value _and_ the value cannot differ from what the caller intended; not
available when the caller deliberately passes an overridden or snapshotted value. If the
callee reaches it remotely, the step adds a call and a new failure mode per invocation — the
wrong direction across a process boundary (distributed-systems (Distribution boundaries)).

**Replace Query with Parameter** — the inverse, and the one that pays most often: it removes
a dependency from the callee, making it a function of its arguments for that dependency and
testable without wiring. Push the dependency up until it reaches code that already has it.
This is the mechanical core of enterprise-application-architecture (Humble objects and functional core).

## Remove Setting Method

Delete a setter for a field that must not change after construction, moving the value into
the constructor.

**Precondition:** no framework needs it, and the two common ones differ. Jackson can use creators,
records, fields or property mutators depending on mapper/module configuration; prove the deployed
binding mode with a serialization test rather than assuming `-parameters` is sufficient. JPA with
field access never needed the setter, but a portable entity **does** require a
public-or-protected no-arg constructor, and no configuration lifts that requirement, so an
`@Entity` reaches neither a record nor all-final fields. Removing a setter is
binary-breaking for out-of-reach callers.

Where it does fit, the end state is a record or a final-field class; [immutability](../immutability/guide.md) owns
how far to take it.

## Replace Constructor with Factory Function

A `new` call becomes a named static factory: `LedgerEntry.settlement(...)`. When factories
are worth introducing is in `techniques.md`; the mechanics are here.

Returning a cached instance or a subtype is what the factory _enables_, not part of this
step: `new` guarantees a fresh object, and caching changes `==`, identity-keyed maps and
what a `synchronized (obj)` block locks. Introduce the factory in one commit; change what it
returns in another.

**Cost:** unless the constructor's visibility can be reduced afterwards, both forms exist
and new call sites must be steered by review. Check the actual construction contract:
a portable JPA entity retains its public or protected no-arg constructor, but that does not
require every application constructor to remain public. Jackson can use a static factory marked
with `@JsonCreator`; it does not universally require a public constructor or a no-arg one.
Preserve creator mode, property names, defaults and failure behavior under the deployed mapper
configuration, and exercise deserialization before retiring a construction path. See
[Jackson's creator contract](https://github.com/FasterXML/jackson-annotations/blob/2.20/src/main/java/com/fasterxml/jackson/annotation/JsonCreator.java).
Reducing visibility is source- and binary-breaking for external callers, so on a published type
it remains a migration governed by the compatibility policy.

## Replace Command with Function

A command object whose only job is `execute()` on state passed at construction collapses
into a function.

**Precondition:** one public operation, no lifecycle, no state outliving the call. Where the
object exists to be queued, retried, serialised or undone, the object _is_ the design —
collapsing it deletes the mechanism (distributed-systems (Task queues)).
