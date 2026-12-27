# Decide whether to share code

Read before extracting duplicated logic or adding a configurable extension.
Identify the rule, current consumers, owner and counterexample that could require
different behavior. Inspect representative semantic changes when available.

- Merge only if callers must evolve together under the same invariant. Test each
  caller's input units, rounding, error policy and side effects. Similar syntax with
  different contracts can diverge legitimately.
- For repeated fragile validation or a mandatory safety rule, centralize the owned
  decision before divergence occurs. Keep independent enforcement where separate trust
  boundaries can bypass one another.
- Inline an abstraction when each caller needs a growing set of flags, casts, null
  placeholders or branching by caller identity. Preserve the actual algorithm and
  failure behavior before removing the indirection.
- BAN plugin points, configuration switches, generic base types and extra factories
  for hypothetical variation. Permit a seam for a committed external contract,
  proven failure-testing need or current independent implementations.
- Change generated duplication at its authoritative input. Never merge a generated
  file with a maintained copy by hand.

Compare the proposed call sites with the direct alternative. Count ownership transfers,
new dependencies, navigation and extra allocations. Require a concrete reduction in
risk or complexity. Run both common and divergent cases through every affected caller.
If the only benefit is fewer lines, keep the existing design.
