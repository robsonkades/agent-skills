# Absence and fallback effects

Read when a result may be absent, a fallback changes or an Optional is introduced.
Identify the producer, every observable empty state and who decides whether absence is
normal. Inspect what each lookup and fallback does, including logging and allocation.

## Enforce a return-only API

- **BAN** new Optional fields, record components, constructor or method parameters,
  setters and nullable Optional references. This includes primitive Optional variants.
  For an existing published signature preserve compatibility until an explicit migration
  is authorized. Keep the legacy shape at its boundary.
- Return `Optional<T>` for one ordinary missing result. Return a collection for zero or
  more values. Use distinct outcomes when unknown, unavailable and missing require
  different handling. NEVER conceal a broken invariant or operational failure as empty.
- Use `ofNullable` only on a source where null actually means absence. `map` converts
  a null mapper result to empty. Fail on a required null mapping before that conversion.
  `flatMap` must return a non-null Optional.
- NEVER unwrap an unguarded `get()` or guard one lookup and unwrap a second. Evaluate
  once. Use `orElseThrow` with a specific failure when the caller requires a result.
  Prefer a local conditional over chains that hide branching or wrap a value just to
  return null.

| Intent                                      | Select                         | Verify                                      |
| ------------------------------------------- | ------------------------------ | ------------------------------------------- |
| Existing cheap fallback value               | `orElse(value)`                | Its evaluation has no unintended effect     |
| Compute only when absent                    | `orElseGet(this::loadDefault)` | Zero loads on hit, one on miss              |
| Try a second optional source                | `or(this::lookupSecondary)`    | Failure of the first source stops the chain |
| Keep present values from an existing stream | `flatMap(Optional::stream)`    | Dropping empty positions preserves meaning  |

`orElseGet(makeSupplier())` still calls the supplier factory eagerly. Do not defer required
effects accidentally. NEVER compare Optional identity or synchronize on it.

Test present, absent, invalid producer null, failing fallback and repeated lookup with
changing results. Preserve public nullability and fallback side effects unless the task
explicitly changes them. Measure before replacing an established return contract for cost.
