# Modern Java defaults

Apply to all new and touched Java code. Inspect the locked release and caller contract
before replacing an idiom. Preserve a required older signature at the boundary and report
the specific consumer that prevents migration. NEVER spread a compatibility workaround into
new internals. Leave unrelated legacy code alone.

## Select only supported features

Use the first permanent release as the floor. Check library methods separately from syntax.
A newer toolchain compiling with `--release 17` must still produce Java 17 code.

| Minimum | Use when applicable                                                                                       | Block                                                                       |
| ------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 9 / 10  | `List.of`, `Set.of`, `Map.of` for constants / `copyOf` for shallow snapshots                              | Null elements, duplicate factory keys, lost mutation or iteration contracts |
| 14      | Switch expression for a computed result                                                                   | Assignment in every arm plus redundant breaks                               |
| 16      | Records for transparent values, type patterns for `instanceof`, `Stream.toList()` for unmodifiable output | Bean boilerplate, repeated casts, mutation of the returned list             |
| 17      | Sealed types for a genuinely owned variant boundary                                                       | Sealing an extension API to simplify one caller                             |
| 21      | Record patterns, exhaustive pattern switches, sequenced collections, virtual threads                      | Assuming empty `getFirst()` has the same failure as `get(0)`                |
| 22      | Unnamed variables and patterns where the value is deliberately unused                                     | `_` on Java 21 with preview off                                             |
| 24      | Gatherers for a reusable intermediate transformation                                                      | Requiring preview on 22 or 23 for a cleanup                                 |
| 25      | `ScopedValue` for scoped context, flexible constructor bodies for pre-super validation                    | Importing a preview API because another feature became final                |

**NEVER** infer preview status from a newer release. `StructuredTaskScope` is preview
in Java 25. Use a preview feature ONLY IF the exact release, user or project policy,
compiler, test runner and deployed runtime all support it. Verify against that release's API.
Reject withdrawn string-template syntax. For a lower target use supported code without
changing build flags.

## Check the proposed replacement

- Prefer `record` for immutable component values. Require explicit identity, mutability,
  subclassing, framework construction or incompatible generated semantics to choose a
  conventional class instead. Validate required components in the compact constructor.
  Check mutable referents, generated diagnostics, equality and reconstruction.
- Replace `if (value instanceof Order)` plus `(Order) value` with
  `if (value instanceof Order order)` on 16+. Capture one observation when the original
  receiver is unstable. Preserve intentionally distinct reads and side effects.
- For closed, owned variants choose an exhaustive expression without a catch-all when
  recompilation must expose new cases. Decide null independently. A `default` alone
  does not handle null. Keep explicit fallback for genuinely open protocols. Verify guard
  order and record accessor effects before deconstructing.

```java
// Java 21, preview off
sealed interface Outcome permits Accepted, Refused {}
record Accepted(long id) implements Outcome {}
record Refused(String reason) implements Outcome {
    Refused { java.util.Objects.requireNonNull(reason, "reason"); }
}
static String describe(Outcome outcome) {
    return switch (java.util.Objects.requireNonNull(outcome, "outcome")) {
        case Accepted(long id) -> Long.toString(id);
        case Refused(String reason) -> reason;
    };
}
```

- Use `var` only for locals whose initializer exposes the intended type. Keep explicit
  types for ambiguous factories, target-typed lambdas, empty diamonds and intentional
  widening. Recheck overload selection after any change of inferred type.
- Prefer `java.time` over `Date`, `Calendar` and `SimpleDateFormat`. Use confined
  `StringBuilder` for incremental construction. BAN new `StringBuffer` unless a required
  external signature demands it. A fixed concatenation needs no builder.
- Use `List.of` for fixed non-null elements, `List.copyOf` for an independent non-null
  snapshot, an owned mutable collection for mutation, and `Collections.unmodifiableList`
  ONLY IF a live view or privately copied null-tolerant representation is required.
  Never assume map factory iteration order. Preserve sorted order and comparator semantics.
- BAN new `Optional` fields, components and parameters. Return a non-null Optional only
  for meaningful absence. Validate required references with `Objects.requireNonNull`
  before effects. Keep deliberate external validation errors intact.
- NEVER swallow failures, catch `Exception` generically in application logic or throw
  for ordinary branching. Preserve causes and interrupt semantics. Close owned resources
  on every exit. Do not introduce shared mutable state for convenience.

## Reject accidental cost

Trace the actual data structure, cardinality and number of passes. Prefer a single
iteration over indexed access on an arbitrary list. Check per-element formatting, data
copies, wrappers, repeated parsing, intermediate maps and retained views. Replace repeated
construction of stable decimal or pattern constants with named constants where semantics
permit. Never trade away validation, ownership or encounter order for a shorter pipeline.

Before accepting a modernization, compile with the locked release and test an input that
distinguishes old and new semantics. Report complexity separately from measured performance.

[Language releases](https://docs.oracle.com/en/java/javase/25/language/java-language-changes-release.html)
· [List contracts](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/List.html)
· [Map factories](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/Map.html)
