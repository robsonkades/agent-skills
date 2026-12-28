# Move a decision to its owner

Read for external check-then-mutate sequences, wide setters or a decision copied
between callers. Identify which state must stay consistent and who is allowed to
change it. Inspect every mutation path, including jobs and reconstruction.

## Decide what moves

- Move a transition onto the object or pure operation that can enforce the complete
  local invariant. Replace a sequence such as `canReserve(n)` followed by
  `setReserved(...)` with one checked operation when callers can invalidate the
  assumption between steps.
- Validate the proposed next state before mutation. If rejection is normal, return
  an explicit outcome preserving the reason callers need. Preserve the established
  exception mapping until a deliberate contract change is approved.
- Keep legitimate queries for display, reporting and projections. Return owned or
  immutable state when a mutable alias would bypass the transition. Do not conceal
  a remote call, unrelated collaborator or transaction inside a value type.
- Never conflate an in-memory invariant with a concurrency guarantee. Shared instances
  need a synchronization protocol. Independent processes require enforcement at the
  authoritative storage boundary. Do not infer aggregate ownership or active
  framework transactions from local encapsulation.

Verify the exact limit and both neighbors. Assert accepted changes occur once, rejected
changes leave state intact, alternate callers cannot bypass the rule and reads remain
available. Test overlapping transitions when sharing is supported. Do not merge two
apparently similar rules until their failure and policy differences are resolved.
