# Null boundaries

Read for nullable input, construction, map lookup, primitive conversion or changed null
annotations. Classify each null as allowed absence, invalid input or incomplete lifecycle.
Inspect actual producers, unmarked code, generated bindings, overrides and consumers.

## Enforce the distinction

- Require `Objects.requireNonNull(value, "value")` for owned non-null references before
  effects. In records use the compact constructor. Preserve named validation failures
  for malformed external input. `List.copyOf` enforces a non-null list and non-null
  elements when that is the intended snapshot contract.
- Return empty collections for zero results. Preserve unknown, not-loaded, explicit null
  and failure when callers distinguish them. Keep published mutable results mutable.
- `Map.get` can collapse absence and stored null. `getOrDefault` preserves a stored null.
  Do not rely on a separate `containsKey` check during concurrent writes.
- Check nullable boxed values before unboxing, including conditional expressions mixing
  primitives and wrappers. `useDefault ? 3 : configured` may unbox a null `Integer`.
  Split the branches when the nullable result must survive.
- Preserve the project's nullness vocabulary and configured checker. An annotation is
  no runtime guard. Keep nullability on elements until individually validated. Check type
  arguments, array dimensions and inherited contracts separately.

## Avoid indexed validation of arbitrary lists

Prefer one traversal and build the field path only on failure. For a required list of
required strings with a zero-based error index, use this Java 17-compatible method.

```java
static void validateLines(java.util.List<String> lines) {
    java.util.Objects.requireNonNull(lines, "lines");
    int index = 0;
    for (var line : lines) {
        if (line == null) {
            throw new IllegalArgumentException("lines[" + index + "] is required");
        }
        index++;
    }
}
```

If mapping, validate and construct each result in that same pass. Keep the accumulator
private until the entire input succeeds. NEVER replace iteration with `IntStream.range`
and `get(i)` on a general list. Indexed access can cost linear time per call.

Test empty, missing and null-element inputs through both array-backed and linked lists.
Assert the index, exception and absence of partial effects. Run the configured nullness
checker and include one rejected misuse when changing its scope. Compilation alone
does not establish runtime null safety.

[List access costs](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/List.html)
