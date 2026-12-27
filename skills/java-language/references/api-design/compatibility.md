# Compatibility before changing a published type

Read for independently shipped callers, exported names, record conversions and public
signature changes. Inventory source consumers, compiled clients, subclasses, reflection,
serialized forms, generated adapters and any persistent or external names. Compare with
the last supported artifact, not only the current checkout.

| Proposed edit                          | What can break                                                                           | Required probe                                                        |
| -------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Rename, remove or widen a parameter    | An old erased descriptor can disappear even if current source compiles                   | Link old bytecode, compile old source and inspect dispatch            |
| Reorder same-typed arguments           | Descriptor survives but meaning reverses                                                 | Call with distinct values and assert both effects                     |
| Change generic bounds or return type   | Erasure, bridge methods or overload resolution may change                                | Inspect descriptors and invoke through the base type                  |
| Add overload or default method         | Ambiguity, accidental override or conflicting defaults                                   | Recompile calls and test inherited implementations                    |
| Change a compile-time constant         | Old callers can keep the embedded value                                                  | Compare retained and rebuilt clients, including case labels           |
| Add an enum constant or sealed variant | Recompiled exhaustive switches may fail, stale clients can throw `MatchException` on 21+ | Run both consumers against the new variant                            |
| Add or reorder record components       | Constructor, record patterns, generated methods and wire shape can change                | Exercise deconstruction, old constructor calls, equality and old data |
| Rename a private member                | Reflection, generated source or external mapping can still reference it                  | Search string-based consumers and run the actual reader               |

## Class to record

Require transparent component semantics. Check subclassability, identity, custom equality,
array components, validation, mutation, diagnostic output and construction by reflection.
`getId()` becoming `id()` breaks callers unless the old accessor remains. A compatibility
constructor alone cannot preserve deconstruction arity. Native record deserialization uses
the canonical constructor. Missing components can arrive as Java defaults.

## Decide and verify

- Retain the old entry point when required. Delegate in one direction, preserving virtual
  dispatch for supported overrides. Mark planned removals with the replacement and window.
- When compatibility cannot be kept, classify the change as migration. Require explicit
  scope before breaking callers. Follow the project's version policy.
- Compile a representative old client against the old artifact. Run that unchanged client
  with only the new provider, then rebuild and run against the new API. Compare returned
  values, selected overload, effects and failures. Test both producer/reader directions
  when releases coexist. Record untested consumers separately.

[Binary compatibility rules](https://docs.oracle.com/javase/specs/jls/se25/html/jls-13.html)
