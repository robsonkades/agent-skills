# Verify a port and its adapters

Use for a chosen hexagonal design, another caller or replacement adapter. Identify the
initiator, operation, trusted input, intended effect, caller-visible outcomes and resource
lifetime. Preserve direct calls where no substitution or independence requirement exists.

## Mandatory routes

- When wiring, extracting or replacing an adapter read
  composition and migration `references/architecture/composition-and-migration.md`.
- When implementing or assessing substitution read
  boundary verification `references/architecture/boundary-verification.md`.
- Only for explicit alignment with the catalog DDD example read
  reference alignment `references/architecture/ddd-reference-alignment.md`.
- When the issue is an inward source dependency also apply
  Clean Architecture `references/clean-architecture/guide.md`.

## Define the contract before selecting a mechanism

1. Identify the application's required conversation. Preserve the actual operation name
   and return type. A second caller can be a direct test. NEVER add a scheduler or broker
   just to demonstrate a second adapter.
2. Record the supported inputs, identity source, absent result, duplicate behavior, conflict,
   partial failure, transaction participation, cancellation and close ownership.
   Avoid exposing HTTP, JDBC or JPA types through a framework-independent port.
3. Bind authority from trusted context. Verify alternate inputs cannot override identity
   or bypass the same invariant. Translate only failures recognized at the adapter.
4. For a stream or lazy result define who consumes and closes it on completion, error
   and cancellation. For a remote effect distinguish an unknown outcome from rejection.

Run shared contract cases against both implementations. State what a fake cannot prove
about timing, durability, resource use or concurrency. Verify those claims on the real adapter.
