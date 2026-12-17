# Catalogue: coupling smells between classes

Same format as `catalogue-within.md`. These smells are about where behaviour and knowledge
live relative to the data they concern.

## Feature Envy

- **Looks like:** a method whose body is mostly `other.getX()` calls, computing something
  from another object's data — fee calculation in a service reading five accessors of
  `Merchant`.
- **Detect:** count references per method to foreign data versus own state; a method
  touching one foreign object more than `this` is a candidate.
- **Not it when:** deliberate separations — mappers, serialisers, and read-side
  projections _exist_ to read another object's data. A record's data being read
  everywhere is its job.
- **Fix:** Move Method to the envied class; Extract Method first when only part of the
  method envies.

## Shotgun Surgery

- **Looks like:** one conceptual change — "add a payment method" — edits seven files
  every time.
- **Detect:** change history, not code shape: recurring co-change sets in `git log`.
  Ask "what did the last three such changes touch?" Inspect the semantic edits: repeated
  changes to one policy in several independently maintained places support the finding;
  repeated formatting commits touching those same files do not. Generated outputs following
  one source-of-truth change are not independent copies of that decision.
- **Not it when:** the fan-out is intentional registration per layer and each edit is
  adequately checked. Variant-enumerating switches without catch-alls expose missing cases
  on recompilation; sealing alone does not verify registrations, old binaries or runtime wiring.
- **Fix:** Move Method / Move Field to gather the scattered concept; Introduce
  Factory/Strategy so new variants register in one place.

## Divergent Change

- **Looks like:** the mirror image — one class edited for many unrelated reasons: tax
  rules on Monday, retry policy on Tuesday, formatting on Friday.
- **Detect:** change history of a single file spans unrelated ticket types; the class
  imports from several unrelated domains.
- **Not it when:** a composition root or configuration class — its single responsibility
  _is_ wiring everything, so it changes with everything.
- **Fix:** Extract Class along the reasons for change.

## Message Chains

- **Looks like:** `order.customer().account().manager().email()` — logic navigating a
  structure and coupling to every hop.
- **Detect:** dots crossing _object boundaries with distinct owners_, not dot count.
- **Not it when:** fluent builders and streams (one designed API, not navigation), or
  chains within one aggregate of records built for destructuring. Depth on the
  distinction is [Law of Demeter](../law-of-demeter/guide.md)'s.
- **Fix:** Extract Method + Move Method so the owner answers the question; add the
  query the caller actually needs.

## Middle Man

- **Looks like:** a class whose methods all delegate one-for-one to a field; wrappers
  wrapping wrappers.
- **Detect:** a substantial part of the public surface delegates one-for-one while callers gain
  no narrower contract, translation, policy, telemetry or substitution boundary. Ratios locate
  candidates; they do not establish intent.
- **Not it when:** the wrapper is a boundary on purpose: an anti-corruption layer, a
  port implementation, a facade narrowing a wide API, or a Demeter-driven wrapper that
  actually changes the contract.
- **Fix:** Inline Class; let callers hold the real collaborator. (Wrapper explosion as a
  Demeter failure mode is [Law of Demeter](../law-of-demeter/guide.md)'s topic.)

## Refused Bequest

- **Looks like:** a subclass overriding inherited methods to throw
  `UnsupportedOperationException`, or ignoring most of what it inherits;
  `ReadOnlyRepository extends CrudRepository` refusing `save`.
- **Detect:** overrides that throw or no-op; subclass uses a small fraction of the
  parent's surface.
- **Not it when:** a documented partial implementation contract the platform itself
  defines (e.g. immutable implementations of mutable collection interfaces) — still a
  cost, but a chosen one, not an accident.
- **Fix:** Replace Inheritance with Composition; or push the refused members down so the
  supertype promises only what all subtypes honour.

## Inappropriate Intimacy

- **Looks like:** two classes reading each other's fields, bidirectional references,
  package-private access used as a back channel, tests reaching into another class's
  internals.
- **Detect:** mutual imports; one class breaking when the other's _private_ structure
  changes.
- **Not it when:** an aggregate root and its interior parts — the intimacy is inside one
  consistency boundary and the interior is not public.
- **Fix:** Move Method/Field to put behaviour with data; Encapsulate Collection; make one
  direction of the relationship the owner.

## Switch Statements (pre-sealed)

- **Looks like:** the same `switch`/`if-else` over a type tag or enum repeated in several
  places — pricing here, validation there, rendering elsewhere — each new variant means
  finding them all.
- **Detect:** two or more switches over the same discriminator in different classes;
  a `default` arm doing "nothing" so new variants pass silently.
- **Not it when:** a cohesive exhaustive switch over a sealed type or enum — variants
  enumerated without catch-alls expose missing cases on recompilation. See
  `modern-java.md` before flagging any switch.
- **Fix:** Replace Conditional with Polymorphism, or with sealed + exhaustive switch —
  the choice between them is [refactoring](../refactoring/guide.md)'s decision table.

## Null-heavy APIs

- **Looks like:** methods returning null for "not found", null-accepting parameters
  meaning "default", callers wrapped in `if (x != null)` pyramids; `Map<String,Object>`
  payloads where half the values may be null.
- **Detect:** grep call sites for immediate null checks; a return type whose absence
  case is undocumented. Compare the declared nullness, reachable producer paths and consumer
  handling. A returned null that violates a non-null contract is a correctness defect, not
  merely a request for a tidier return type.
- **Not it when:** absence is intentional, documented and handled by the supported callers,
  including an explicit nullable return or a platform API's existing contract. Neither hot-path
  status nor a `@NullMarked` annotation establishes runtime safety; inspect its actual scope,
  explicit nullable exceptions and configured enforcement. JSpecify annotations describe
  nullness; they do not themselves add runtime guards
  ([JSpecify user guide](https://jspecify.dev/docs/user-guide/)).
- **Fix:** detection only here — pass the producer declaration, null meaning, consumer paths and
  checker/runtime evidence to [null safety](../null-safety/guide.md) for a compatible contract correction. If evidence is missing,
  report the unresolved path and appropriate boundary test without prescribing a new representation.
  Optional as a return type is [Optional](../optional/guide.md)'s; consuming a platform API does not excuse incorrect
  handling of its permitted null result.

## Excessive / leaky abstraction

- **Looks like:** an interface per class, a `Repository` whose methods take SQL
  fragments, a "generic" event bus where every consumer casts payloads, layers that
  each add one prefix to a call.
- **Detect:** leak — callers must know the concrete implementation to use the
  abstraction correctly (they catch its specific exceptions, pass its specific hints).
  Excess — removing the layer changes no caller except an import.
- **Not it when:** the indirection is a real seam: a second implementation exists, or
  the boundary isolates a volatile dependency.
- **Fix:** Inline Class / collapse layers; for the leak, redesign the contract so
  callers depend only on it (boundary design is [API design](../api-design/guide.md)'s).

## Global Data

- **Looks like:** `public static` mutable fields, a singleton with setters,
  `System.setProperty` in business code, a static mutable `Map` used as a cache, a
  `ThreadLocal` carrying ambient request state.
- **Detect:** the set of modification points is unbounded — search for writes and they are
  everywhere. Corroborate from the tests: they need a reset between runs, or they pass
  alone and fail together.
- **Not it when:** immutable constants; a stateless container-managed singleton; a
  request-scoped value carried deliberately (java-concurrency (Scoped values)). Static is not the smell;
  static **and mutable and reachable from anywhere** is.
- **Fix:** Encapsulate Variable first — one access point is the precondition for every
  other move — then narrow the scope, or inject the value.

## Alternative Classes with Different Interfaces

- **Looks like:** two classes doing the same job with different method names and shapes;
  two vendor adapters whose surfaces diverged; callers holding an `if/else` to pick
  between them.
- **Detect:** you can describe both in one sentence without an "and"; call sites are
  copy-paste of each other differing only in method names.
- **Not it when:** they genuinely do different things and only rhyme. Unifying those
  produces a lowest-common-denominator interface that fits neither, which is the
  wrong-abstraction failure — [DRY, KISS and YAGNI](../dry-kiss-yagni/guide.md) owns whether merging pays.
- **Fix:** Change Function Declaration to align the signatures, Move Function to even out
  what each side does, and only then Extract Superclass or a shared interface.

## Data Class

- **Looks like:** a domain type exposes mutable state while invariants and repeatedly co-changing
  computations over that state are scattered through services.
- **Detect:** neighbours show Feature Envy toward it, bypass its invariants, and repeat a
  derivation that changes with the data's own rules. Getter count alone is not evidence.
- **Not it when:** the type is data by design — a DTO at a boundary
  (enterprise-application-architecture (Remote Facade and DTO)), an event payload, a persistence projection, or a record modelling a
  value — or when orchestration policy properly belongs to an application/domain service. An
  anemic object is a smell only when misplaced behavior and unenforced invariants are evidenced.
- **Fix:** Move Function into it, Encapsulate Collection, Replace Derived Variable with
  Query when that type should own the behavior. Retain intentional data representations;
  a domain value can be a record, and a projection may need its existing class/API/mapping
  contract. Neither role mandates a representation change.
