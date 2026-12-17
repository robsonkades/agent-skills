# Java DDD Use Cases

Trace one application action from its input through the domain decision, writes,
failure handling and output. Preserve the target's contracts unless the request
changes them. For the reference profile use `ddd-example/application`, revision
`8d964ce4106c2299164e28980ae7553e2afbdc92`. The packaged source templates preserve
that snapshot for use without the original checkout. In an application-only
task inspect domain collaborators without changing them or the infrastructure.

If available, use `enterprise-application-architecture` (Service layer) for the application package map, responsibility boundary
and the three independent base types. This guide covers the 23 concrete actions,
their commands, outputs, collaboration order and tests. Do not add a command bus,
transaction wrapper, actor/tenant context, authorization policy, outbox, retries or
idempotency protocol as if they were demonstrated by this application.

## Choose the action before copying a pattern

1. Inspect the target build, application package, relevant domain gateway and
   existing tests. The source uses Gradle 7.6, records, the cast-member sealed
   hierarchy and Vavr 0.10.4. Its `buildSrc` targets Java 17; the shared convention
   does not pin the application compiler release. These assets use Java 17 syntax
   without preview features. Preserve the target toolchain and dependencies; do not
   upgrade them to fit an example. See the precise prerequisites in
   [testing and source fidelity](testing-and-source.md).
2. Select the matching action in [action contracts](action-contracts.md).
   Read that action's complete source directory, including its abstract contract,
   `Default...` implementation and any command/output records. The table routes all
   23 actions; no synthetic order example substitutes for their distinct behavior.
3. Preserve the chosen family's public signatures, factory overloads, messages,
   constructor guards and sequence. All five cast-member contracts are sealed and
   their defaults non-sealed. Category, genre and video contracts/defaults are
   ordinary abstract/concrete classes. Do not generalize either modifier policy.
4. Implement only the requested application slice. Reuse existing domain types and
   gateways. Map inputs and outputs in the application without Spring, HTTP, JPA or
   Spring Data types. For a new business action, distinguish the selected reference
   shape from requirements still missing. Ask only when a consequential decision
   cannot be resolved from the task and target; do not invent new invariants or
   error semantics.
5. Run the relevant application tests and inspect the result and meaningful forbidden
   side effects. Read [testing and source fidelity](testing-and-source.md)
   before adapting the executable test assets. State checks actually run and limits
   of unit-test evidence.

## Preserve the differences that affect callers

- Category create/update return `Either<Notification, Output>` for validation and
  failures captured by `Try` around the gateway write. Missing category on update
  still throws `NotFoundException`; lookup failures are outside that `Try`.
- Cast-member and genre create/update accumulate validation with `Notification`
  and throw `NotificationException`; their gateway writes propagate failures.
  Genre verifies category IDs before persistence. Keep the source's size-based
  comparison and its limitations visible rather than claiming stronger validation.
- Video create/update validate associations and the domain object before storage.
  Their media helper catches `Throwable`; creation attempts `clearResources`,
  update does not. Failure is not proof of database or in-memory rollback.
- Get actions map absence to `NotFoundException`. Delete actions delegate without a
  preflight lookup. List actions pass the domain query through and map the returned
  `Pagination`; empty pages remain successful results.
- Records do not add validation or copying beyond their actual factory bodies.
  Null collections, boxed video fields, raw resource bytes and omitted media have
  observable consequences. Preserve the documented behavior when fidelity is the
  task; identify an anomaly separately before changing its contract.

For video create/update/delete, downloads, uploads or encoding-status commands,
read [video and media lifecycle](video-and-media.md) before editing.
In particular, omitted resources in a full video update clear existing media;
upload changes only its selected slot. A direct `PENDING` or `ERROR` command
with a matching media ID calls the update gateway without a transition.
An unmatched ID skips that call.

## Source assets and tests

These sources match the shared classes in the `enterprise-application-architecture` service layer guide.
Read the matching base before adapting an action and the test support before using
the source tests. Reuse compatible types already in the target instead of duplicating
them. The three production bases are independent abstract classes; none extends another.

| Complete source                                                                                                              | Contract and use                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [UseCase.java](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/UseCase.java)               | `UseCase<IN, OUT>` declares `OUT execute(IN anIn)`                                                                                                                             |
| [UnitUseCase.java](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/UnitUseCase.java)       | `UnitUseCase<IN>` declares `void execute(IN anIn)`                                                                                                                             |
| [NullaryUseCase.java](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/NullaryUseCase.java) | `NullaryUseCase<OUT>` declares `OUT execute()`; none of the 23 reference actions extends it                                                                                    |
| [UseCaseTest.java](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/UseCaseTest.java)       | Shared application test support: Mockito extension, unit-test tag and identifier helpers; preserve the callback caveat in [testing and source fidelity](testing-and-source.md) |

The [production asset root](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/)
contains all 75 action source files, unchanged from the reference. Use the action
table to load only the requested package. Do not copy all actions into a target
merely because the complete templates are available.

The [test asset root](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/)
contains the 23 source test classes, with eight supplemental cases in their matching
action suites. Use the matching action test when implementing or reviewing it;
the [supplemental case routes](testing-and-source.md) identify tests for
collection checks, resource replacement, cleanup, media status and byte-array
ownership. Combine the selected tests with the shared `UseCaseTest` linked above.

Application tests retain Mockito for gateway collaborators and use real aggregates,
identifiers, notifications and media objects. The profile adds a descriptive
`@DisplayName` to every unit-test method. Use the target's naming convention
when it differs. For strict timestamp comparisons,
reconstruct the starting aggregate with fixed historical dates through its real `with(...)` factory. Keep
the comparison; do not sleep, mock clocks or change production time behavior.
Keep tests simple and focused on observable outcomes.

Use the target project's existing domain for application work. For a missing reference
declaration such as `AggregateRoot`, or an offline reference replay, use the
[complete domain source index](../domain/source-index.md). This package also includes the exact
[UnitTest.java](../../assets/domain/src/test/java/com/robsonkades/admin/catalogo/domain/UnitTest.java)
and [Fixture.java](../../assets/domain/src/test/java/com/robsonkades/admin/catalogo/domain/Fixture.java)
sources. Before replaying tests without the original checkout, follow the build prerequisites in [testing and source fidelity](testing-and-source.md).
The domain-only no-mock policy does not remove Mockito from these application tests.
Infrastructure wiring, transaction proof and external
resource guarantees require separately requested evidence and work.

Deliver the implemented action and its tests, or concrete review findings with
source locations and consequences. Report source-faithful limitations, intentional
adaptations and validation results without claiming a gateway mock proves durable
persistence, atomic cleanup or measured improvement in agent behavior.
