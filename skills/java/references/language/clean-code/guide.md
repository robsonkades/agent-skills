# Simplify a Java method

Read for extraction, inlining, method fragmentation and guard clauses. Identify the
precise caller behavior obscured by the current shape. Trace state, branch exits,
required effects and failure order before changing structure.

## Choose one move

- Extract a calculation when its name expresses a rule the caller needs and the inputs
  can be passed without changing when they are read. Leave a short direct expression
  in place if a helper would merely restate the mechanics.
- Inline fragments that communicate through temporary fields, hidden mutation or
  mandatory call order. Move per-invocation scratch state into locals. Do not move
  that state onto a shared service to shorten a parameter list.
- Flatten nesting with an early exit ONLY IF it preserves cleanup, validation and
  the enclosing control flow. A loop `continue` cannot replace a batch-level return.
- Remove comments that repeat syntax. Preserve documented compatibility, precision,
  concurrency and measured performance constraints that a future edit might violate.

## Catch silent changes

An extraction accepting `Object` instead of `char[]` can switch `String.valueOf`
overloads and change the output. Passing `order.cutoff()` to a helper can turn an
accessor called once per item into a single early read even for empty input.
Preserve overload selection, timing, count and failure unless a snapshot is intended.

BAN line-count targets, one helper per statement and renames without a demonstrated
ambiguity or requested convention. Keep stable decimal thresholds as named constants
when repeated parsing serves no purpose.

Test the distinguishing case, an early return and a throwing accessor. For localized
state, compare independent overlapping invocations and reuse after failure. Inspect
the final diff for new mutable fields, allocation and extra indirection.
