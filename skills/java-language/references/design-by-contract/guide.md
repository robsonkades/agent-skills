# Enforce observable contracts

Read before changing required inputs, state invariants, return guarantees or overrides.
Inspect callers, construction paths, public documentation, callbacks and tests. Write down
the valid entry state, visible result, allowed effects and state after failure.

## Decide where enforcement belongs

- Reject required null references with `Objects.requireNonNull` before effects. Use a
  specific argument or state failure for invalid values or receiver state. Preserve
  documented validation outcomes at external boundaries.
- Establish invariants at every creation path, including builders and reconstruction.
  Validate and prepare changes before publishing them. Enforce the invariant before any
  callback, listener or overridable method can observe the object. On Java 25, validating
  arguments before `super(...)` does not make an escaping `this` safe.
- Use `assert` ONLY IF disabling it changes no required behavior. Never put validation,
  mutation, authorization or cleanup inside an assertion. Require an unconditional check
  when continuing would corrupt state.
- An override must accept all valid base inputs and preserve promised results, failure
  semantics, ordering, ownership and mutation limits. Check retained aliases and operations
  added by a subtype that could violate an earlier invariant.

## Check the completion boundary

`loaded.thenAccept(this::checkReceipt)` followed by `return loaded` loses the check's failure
to the caller. When completion promises a validated result, return the dependent stage
that validates and returns the receipt. Compose required asynchronous work with
`thenCompose`. Avoid inserting a blocking join to emulate completion.

Exercise both already-complete and pending futures. Verify synchronous rejection,
exceptional completion and cancellation separately. For state changes, force the last
fallible step to fail and inspect state from the caller and any callback. A thrown
exception alone establishes no rollback guarantee.
