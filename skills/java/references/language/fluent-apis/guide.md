# Builder and chain semantics

Read for fluent chains, builders, withers and staged interfaces. Collect ordinary and
invalid call sites. Identify which inputs are mandatory, which defaults matter, whether
order is meaningful and whether a method mutates its receiver.

## Keep the smallest construction API

- Prefer a constructor or record for clear required components. Use named factories for
  two distinct creation intents. BAN builders introduced only for formatting, a parameter
  count or hypothetical future options.
- When actual independent choices justify a builder, require essential inputs at entry.
  Enforce cross-field rules when creating the product. Validate the resulting object even
  if another entry point bypasses the builder. Distinguish an omitted setting from an
  explicitly supplied zero, empty collection or null.
- Use staged interfaces ONLY IF a real ordering constraint warrants the extra public
  types and compile-time rejection. Compare with one factory taking all required values.
  Do not encode every permutation as a stage.
- Determine whether chaining aliases a mutable receiver or returns a replacement.
  `date.plusDays(1)` discards the result if ignored. Assigning two names to a mutable
  builder does not create two configurations. Never share mutable builders across tasks.
- Specify reuse after `build()`, mutation after failure and ownership of accumulated
  lists. Snapshot at the right boundary. A sequence of immutable withers may copy a
  large collection on every step. Use a confined accumulator and one final snapshot
  when repeated copying dominates.

## Verify

Compile valid calls and one misuse the signature should forbid. Test missing required
data, conflicting settings, repeated setters, explicit defaults and builder reuse.
Mutate the original input and builder after building. Assert the first product remains
unchanged if isolation was promised. For published chains test old binaries after
changing method return types or introducing stages.
