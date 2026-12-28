# Enforce an agreed dependency rule

Activate for a requested Clean Architecture slice or a concrete inward dependency issue.
Map one real operation twice. Record source imports and signature types, then runtime calls,
identity, state ownership and the point at which success becomes final.

## Mandatory routes

- For extraction, wiring or transaction ownership read
  composition and migration `references/architecture/composition-and-migration.md`.
- For implementation or review of a dependency rule read
  boundary verification `references/architecture/boundary-verification.md`.
- Only for explicit alignment with the catalog DDD example read
  reference alignment `references/architecture/ddd-reference-alignment.md`.
- When substituting adapters also apply port contracts `references/hexagonal-architecture/guide.md`.

## Decide what must cross

- Keep domain invariants enforceable from every entry. Keep orchestration, authorization
  requirements and intended atomicity with the use case. Keep framework mechanics outside
  a core required to be independent. Verify hidden imports in annotations and generic bounds.
- For a synchronous result return an inner-owned value. Map it at the outer boundary.
  Introduce an output interface only when the application owns a real interaction that
  cannot be represented adequately by a return value. Never share mutable presenter state
  across requests. A result inside a transaction can still be rolled back.
- Replace a leaking Spring or persistence type with the smallest consumer-owned contract.
  Preserve absence, validation, conflict and infrastructure failure distinctions. Do not
  multiply DTOs, rename packages or split builds to imitate a diagram.

Demonstrate both dependency direction and preserved observable behavior. State permitted
coupling explicitly. Exclude standalone domain decisions.
