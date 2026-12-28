# Enforce the dependency boundary

Trace one command from the entry point to the write. Mark each condition that
can reject it. Move business conditions to the type that owns the relevant facts.
A class with only getters and an `update(allFields)` method fails this check if a
caller decides which changes are legal.

| Concern                                            | Allowed owner                                                          | Reject in review                                                         |
| -------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Business transition                                | Aggregate method or value operation                                    | Caller reads state, branches on policy and writes fields                 |
| Actor, authorization, transaction and I/O sequence | Application boundary, with business eligibility delegated to the model | Aggregate reads a security context, system clock or repository to decide |
| Storage and serialization                          | Adapter translating explicit inputs and outputs                        | Persistence object, lazy proxy or wire DTO crossing into the model       |
| Reusable calculation across concepts               | Pure policy with explicit inputs                                       | Service owning state that belongs to one root                            |

Use the project's existing package structure. Keep behavior beside its vocabulary.
Expose only the operations other packages actually need. Keep child mutation and
implementation helpers package-private or private. NEVER generate layer folders,
a common `Entity<ID>` hierarchy or one interface per class to fill a diagram.

## Check the actual types

- Domain signatures, fields, annotations and generated methods must remain free of
  `@Entity`, `@Table`, `@Service`, `@Transactional`, `@JsonProperty`, `@Data`,
  Bean Validation, framework pagination and transport exceptions. Check imports,
  fully qualified references and inherited types.
- Translate time, IDs and external facts at entry. Pass the decision time explicitly
  if the rule depends on it. Keep technical failures distinct from domain rejection.
- When migrating a coupled model, characterize the affected behavior, introduce
  a plain Java operation and adapt the existing caller. Move mapping to the edge
  before removing annotations. Preserve schema, wire format and existing readers.
  Report remaining leakage instead of declaring a partial extraction complete.

Run the existing module or architecture checks. If the dependency rule itself
changes, prove it rejects an isolated forbidden import and accepts a public API
call. Without a checker, inspect the changed source and dependency graph and
identify the limits of that inspection. For a wider policy check read `references/governance.md` before judging enforcement.
