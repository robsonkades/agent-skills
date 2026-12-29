# Java Code Craft — core conventions

Check the module's release and its actual formatting rules, including any
`.editorconfig`, Spotless or Checkstyle configuration. Use the permanent features
available at that release. Java 25 examples assume preview is off.

## 1. Immutability, `final` and `var`

- Make classes `final` unless designed for inheritance or required to be extensible.
  Prefer `private final` fields. A final reference can still expose mutable state.
- Use `final` for constructor, method and catch parameters and single-assignment locals.
  Keep a changing loop index or accumulator local. Never put `final` on record components.
- Initialize locals at first use. Use `final var` on Java 10+ when the initializer
  shows the intended type. Spell out the type for widening, ambiguous factories or
  target typing. Prefer `final List<String> names = new ArrayList<>()` over
  `final var names = new ArrayList<>()`, which infers `ArrayList<Object>`.
- Prefer primitives for required scalar values when boxing, overload selection and
  nullability allow it. Check the selected overload after changing a declaration.

## 2. Visibility and imports

Default internal top-level classes and their constructors to package-private. Keep
implementation details private. Expose only what callers, overrides or framework
contracts require. Use explicit type and static member imports. Remove unused imports
and avoid wildcards and `import module`.

## 3. Nullability and `Optional`

- In a JSpecify project, mark each new package with `@NullMarked` in `package-info.java`
  unless already covered at module level. Check existing packages before widening the
  scope. Use `org.jspecify.annotations` consistently. Preserve a different configured
  vocabulary until a migration is authorized.
- In a marked scope ordinary reference types default to non-null. Preserve the nullness
  of a substituted type variable and let analysis infer local variables. Avoid redundant
  `@NonNull`. Use it where it changes the contract, such as in `@NullUnmarked` code.
- Put `@Nullable` on the precise type that permits null, including parameters such
  as `final @Nullable String value`, fields and private results.
  Distinguish `List<@Nullable String>`, `String @Nullable []`
  (nullable array) and `@Nullable String[]` (nullable elements). Test a null container
  and a null element separately. `List.copyOf` rejects null elements.
- Return `Optional<T>` for one expected missing query result. Keep failures distinct.
  Never introduce Optional fields, record components, parameters or collection elements.
- Validate required boundary inputs with `Objects.requireNonNull` before effects,
  preserving contractual validation errors. Run the project's checker with a negative
  case. An annotation cannot enforce a runtime precondition.

For example, a missing score must retain its position. This Java 17 record in a
[null-marked package](https://jspecify.dev/docs/user-guide/) takes a private copy.

```java
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

record Scores(List<@Nullable Integer> values) {
    Scores {
        Objects.requireNonNull(values, "values");
        values = Collections.unmodifiableList(new ArrayList<>(values));
    }
}
```

Construct with `[7, null]`, then clear the input. The accessor must still expose
both positions and reject writes. Use `List.copyOf` if missing scores are forbidden.

## 4. Modern Java idioms

- Use records for transparent values, commands, outputs, events and DTOs. Validate
  components and take defensive snapshots in the compact constructor. Retain a class
  for identity, mutable lifecycle or required subclassing.
- Use an enum for uniform alternatives and a sealed hierarchy for owned variants
  with different payloads. Avoid a discriminator with mutually exclusive nullable
  fields. Use exhaustive switch expressions without a catch-all for closed sets.
  Handle null and unknown external codes explicitly.
- Prefer type patterns over repeated casts and record patterns when accessor calls
  preserve behavior. On Java 22+ use `_` for intentionally unused lambda parameters,
  catch variables and record patterns. Preserve failures and causes.
- On Java 25+, use [flexible constructor bodies (JEP 513)](https://docs.oracle.com/en/java/javase/25/language/flexible-constructor-bodies.html)
  to validate arguments or compute derived values before `super(...)` or `this(...)`
  when failure must precede delegation. Do not publish the unfinished instance.
- On Java 21+, prefer [list endpoints](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/List.html)
  `getFirst()` and `getLast()`. Check the empty case
  before replacing indexed access. `getFirst()` throws `NoSuchElementException` on
  an empty list, while `get(0)` throws `IndexOutOfBoundsException`. Use `reversed()`
  for a reverse view. Copy when a snapshot is required.
- Use text blocks on Java 15+ for multiline SQL, JSON or templates. Check indentation,
  escaping and the final newline against the expected text.

## 5. Logging and comments

Explain non-obvious invariants, protocol quirks or trade-offs. Remove comments that
repeat the code. Keep routine traces out of pure logic. With SLF4J use parameterized
messages such as `log.warn("Order rejected reason={}", reasonCode)`. Allowlist safe
fields and check rendered output, including exception messages and generated `toString()`.
Never log credentials, certificates, tokens or personal data.
