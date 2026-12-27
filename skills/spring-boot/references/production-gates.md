# Production acceptance

For each changed boundary, record the invariant, enforcing component, failure stimulus and
observable result. Apply every matching gate. If a gate fails, correct the owning path or
report the concrete blocker. Keep unrelated mechanisms out of the diff.

- **New wiring** — register each instance once. BAN field injection in new production code.
  Use constructor or factory parameters. Preserve test harness injection and historical
  snapshots. `@Autowired` itself remains supported. Reject unneeded interfaces, wrappers,
  base classes, generic exception hierarchies and parallel DTOs without a distinct contract.
- **Public surface** — establish the audience, allowed fields and access decision before
  exposing a route. Check valid, invalid and unauthorized use as applicable. Reject credentials,
  internal causes, stack traces and private fields in responses, logs, metrics and examples.
- **State change** — name the commit owner. Verify successful state independently and show
  what survives a later failure. For cross-request invariants, exercise competing writers.
  NEVER substitute a process-local lock or existence precheck for shared enforcement.
- **External work** — identify resource ownership, total budget, cancellation, concurrency
  and ambiguous outcomes. Never retry a potentially committed mutation without an agreed
  replay or reconciliation mechanism. Test the actual dependency failure.
- **Operational change** — document the affected keys, units, defaults, secrets source,
  restart requirements and recovery procedure. Exercise invalid configuration and the
  changed lifecycle. Verify a real signal before claiming diagnostic coverage.
- **Compatibility** — compare existing consumers, stored data and rollout order. Preserve
  wire names, statuses and defaults unless the change authorizes their evolution. Specify
  migration and rollback limits for incompatible state.

Inspect the final diff. Remove demonstration-only dependencies, unused configuration,
duplicate policy, unrelated formatting and assertions that pass without exercising the
changed path. An explicit prototype may relax only the guarantees the user scoped out.
