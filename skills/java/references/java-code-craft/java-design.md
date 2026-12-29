# Java Code Craft — design, Effective Java and clean code

Start from a real call and its contract. Keep a simple design when it already
preserves the invariant. Use the following conventions for new code and authorized
refactoring. Identify the caller affected by a proposed change.

## 1. Object creation and static factories

- Prefer a named factory when it distinguishes creation intents, conversion or
  normalization. Keep a clear constructor when a factory would only repeat it.
  Enforce invariants on every reachable creation path.
- Inject collaborators through the constructor. Keep stateful static helpers and
  singletons out of business decisions. Share expensive immutable objects such as
  `Pattern` or `DateTimeFormatter` as `private static final` when their configuration
  is constant across callers.
- Avoid telescoping constructors. With four or more optional settings, check whether
  real callers need independent combinations before adding a builder.
- Give a non-instantiable utility class a private constructor that throws `AssertionError`.
  Prefer copy constructors, `copyOf` or withers to implementing `Cloneable`.
- Use explicit data formats for new protocols. Avoid introducing `Serializable`.
  Preserve required legacy forms until a compatible migration is verified.

## 2. Cohesion and control flow

- Keep one level of abstraction per method. Let orchestration name the steps and
  extract cohesive parsing, mapping or calculation when that clarifies the rule.
- Treat 20–25 lines, more than five constructor dependencies or more than two
  nesting levels as prompts to inspect responsibility. Never split code or report
  a defect on counts alone.
- Use braces and guard clauses. Drop a redundant `else` after an unconditional
  `return` or `throw`. Check cleanup and evaluation order on both exits.
- Apply Command-Query Separation (CQS). A read-only lookup must leave business state
  unchanged even on a miss. Keep a checked transition with its state owner
  (Tell, Don't Ask). Preserve atomic operations that also return an outcome.
- Make nested member classes `static` unless they need the enclosing instance.

## 3. Parameters and names

- Aim for at most four method parameters. Group related inputs into a record or
  value object only when they share an invariant or avoid real call-site confusion.
  Use `CustomerId` or `Money` when a raw value loses a role, unit or validation rule.
- Replace boolean mode switches with explicit methods or an enum. Keep booleans
  representing actual facts. Use distinct names such as `findById` and `findByEmail`
  for confusing overloads.
- Return a result instead of writing through output parameters. Preserve deliberate
  in-place contracts. Copy mutable data retained across a boundary, including arrays
  on input and access. A shallow copy still shares mutable elements.
- Name policy constants and external codes. Replace vague suffixes such as `Manager`,
  `Helper`, `Util`, `Data`, `Info` or `Processor` with the actual role unless mandated.

## 4. Inheritance, object contracts, generics and enums

- Prefer composition. Never call overridable methods from a constructor or implement
  an interface solely for constants.
- For identity equality, base `equals` and `hashCode` on stable identity. Never use
  a later-assigned ID as a resident hash key. Verify lookup through lifecycle changes.
  Limit `toString()` to safe diagnostic fields.
- Prefer `List<T>` to generic arrays. Avoid raw types. Use `? extends T` for producers
  and `? super T` for consumers where callers gain flexibility. Isolate unavoidable
  `@SuppressWarnings("unchecked")` on the narrowest local declaration and explain
  the invariant that makes it safe.
- Use explicit stable codes for persisted enums. Prefer `EnumSet` and `EnumMap` to
  bit fields and `ordinal()` indexing. Preserve existing wire and storage mappings.

## 5. Collections, streams and precision

- Return empty collections for zero results and unmodifiable snapshots by default.
  Use `List.copyOf`, `Set.copyOf` or `Map.copyOf` when null, order and duplicate
  contracts permit. Preserve promised live views and mutable results.
- Prefer `stream().toList()` for unmodifiable lists on Java 16+. Use a collector
  or a loop instead of mutating external state in `forEach`. Use method references
  when they clarify intent and preserve evaluation timing.
- For exact amounts use checked integral minor units or
  [BigDecimal](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/math/BigDecimal.html) with an explicit
  `RoundingMode` when rounding. Avoid binary floating point. For `1.0` and `1.00`,
  `compareTo` returns zero while `equals` distinguishes scale. Test the required
  equality with the actual key or consumer.
- Replace repeated string accumulation in loops with `StringBuilder`, `String.join`
  or `Collectors.joining`.

## 6. Failures and resource ownership

- Validate preconditions before mutation or external calls. Prepare replacement state
  privately. Test a rejected input for unchanged state and zero forbidden calls.
  A later gateway failure can still leave partial effects.
- Use explicit outcomes for ordinary rejections. Translate technical failures once
  at the boundary where the caller needs an application-level decision. Prefer an
  existing exception when it fits. Preserve the cause, interruption and safe context.
  Never swallow a failure. Log once at the handling boundary and avoid log-and-rethrow.
- Use try-with-resources for owned lexical lifetimes. Leave borrowed resources open
  and assign an owner through final use for asynchronous work. Never rely on
  `finalize()` or `Cleaner` for required release. Exercise both body and close failure.
