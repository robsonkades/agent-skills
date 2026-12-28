# Closed values and external codes

Read for enum changes, external representations, flags or switches. Inspect who can
add values and how long independently stored codes, clients and events survive.

## Decide

- Use an enum for a closed set with the same data shape. Use a sealed family of
  records for distinct payloads. Independently introduced values may require a
  validated code type with an explicit unknown-value policy.
- NEVER persist `ordinal()`, array position or an incidental `toString()`. Prefer a
  stable explicit code for new contracts. Preserve any published name/ordinal mapping
  until migrated. Native Java enum serialization uses the constant name. Renaming a
  constant can break old data even when a custom code field is unchanged.
- Build reverse indexes after constant initialization. Fail on duplicate codes.
  Choose a simple lookup for a small cold set. Avoid repeatedly allocating `values()`
  arrays in a measured hot loop. Never expose a cached mutable array.
- For internal closed dispatch omit catch-alls that conceal newly uncovered variants.
  Handle null independently. For external codes decide whether to reject, preserve or
  translate unknowns before switching. Never silently map an unknown permission to a
  permissive default.
- Use `EnumSet` and `EnumMap` for enum keys when their null and declaration-order
  semantics fit. `EnumSet.copyOf` cannot infer a type from an empty ordinary collection.
  Initialize with `noneOf(Type.class)` and add values. Review `allOf` and complements
  when adding a constant. Prefer explicit membership for closed authorization lists.

## Verify

Test all constants, duplicate code rejection, old stored values, unknown input, null
and empty sets. Add a temporary variant in isolation and recompile an exhaustive consumer.
Exercise an unchanged old reader against new data when releases coexist. Check the real
serializer or persistence adapter before claiming interchange compatibility.
