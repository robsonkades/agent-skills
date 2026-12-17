# Java DDD

Translate confirmed business examples into domain code following the reference's
actual contracts. This skill owns the common domain foundation and coordinates the
domain guides. It does not replace a domain task with an application or infrastructure slice.

For the common bases, use the complete source files:
[AggregateRoot.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/AggregateRoot.java),
[Entity.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/Entity.java),
[Identifier.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/Identifier.java)
and [ValueObject.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/ValueObject.java).
When an implementation or one of its imported types is needed, read the
[domain source index](source-index.md). It maps all 49 production types to
one complete source file each in this package, including the
exceptions and utilities owned here. Read the affected contracts before adapting them;
the individual files depend on other indexed types and are not isolated snippets.

## Reference and scope

The bundled `ddd-example/domain` snapshot defines this skill's reference profile.
Current user instructions and applicable target-project requirements take precedence;
distinguish faithful reproduction from an explicitly requested adaptation. The bundled
references record the inspected revision and its source paths, so the original Windows
checkout is not required. When the user designates another revision, inspect its affected
contracts. For reference fidelity, do not substitute an older `ddd-example-master`
checkout, installed foundation, external DDD prescription or a preferred style.

Use the user's business vocabulary with the reference's implementation shape. A new
business rule, ownership boundary or choice between its different aggregate families
needs evidence. Inspect the available source and requirements first; ask a focused
question when that evidence does not resolve a consequential choice. Do not silently
turn an unknown into a rule. Continue independent work whose contract is established.

For package placement, shared base types, exceptions or utilities, read
[reference conventions](project-conventions.md). For a new capability,
conflicting requirements or a missing reference family, read
[modeling decisions](modeling-decisions.md).

## Establish the implementation contract

1. **Read the affected family and its tests.** Identify the operation, accepted and
   rejected inputs, current state, identity, lifecycle and expected result. Reuse
   explicit business examples; an existing table or field name cannot supply an
   unmentioned business rule. Record the exact reference types/methods being followed.
2. **Check the target's compatibility.** Inspect compiler settings, toolchain,
   dependencies and test configuration. The source uses Java 17-compatible constructs;
   its `buildSrc` targets Java 17, while the shared Java conventions do not explicitly
   fix the domain compiler release/toolchain. Do not infer that setting or upgrade
   Java, Gradle or dependencies. No Spring, JPA or validation-framework annotations
   appear in the reference domain production code.
3. **Map the domain package.** Keep the common base types directly under `domain`,
   aggregate families under `domain.<aggregate>`, and shared validation, exceptions,
   events, pagination and utilities in their named packages. Colocate a root with
   its `<Root>ID`, `<Root>Gateway`, `<Root>Validator` and relevant domain types.
   Reuse existing matching base contracts; do not create a parallel base hierarchy.
4. **Preserve the selected contract.** Keep factory names, constructor visibility,
   equality, failure types/messages, validation timing, copying and fluent return
   behavior from that family. Creation and `with(...)` reconstruction are different
   operations. Reconstruction restores identity and lifecycle data instead of
   generating them again. Do not normalize the source's deliberate or observed
   differences without an explicit request to change the contract.
5. **Implement and verify the domain behavior.** Check the actual transition and
   rejection result, including state after failure. This profile defaults to real domain
   objects without mocks, spies or Mockito, and meaningful `@DisplayName` on every unit
   test method, including parameterized tests. These are profile conventions subject to
   current instructions; the original tests use real objects but omit `@DisplayName`.
   Keep tests simple, behavior-focused and readable; do not add getter/class-existence
   checks solely to increase a test count. For temporal transitions, initialize fixed
   past timestamps through an existing `with(...)` factory; do not use sleeps or mocks
   to force the clock forward. This is the profile's default time-testing approach;
   preserve a different test seam when the current task or target requires it.

## Contracts that must remain visible

- `ValueObject` is an empty abstract base. `Identifier` extends it and declares
  `String getValue()`. Neither base supplies automatic value equality, immutability
  or validation. Follow each concrete type's implementation.
- `Entity<ID extends Identifier>` owns a non-null, `protected final ID id`, abstract
  `validate(ValidationHandler)`, runtime-class-and-ID equality and recorded events.
  `AggregateRoot<ID extends Identifier>` adds only forwarding constructors.
- `Category` and `Video` expose explicit `validate(handler)`; their constructors and
  updates do not call it. `CastMember` and `Genre` call `selfValidate()` in construction
  and after updating fields. A failed update does not imply rollback. Preserve the
  relevant family's validation path instead of making every root reject at creation.
- An unmodifiable view is not a defensive snapshot. The source has live views,
  copied collections, aliased collections and mutable resource bytes. Preserve the
  actual method's behavior; do not promise deep immutability or add copying by habit.
- Use the reference exception hierarchy and `validation.Error` contracts. Do not
  translate a domain error into an HTTP status, introduce error codes, or replace
  `Notification` with Bean Validation as part of this domain implementation.
- Gateways are domain interfaces, and events are recorded domain facts. Their presence
  does not establish persistence, commit timing, message delivery or thread safety.
  Keep those claims outside the evidence this module supplies.

## Choose the guide for the affected decision

| Domain work                                                                           | Specialist                                           |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Root organization, lifecycle, associations, creation/reconstruction and copy behavior | [aggregates guide](../aggregates/guide.md)           |
| Concrete value types, `<Root>ID`, factories, equality and resource ownership          | [value objects guide](../value-objects/guide.md)     |
| Validators, handlers, notifications and placement of domain behavior                  | [domain services guide](../domain-services/guide.md) |
| `<Root>Gateway`, media ports, search and pagination contracts                         | [repositories guide](../repositories/guide.md)       |
| `DomainEvent`, publisher, registration and event-list lifecycle                       | [domain events guide](../domain-events/guide.md)     |
| Simple domain unit tests, real objects, `@DisplayName` and useful assertions          | [testing guide](../testing/guide.md)                 |

Read the guides for the affected contracts. The [use cases guide](../use-cases/guide.md) owns a separately requested application
operation. Spring composition and adapters belong to `spring-boot` (Clean Architecture)
or `spring-boot` (hexagonal architecture). [bounded contexts guide](../bounded-contexts/guide.md) and
`enterprise-application-architecture` (Domain logic) can support a separately requested architecture discussion;
they do not override this domain implementation reference.

## Make the result reviewable

Match the requested mode. A review identifies the mismatched contract, source evidence,
consequence and correction. A design identifies the domain types, reference family and
unresolved business questions. An implementation delivers the requested domain code and
meaningful tests. A short change report should name the behavior, owning type, relevant
reference, checks actually run and any unresolved requirement.

Distinguish source observations, profile conventions and current user requirements.
If a requested guarantee differs from the reference, explain the behavioral difference
and implement an explicitly authorized adaptation within scope. Ask only when the desired
contract remains unresolved; an explicit request does not need repeated approval.
Do not modify the reference repository merely because it was consulted.
Compilation and source comparison do not establish production concurrency or measured
skill improvement; report only the validation performed.
