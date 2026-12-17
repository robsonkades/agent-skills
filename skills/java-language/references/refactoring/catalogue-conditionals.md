# Catalogue: conditional logic

Conditionals are where refactorings change behaviour without changing a single value —
almost always through operand order, short-circuit evaluation, or null. Each entry names
the precondition that keeps the step honest.

A useful sequence when several apply is guard clauses, then named predicates, then consolidation.
Choose the order from the actual control flow and preconditions; an already clear conditional
need not be reshaped to follow this sequence.

The technique not here is Replace Conditional with Polymorphism and its sealed-switch
alternative: that is a design choice with two defensible answers, and it lives in
`techniques.md`.

## Decompose Conditional

A condition or an arm that does not read at the method's abstraction level becomes a named
method: `if (isEligibleForVolumeDiscount(order))` instead of the expression, and
`applyVolumePrice(order)` instead of six lines in the arm.

**Precondition:** preserve the evaluation point, operand order, short-circuiting, call count,
type conversions and resolved calls. An effectful condition can be extracted intact into a
helper called at the same point; effects alone do not require rejecting the extraction.
Keep conditional work inside the helper: replacing `a() && b()` with `both(a(), b())`
evaluates both arguments before the helper starts, even when `a()` is false. If extraction
also moves evaluation, prove that the values, effects and failure order remain unchanged.
A boolean expression that needs a comment is a candidate for a name, provided the new call
does not hide a required effect or introduce overridable/proxied dispatch.

**Cost:** a name and a hop per extraction. Extracting a two-term condition that already
reads cleanly buys nothing.

## Replace Nested Conditional with Guard Clauses

When some branches handle exceptional or trivial cases, return from those early and leave
the main path unindented.

**Precondition:** one arm returns or throws with no shared code after the `if` — that arm
becomes the guard. Where both arms fall through into common code, `if/else` is the honest
shape and a guard clause lies about it.

**Mechanics, and the trap.** Convert **one** condition at a time, compile, run tests. The
silent break is the inversion. De Morgan preserves short-circuiting _positionally_ —
`!(a && b)` is `!a || !b`, and `!b` is still evaluated only when `a` held — so the danger is
not inverting but **reordering the operands while inverting**, which people do because the
other order "reads better":

```java
// before: getProfile() is never called when customer is null
if (customer != null && customer.getProfile().isVerified()) { … }

// CORRECT — operand order preserved, so the null check still runs first
if (customer == null || !customer.getProfile().isVerified()) return DENIED;

// BROKEN — operands swapped while negating; getProfile() runs on a null customer
if (!customer.getProfile().isVerified() || customer == null) return DENIED;
```

**Cost:** multiple exit points. Fine in a short method, a liability in a sixty-line one —
split the method first ([clean code](../clean-code/guide.md) owns that call). Inside a loop, preserve the original
control-transfer target: `continue` skips the rest of the selected iteration, `break` exits
its target loop, switch or labeled statement, and `return` exits the method. Keep labels and cleanup; a
guard that aborts the whole batch must not become a per-item skip. See
[JLS 25 control transfers](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.15).

## Consolidate Conditional Expression

Sequential checks producing the same result merge into one expression, which then extracts
into a named predicate.

**Preconditions:** each branch must end the flow — `return` or `throw`. Where the arms fall
through (`if (a) doX(); if (b) doX();`), merging turns two executions into one whenever both
hold, which is a behaviour change, not a consolidation. Nothing may run between the checks,
and the terminating arms must have the same result, effects and failure contract. Preserve
the operands' order: `if (a()) return x; if (b()) return x;` can become
`if (a() || b()) return x;` even when the predicates have effects, because the same prefix is
evaluated. Reordering, using `|`, or pre-evaluating operands as helper arguments can change
that prefix. Combining arms that throw different exceptions loses an observable distinction.
Compare values, failures and the recorded effect sequence, including a short-circuited operand
and a throwing operand. Java defines these evaluation rules in
[JLS 25 conditional operators](https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.23)
and [argument evaluation](https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.7.4).

## Introduce Special Case

When many call sites check for the same missing value and respond the same way, give the
absence a type that answers those calls. In Java 25 that is a `Missing`/`None` record in a
sealed interface, or a named constant instance.

**Preconditions, both required.** The default must be statable as a rule by someone who
does not read the code ("an unknown customer pays list price"). And the special-case type
must have a contractual answer for every supported operation. A no-op can be correct when it
is the declared absence policy; an invented dummy or silently swallowed required effect is not.
Preserve distinct failures and do not infer from an existing `NullPointerException` that failure
was the intended business rule.

**Prefer `Optional` at method-return boundaries**; a special-case type pays when the value
flows through many collaborators that would each otherwise unwrap it. Optional fields/components
have representation and tooling costs, not a language prohibition; [Optional](../optional/guide.md) owns that
decision. Preserve distinct failure/unknown/not-loaded states rather than flattening them.

## Introduce Assertion

**Distinguish a verified invariant from a new runtime check.**

An assertion normally has no effect when disabled; when enabled, a false condition throws
`AssertionError`. Inspect the actual test and deployment launchers, package/class assertion
settings and class-loader policy; build-tool defaults do not establish production behavior.
Use explicit `-ea`/`-da` controls where those modes are supported, without changing real configuration.

**Precondition:** the asserted expression reads only — no mutation, no I/O, no iterator
advance, no collection copy on a hot path. Check both the condition and detail expression and
their callees for effects or failures. Read-only is necessary but insufficient for preservation:
an assertion that rejects previously supported input changes behavior whenever enabled.

A newly red test disproves the asserted assumption for that input. Resolve the intended
contract separately rather than disabling the assertion or relabeling the new failure as a
behavior-preserving refactoring.

Adding an always-active **throwing** check (`Objects.requireNonNull`, an explicit `throw`)
also needs the old input/failure contract checked. If it newly rejects accepted input or
changes failure timing/type, keep that contract change separate from the refactoring.

## Replace Conditional Chain with Pattern Matching

An `if`/`else if` chain of `instanceof` tests over a closed hierarchy becomes a `switch`
with type patterns and, over a sealed type, an exhaustiveness guarantee.

**The precondition is null.** An `instanceof` chain is null-safe — `null instanceof X` is
`false`, so a null argument falls through to the final `else`. A `switch` on a reference
throws `NullPointerException` unless it has a `case null`, and a `default` label alone does
not match null. Converting therefore changes behaviour for null input unless the null path
is carried across explicitly:

```java
return switch (payment) {
    case null -> Result.rejected("no payment");
    case Card card when card.expiry().isBefore(today) -> Result.rejected("expired");
    case Card card -> authorise(card);
    case Transfer transfer -> settle(transfer);
};
```

Second precondition: the chain's order is preserved. Pattern cases are tested in order, and
the compiler now rejects a case dominated by an earlier one — a dominance error usually
means the original chain had an unreachable branch, which is a finding rather than an
obstacle.

**Record deconstruction is a separate transformation.** The example keeps the original
accessor call in the guard. Replacing it with `case Card(_, var expiry)` invokes component
accessors during pattern matching; these are methods, not direct field reads. A throwing
accessor is wrapped in `MatchException` with the original failure as its cause, whereas a
call in the guard propagates its original failure. Inspect custom accessors and compare
exception types, call counts and effects before combining the transformations. A nested record
pattern does not match a null value at its deconstruction boundary, whereas a `var` component
binding can retain that null. Retain type patterns and explicit calls when these contracts are
not established; deconstruction is appropriate when
accessor and component-matching behavior preserves them. Check a failing accessor as well as
ordinary values — a return-value-only test misses the changed exception contract. See
[JLS 25 pattern matching](https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.30.2).

Avoid `default` when the purpose is sealed exhaustiveness: it converts future missing-policy
diagnostics into fallback behavior. A deliberate partial handler may define that fallback, as
described in `techniques.md`. The proof is compile-time, not runtime forward compatibility: an
old compiled switch receiving a subtype introduced by a newer version of its sealed hierarchy can
throw `MatchException` (`compatibility.md`).
