# Generic API and runtime type boundaries

Read for variance, erasure, raw callers, type tokens, arrays and unchecked operations.
Inspect the caller's required type relationship and the runtime producer. Compile
representative calls with `-Xlint:unchecked,rawtypes` under the project's warning policy.

## Eliminate unproven casts

- Prefer a fixed type when no caller needs a parameter. Bind a type variable at the
  narrowest scope relating multiple positions. Use `? extends T` for a producer and
  `? super T` for a sink. Keep exact correlation when reading and writing the same type.
  Avoid wildcard returns that force callers to reconstruct a relationship.
- A wildcard list still permits some mutations. Use an ownership guarantee where needed.
  Use capture helpers for operations on one unknown type. Never copy a list solely to
  silence the compiler when that would alter identity or mutation behavior.
- BAN raw types in new APIs, broad warning suppression and unchecked deserialization
  of parameterized values. Validate every nested element from an untyped source.
  A `Class<T>` token checks the raw runtime class only. For typed registries validate
  on insertion with `type.cast(value)`, define duplicate policy and use reference-class
  tokens. Prefer a record when keys are known.
- For approved plugin discovery without initialization use
  `Class.forName(name, false, loader).asSubclass(Extension.class)` with the intended
  loader and trusted selection. Initialize only after validation. NEVER accept arbitrary
  executable class names from payloads.
- Prefer collections over fabricated generic arrays. Apply `@SafeVarargs` ONLY IF
  no unsafe write or alias escape is possible, including downstream calls. If an
  unchecked conversion is indispensable, isolate it on the narrowest declaration and
  document why every writer preserves the invariant.

## Verify

Compile a valid subtype call and a deliberately invalid consumer. Confirm the latter
fails for the type mismatch. Check raw or malformed runtime input fails at the boundary.
For a published change compare erased descriptors, first bounds, inferred `var` types,
overloads and compiler bridges. Verify warning counts and retained ownership.

[Class loading and type checks](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/Class.html)
