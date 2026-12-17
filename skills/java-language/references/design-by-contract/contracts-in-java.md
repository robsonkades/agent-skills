# Contracts in Java 25

## Mapping contract elements to language mechanisms

| Contract element                                                     | Mechanism when it fits                                                                                                                                                                             | Relevant alternative                                                                                                |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Precondition on a value's _shape_ (positive, non-empty, well-formed) | Validating type with constructor checks, subject to non-null reference and ownership conditions below                                                                                              | Explicit entry check with a stable failure contract; actual values only when bounded and non-sensitive              |
| Precondition on the _receiver's state_ ("must be open")              | Model states as types (sealed `Open`/`Closed` with the method only on `Open`)                                                                                                                      | `IllegalStateException` at entry, named in `@throws`                                                                |
| Class invariant                                                      | Constructor/factory establishes it; immutable state prevents ordinary mutators from violating it. JEP 513 (Java 25) permits argument checks before `super(...)` but does not prevent `this` escape | Every mutator prepares then commits valid state; assertion or unconditional internal check according to consequence |
| Postcondition                                                        | A test per documented guarantee; unconditional check where unsafe continuation would corrupt durable/security-critical state                                                                       | `assert` for cheap diagnostics in controlled runs                                                                   |
| Contract of an operation with several _expected_ outcomes            | Sealed result type; each variant states an outcome. Recompile exhaustive consumers to detect newly uncovered variants                                                                              | Existing exception/result convention where a new sealed hierarchy would add needless migration cost                 |

A type-carried invariant is stronger across ordinary typed construction paths: it cannot be
forgotten at a second call site and documents itself in signatures. It is not absolute proof
across unsafe reflection, custom deserialization, ORM hydration or corrupted persisted data.
Its costs: one more type and mapping/versioning surface; wrapping may allocate, though escape
analysis can eliminate some short-lived objects, so measure a performance-sensitive path.

The wrapper reference can still be null, and mutable components can invalidate a previously
checked condition. State types alone cannot invalidate an old `Open` alias after a resource
closes: use ownership/lifecycle enforcement and runtime state checks when aliases can survive.
Likewise, adding a sealed variant affects recompiled switches whose existing cases no longer
cover the hierarchy, not every caller; old binaries need separate compatibility review.

## The Javadoc contract

The contract is the promise, not a description of the current code:

```java
/**
 * Reserves {@code quantity} units against available stock.
 *
 * @param quantity the amount to reserve; must not be {@code null}
 * @return a new level with the reservation applied; available() decreases by
 *         exactly {@code quantity.units()}
 * @throws InsufficientStockException if {@code quantity.units() > available()}
 */
```

- `@throws` for failures a caller is expected to anticipate is API. Adding a failure outside
  previously allowed outcomes weakens the guarantee; documenting an existing permitted failure
  may clarify it. A guard for already excluded input does not by itself strengthen a precondition,
  but must preserve promised exception types, state effects and externally relied-on behavior.
- Adding a checked exception not covered by the existing `throws` clause can force callers to
  catch or declare it on recompilation. Adding `FileNotFoundException` alongside `IOException`
  adds no exception-checking obligation. Changing `throws` alone preserves binary compatibility;
  this does not prove behavioral compatibility. Classify these dimensions separately.
- Do not document incidental behaviour (iteration order, an accidental tolerance for
  null) unless you intend to promise it forever; once written, callers may rely on it.
- In a JSpecify `@NullMarked` scope, unannotated class/array type uses normally exclude null,
  while an unannotated type variable retains the substituted argument's nullness. Resolve the
  actual type and annotation scope with compliant tooling; outside a declared convention,
  silence is ambiguity, not a portable non-null contract. Annotations alone do not add runtime checks.

## Exceptional outcomes and observation points

A normal-return postcondition says nothing by itself about the state after an exception.
For each anticipated failure, document what the caller may observe and do next. A mutable
interval promising `lower <= upper` and "unchanged on rejected replacement" must validate both
new endpoints before assigning either. A batch operation that instead promises a valid accepted
prefix may retain that progress; imposing rollback would add a different contract and cost.
Neither guarantee follows from the exception class or the presence of a `throws` clause.

The distinction occurs in the standard library: `System.arraycopy` leaves the destination
unchanged for invalid bounds, but an incompatible reference element can cause
`ArrayStoreException` after a prefix was copied. Read the exact failure condition before
equating "throws" with "nothing happened". These are specified outcomes, not evidence that
every API should permit partial progress.

Check every observation point, including a listener, comparator or overridable method invoked
mid-operation. Java monitors are reentrant: a callback on the same thread can reenter another
`synchronized` method on the object and observe an intermediate invariant violation. Establish
valid state before calling out, and specify the outcome if the callback throws after the change
has committed. Moving a callback does not roll back its external effects. For shared state,
validating before field assignments alone is not a concurrent atomicity guarantee; inspect the
ownership/synchronization contract separately.

Verify rejection and injected callback failure by reading the object afterward, not merely
checking the thrown type. Do not add blanket `catch (Throwable)` rollback to claim recovery
from arbitrary VM failure. The recovery mechanism belongs to [exception design](../exception-design/guide.md); this review
establishes the promise it must satisfy.

## Completion is a separate contract boundary

A method returning `CompletionStage<Receipt>` can return normally before its work completes.
State the immediate promise (such as a non-null stage), the successful-completion promise
(such as a validated receipt), and exceptional-completion effects separately. Distinguish
synchronous rejection from a failure delivered through the returned stage; changing that
channel can break callers even when the exception class is unchanged.

Trace which stage the caller actually receives. In this partial Java 25 snippet, `load()`
returns a `CompletableFuture<Receipt>` and `checkReceipt` throws for an invalid receipt:

```java
CompletableFuture<Receipt> loaded = load();
loaded.thenAccept(this::checkReceipt);
return loaded;
```

The check belongs to a new dependent stage. Its failure does not turn the original future's
successful result into failure, including when `loaded` was already complete when the check
was attached. If successful completion promises a checked receipt, return a dependent stage
that performs the check and returns the receipt. If required work itself returns a stage,
compose that completion rather than merely starting it. Do not add blocking `join()` to the
API just to make the postcondition appear synchronous; graph construction and execution
policy belong to java-concurrency (CompletableFuture).

An API promising only acceptance may legitimately complete before later work. Preserve that
contract and its separate failure owner rather than silently strengthening it to completed
processing. Likewise, a checker failing after a write cannot promise that the write was undone.
Test the exact caller-visible stage with pending and already-completed upstream futures,
valid and invalid results, and upstream failure. Observe whether failure is thrown at the call
or reported at completion; asserting only that the method returned a future misses the promise.

## Behavioural subtyping — the rules and their concrete violations

An override stands in for the supertype's contract wherever the supertype is expected.
It may **require less and promise more**, never the reverse. Java's compiler checks signature-level
constraints such as return-type covariance and checked-`throws` compatibility, not these semantic
guarantees.

Violations that compile cleanly:

- **Strengthened precondition**: `DiscountPolicy.discountFor(Order)` documents "any
  order; may be empty"; `LoyaltyDiscount` overrides it and throws
  `IllegalArgumentException` on empty orders. Every caller holding a `DiscountPolicy`
  is now one implementation-swap away from a crash.
- **Weakened postcondition**: the interface promises a value in `[0, order.total()]`;
  an override returns a discount larger than the total, and the checkout that
  subtracted it goes negative.
- **Weakened invariant via mutation**: a subclass adds a mutator that puts the object
  in a state the base class's methods assume impossible (the classic
  `Rectangle`/`Square` failure, in whatever domain shape it arrives).
- **Unchecked-exception widening**: `throws` narrowing is compiler-checked only for
  checked exceptions; an override can compile while adding an unchecked failure the inherited
  contract excludes. Compare the permitted conditions and outcomes, not just exception class names.

## Detection heuristics

- An override containing a validation the supertype's method neither performs nor
  documents.
- `instanceof` checks in _callers_ of a polymorphic method — callers have learnt that
  implementations differ in contract, and are compensating.
- Javadoc saying "must" or "should" about parameters with no corresponding check or
  `@throws` — a contract asserted but not enforced anywhere.
- The same `if (x <= 0) throw` repeated at every method taking the same conceptual value
  — an invariant begging to be a type.
- `assert` on a parameter of a `public` method — a precondition demoted to a sometimes-
  comment.
- A `default` or covering type-pattern case silently handles variants whose consumer contract
  requires individual policy review. Source exhaustiveness alone does not establish that review;
  a deliberately tolerant fallback can be correct.

## False positives

- **A stricter input requirement in a _new_ method** need not strengthen an inherited
  precondition. Its effects must nevertheless preserve inherited invariants and allowed
  state histories; a new mutator can violate the supertype contract without overriding anything.
- **An override that throws more precisely** — same condition, more specific type whose
  supertype the contract already declared — is not a strengthened precondition; the set
  of rejected inputs is unchanged.
- **`UnsupportedOperationException` from an interface's documented-optional operation**
  (`List.add` on `List.of(...)` results) is within contract _because the interface says
  so_. For a new API, check whether clients can discover supported capabilities and handle
  the documented failure. Separate capability interfaces when that improves actual use;
  optional operations alone do not prove a substitutability defect.
- **A documented choice of failure outcomes** is also part of the contract: `Collection.contains`
  may throw or return false for an ineligible element. An implementation's stronger promise still
  binds it; interface flexibility does not authorize withdrawing its established guarantee.
- **Constructor `requireNonNull` on values "already validated" at the boundary** is not
  redundant defence: the constructor is establishing its own invariant, independent of
  any particular caller's discipline. Where boundary validation itself belongs is
  [defensive programming](../defensive-programming/guide.md)'s territory.
- **A subtype used only concretely** can hide a violation in current call sites, but remains a
  broken substitutability claim. Prefer composition or a narrower honest supertype rather than a
  comment saying it must never be upcast.

## When not to apply

- Do not wrap every primitive in the codebase. A type earns its existence when the
  invariant travels — crosses method or module boundaries. A loop index does not.
- Do not chase full DbC ceremony (invariant checks on entry _and_ exit of every method)
  in ordinary business code; that is what immutability plus constructor validation
  already gives you at a fraction of the noise.
- Postcondition `assert`s in hot paths are usually free when disabled, but their
  _expressions_ must be side-effect-free and cheap to keep enabled in CI — an assert
  that sorts a list to check sortedness changes timing under `-ea` and hides races.
- Private helpers do not need duplicate public Javadoc, but may temporarily see a broken
  representation invariant during a controlled transition. State any additional assumptions
  that affect correctness, especially around callbacks/reentrancy; visibility is not proof
  that the invariant holds on entry.

## Runtime and language references

- [JEP 513: Flexible Constructor Bodies](https://openjdk.org/jeps/513)
- [JLS §8.8.7: constructor bodies](https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html#jls-8.8.7)
- [JLS §14.10: assertions](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.10)
- [JLS §17.1: monitor reentrancy](https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html#jls-17.1)
- [CompletionStage: dependency and exceptional-completion contracts](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/CompletionStage.html)
- [CompletableFuture: completion and dependent-stage behavior](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/CompletableFuture.html)
- [System.arraycopy: unchanged destination versus copied prefix on failure](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/System.html#arraycopy(java.lang.Object,int,java.lang.Object,int,int)>)
- [JLS §11.2.3: exception checking](https://docs.oracle.com/javase/specs/jls/se25/html/jls-11.html#jls-11.2.3)
- [JLS §8.4.8.3: overriding requirements](https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html#jls-8.4.8.3)
- [JLS §13.4.21: binary compatibility of throws clauses](https://docs.oracle.com/javase/specs/jls/se25/html/jls-13.html#jls-13.4.21)
- [Collection: optional exceptions and operations](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/Collection.html)
- [JSpecify nullness specification](https://jspecify.dev/docs/spec/)
