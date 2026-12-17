# Dependency-breaking catalogue

Feathers, _Working Effectively with Legacy Code_ (2004), chapter 25, regrouped by the obstacle
that sends you looking (the book's own order is alphabetical), with page numbers from its table of
contents. The one-line descriptions and Java risk judgments are this guide's interpretations;
the technique names and pages are verified against the publisher's sample. The full technique
chapters were not inspected, so these judgments are not attributed to Feathers.

Every technique **in chapter 25** is meant to be applied without tests (p. xxi) — the chapter-6
techniques at the end of this file are a different thing. That is exactly why each row carries a
cost. Apply the cheapest one that removes the obstacle, and no more.

## Constructor and parameter techniques

| Technique                    | p.  | What it does                                                                                                        | Cost / caveat                                                                                                       |
| ---------------------------- | --- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Parameterize Constructor** | 379 | The collaborator the constructor `new`s becomes a constructor parameter                                             | A delegating old constructor can preserve callers; still check evaluation order, failures and ownership             |
| **Parameterize Method**      | 383 | Same move at method level: the object the method creates internally becomes an overload parameter                   | An extra caller contract; plan removal only if the overload is temporary                                            |
| **Adapt Parameter**          | 326 | The parameter's type is untestable (`HttpServletRequest`, a vendor SDK type); wrap it in a narrow interface you own | Keep the adapter narrow, but check argument mapping, exceptions and ownership; delegation alone does not prove them |
| **Primitivize Parameter**    | 385 | Add a helper operating on primitive data, so new logic is testable even though the class is not                     | Primitive arguments can lose domain meaning; preserve their mapping and track removal if this is a temporary bridge |

**Keep resource lifetime at the seam.** Injecting a long-lived collaborator can be appropriate;
injecting one connection or stream is different from opening and closing a resource on each call.
For per-operation acquisition, prefer an existing provider or a narrow factory invoked at the
original acquisition point, retaining the operation's cleanup. State that the factory returns an
operation-owned usable resource; `Supplier<T>` alone does not promise a fresh instance, and its
`get()` cannot declare checked exceptions. Keep an existing checked acquisition failure contract
with an appropriate factory interface instead of wrapping it merely to fit `Supplier`.

If a resource is borrowed from a caller or shared owner, the seam must not silently transfer
closing responsibility. Compare the production and injected paths for acquisition frequency,
argument/effect order, failure timing and cleanup on success and failure. A fake that tolerates
reuse after `close()` can hide a broken lifetime. Use a recording/failing test resource for these
checks, and qualify what remains untested about the real adapter.

## Hierarchy techniques

| Technique                               | p.  | What it does                                                                                                     | Cost / caveat                                                                                                             |
| --------------------------------------- | --- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Subclass and Override Method**        | 401 | Subclass the class under test _in the test_, overriding whatever is untestable                                   | Blocked by `final` classes/methods; a sealed hierarchy needs a permitted extension path                                   |
| **Extract and Override Call**           | 348 | Move an untestable call into its own method, then override that method in a test subclass                        | Adds an override contract; constrain test-only use and plan removal if temporary, or preserve a supported extension point |
| **Extract and Override Factory Method** | 350 | The `new` in the constructor moves to an overridable `protected` method                                          | Same, plus the initialisation order is now partly the subclass's business                                                 |
| **Extract and Override Getter**         | 352 | The field becomes reachable only through a getter the test subclass overrides                                    | Lazy acquisition can change initialization and failure timing; inspect direct field reads and the first access            |
| **Pull Up Feature**                     | 388 | Pull the testable cluster of methods into a new abstract superclass, leaving the untestable dependencies below   | A new type in the hierarchy that exists for testing                                                                       |
| **Push Down Dependency**                | 392 | The inverse: push the problematic dependency down into a new subclass, making the original abstract and testable | The original class becomes abstract — a source-compatible change only if nothing instantiated it directly                 |

## Interface techniques

Hierarchy cautions: sealed types restrict permitted direct subclasses rather than banning all
test subclasses; final classes/methods still block overriding. Calls to overridable methods from
constructors dispatch before subclass initialization completes. Check initialization order before
choosing Extract and Override Factory Method. Changing a concrete class to abstract also needs
binary, reflective and framework compatibility review, not just a search for `new` expressions.

| Technique               | p.  | What it does                                                                                       | Cost / caveat                                                                                                                                                                                                               |
| ----------------------- | --- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Extract Interface**   | 362 | Extract **the subset of methods the client actually uses** into an interface the client depends on | Extracting the whole class surface produces an interface that documents nothing — the subset is the whole point. Java-specific cost: a package-private method must widen to `public` to implement the interface             |
| **Extract Implementer** | 356 | Rename the _class_ to `…Impl` and make the original name an interface                              | Use when client type references should retain that name as an interface. Existing `new` sites need the renamed class. Unchanged imports do not preserve class identity: also check binary, reflective and framework callers |

**Choose from the required caller contract.** If a configured or external caller requires the
concrete `RateGateway` identity, retain that class name and extract a new narrow `Rates` interface.
Extract Implementer fits an authorized migration of the old name to an interface, with construction
sites and reflective/framework configuration migrated too. Do not infer that authorization from
an unchanged import or a request to make the class testable.

Extract Interface can also break callers without renaming the class: replacing
`Client(RateGateway)` with `Client(Rates)` changes the constructor's binary descriptor. A rebuilt
source caller may succeed while an existing binary gets `NoSuchMethodError`, and
`getConstructor(RateGateway.class)` still requires that exact parameter type. When those contracts
must survive, retain the old overload delegating to the new one, or keep the seam behind the
existing API. Check overload/DI selection as well as the injected path. Verify by running a caller
compiled against the old API against the revised classes **without recompiling it**, and by
exercising the required reflective lookup. When coordinated migration is authorized instead,
rebuild and check the affected consumers; report unavailable external callers as unverified.

## Static and global techniques

| Technique                                | p.  | What it does                                                                                    | Cost / caveat                                                                                                                       |
| ---------------------------------------- | --- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Expose Static Method**                 | 345 | Expose state-independent logic through a static helper; retain the instance entry when needed   | Check class initialization, dispatch and binary compatibility; see below                                                            |
| **Introduce Instance Delegator**         | 369 | Add an instance method forwarding to the static, so callers can be given a substitutable object | One extra type; the static remains for every other caller                                                                           |
| **Encapsulate Global References**        | 339 | Wrap a global or static in a class, so references go through one replaceable object             | Every reference site changes                                                                                                        |
| **Replace Global Reference with Getter** | 399 | Every read of a global becomes a `protected` getter call, overridable in a test subclass        | Another test-only `protected` member                                                                                                |
| **Introduce Static Setter**              | 372 | `static void setInstanceForTesting(...)` on a singleton                                         | Creates a mutable global: constrain callers, isolate simultaneous use, restore state on failure and track removal if temporary      |
| **Supersede Instance Variable**          | 404 | A setter replacing an already-constructed collaborator                                          | Mutable replacement needs controlled initialization, use and ownership; prefer constructor injection where the lifecycle permits it |

For Expose Static Method, keep an existing instance method delegating to a differently named
static helper when caller or override contracts require it. Ignoring instance fields does not
make the existing method's dispatch contract static. Changing a non-private method between
instance and static can break precompiled callers; preserve required synchronization too.

Calling a static helper still initializes its declaring class and required superclasses. If
the obstacle is a static field initializer or static block doing I/O, making a method static
in that class does not bypass it. Compare a separately initialized helper or an earlier seam,
and inspect the production initialization effects before claiming the test point is reachable.

## Method-body techniques

| Technique                   | p.  | What it does                                                                                                  | Cost / caveat                                                                                                                 |
| --------------------------- | --- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Break Out Method Object** | 330 | A long method with tangled locals becomes a class whose fields are those locals and whose `run()` is the body | The result is still a mutable field-bag, because the locals must mutate. Records help the _parameters_, not the method object |
| **Link Substitution**       | 377 | Swap the implementation at link/classpath time                                                                | Distinguish hidden classpath shadowing from supported provider selection; verify the configuration and actual consumer path   |

## No Java equivalent

`Definition Completion` (337) and `Template Redefinition` (408) are C/C++. `Text Redefinition`
(412) is for dynamic languages. `Replace Function with Function Pointer` (396) is C — the Java
analogue is a `Supplier<T>`, `Function<A,B>` or `IntUnaryOperator` field or parameter, which since
Java 8 gives a single-method behaviour seam with no interface declaration at all.

## When there is no time — chapter 6

These four are not in chapter 25 and are not dependency-breaking. They are the "I have two days"
answer.

| Technique         | p.  | What it does                                                                                                  | When                                            |
| ----------------- | --- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Sprout Method** | 59  | Write the new behaviour as a new, fully tested method; call it from one line inside the untested body         | The new behaviour fits inside the existing flow |
| **Sprout Class**  | 63  | Same, when the new behaviour needs state, or the host class cannot be instantiated at all                     | The host is beyond reach today                  |
| **Wrap Method**   | 67  | Rename the original; the new method takes the old name and calls both the original and your new tested method | The new behaviour must happen _around_ the old  |
| **Wrap Class**    | 71  | A decorator implementing the same interface, holding the legacy object, adding behaviour before or after      | Required callers must go through the wrapper    |

Tests of the added unit do not establish the legacy body's behavior. Check the integration
placement, ordering and failure path, and report what the existing body still leaves untested.

**Wrapping does not automatically intercept every call.** Decide whether the added effect belongs
once per external operation or on each invocation. If the renamed body still calls the old name
recursively, it re-enters the wrapper; retargeting that call to the renamed body changes which
overrides can run. Existing overrides can bypass a base-class wrapper. With Wrap Class, self-calls
on the wrapped object do not pass through the decorator. Inspect the actual call paths and retain
required dispatch, ordering and failure behavior. Use a representative recursive or overriding
caller when present, asserting the intended effect count as well as the result; do not rename
calls mechanically to make that count pass. If the boundary cannot be established safely, choose
a reachable outer wrapper or narrow the integration point.

## Sources

Technique names and page numbers: Michael Feathers, _Working Effectively with Legacy Code_
(Prentice Hall, 2004, ISBN 0-13-117705-2), chapters 6 and 25, pages read from the
[publisher's sample front matter](https://ptgmedia.pearsoncmg.com/images/9780131177055/samplepages/0131177052.pdf).
The introduction supports the purpose of dependency-breaking changes before tests; the sample
does not supply chapters 6, 23 or 25. The one-line descriptions, cost columns and Java verdicts
are this guide's interpretations, not verified chapter-level quotations or author appraisals.

- [JLS 21, class initialization](https://docs.oracle.com/javase/specs/jls/se21/html/jls-12.html#jls-12.4.1):
  invoking a static method still initializes its declaring class.
- [JLS 21, static-method binary compatibility](https://docs.oracle.com/javase/specs/jls/se21/html/jls-13.html#jls-13.4.19):
  changing instance/static status can break existing binaries.
- [JLS 21, method and constructor parameters](https://docs.oracle.com/javase/specs/jls/se21/html/jls-13.html#jls-13.4.14)
  and [Java 11 Class.getConstructor](<https://docs.oracle.com/en/java/javase/11/docs/api/java.base/java/lang/Class.html#getConstructor(java.lang.Class...)>):
  changing a parameter type replaces a signature; reflective lookup matches declared parameter types.
- [Java 21 Supplier](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/function/Supplier.html)
  does not guarantee a distinct result and declares no checked exception on `get()`;
  [AutoCloseable](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/AutoCloseable.html)
  defines cleanup and does not require repeated `close()` calls to be harmless.
- [JLS 21, method invocation](https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.12)
  distinguishes compile-time overload selection from runtime method dispatch; compile success
  alone does not prove the selected target was preserved. The wrapping cautions above apply these
  receiver and dispatch rules to recursive calls, overrides and decorators.
- [Martin Fowler, Legacy Seam](https://martinfowler.com/bliki/LegacySeam.html):
  an enabling point must actually select the alternate behaviour for the consumer.
