# Exposed collaborator structure

Read when code navigates through collaborators or a proposed fix adds forwarding
methods. Trace each receiver, whether access triggers I/O, who owns its structure
and which change currently leaks into the caller.

- Flag navigation only when it exposes unstable internals, permits invariant bypass,
  performs hidden repeated work or forces unrelated consumers to know a private path.
  Count ownership boundaries, never dots.
- Keep stream pipelines, fluent construction and traversal of an intentional immutable
  projection when they reflect the consumer contract. Check nested mutable objects,
  missing fields and empty collections separately. `getFirst()` still requires a
  nonempty sequence.
- If an operation needs one address, pass the available address when the caller
  legitimately owns that selection. If it needs a decision that depends on private
  state, ask the state owner for that decision. If the caller legitimately needs a
  report, project the required data.
- BAN forwarding getters added solely to disguise the same navigation. Avoid turning
  a direct read into a query per item or forcing a domain object to perform I/O.
  Preserve the number, timing and failure semantics of lazy accesses.

Test the caller with the nested shape changed behind its supported contract.
Exercise absent intermediates, empty results, alias mutation and access count when
relevant. A shorter expression does not establish reduced coupling.
