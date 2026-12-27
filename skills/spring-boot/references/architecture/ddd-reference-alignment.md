# Apply the historical catalog DDD conventions only on explicit request

Confirm that the target follows `robsonkades/ddd-example` at
`8d964ce4106c2299164e28980ae7553e2afbdc92` or identify the actual revision.
Use its architecture only. The reference pins Boot 2.7.7 and Gradle 7.6 and uses
`javax.persistence`. Its Java 17 build-logic settings do not establish the application
toolchain. NEVER import its dependency generation into Boot 4.

## Map the actual slice

`settings.gradle` includes `domain`, `application` and `infrastructure`.
`application/build.gradle` depends on `domain`; `infrastructure/build.gradle` depends
on both. Under the common base package, preserve these observed names and owners:

| Responsibility                | Reference location and shape                                                                                                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain state and identity     | `domain.category.Category extends AggregateRoot<CategoryID>`; `CategoryID` extends `Identifier` and defines value equality. Domain validation stays with the domain.                                     |
| Persistence contract          | `domain.category.CategoryGateway`; its signatures use domain types, including `Pagination`, `SearchQuery` and `Optional<Category>`.                                                                      |
| Application operation         | `application.category.create.CreateCategoryUseCase` is an abstract class extending `UseCase<IN, OUT>`; its operation is `execute`. `DefaultCreateCategoryUseCase` implements it.                         |
| Input and output              | `CreateCategoryCommand` and `CreateCategoryOutput` are records in the same `application.category.create` package, with the existing `with`/`from` factories.                                             |
| HTTP entry and representation | `infrastructure.api.controllers.CategoryController` implements `infrastructure.api.CategoryAPI`; HTTP models and `CategoryApiPresenter` reside under `infrastructure.category.models` and `.presenters`. |
| Persistence implementation    | `infrastructure.category.CategoryMySQLGateway` implements the domain gateway; `CategoryJpaEntity` and Spring Data `CategoryRepository` reside in `.category.persistence`.                                |
| Composition                   | `infrastructure.configuration.usecases.CategoryUseCaseConfig` registers plain application implementations with `@Bean`.                                                                                  |

## Preserve the operation's result and failure contract

`CreateCategoryUseCase` returns `Either<Notification, CreateCategoryOutput>`.
`DefaultCreateCategoryUseCase` validates before calling the gateway and also maps a
caught gateway failure into a notification. `CategoryController` folds that result
into the existing HTTP response. By contrast, `CreateGenreUseCase` returns
`CreateGenreOutput`, and its default implementation throws `NotificationException`
for accumulated validation errors. Inspect each operation and its callers; neither
style describes every use case in the reference.

Keep return types, factories and error mappings compatible during a boundary change.
If repairing the distinction between a validation rejection and infrastructure failure,
make the changed error behavior explicit and verify its consumers. A returned failure
does not automatically cause a surrounding transaction to roll back. `CategoryApiPresenter`
maps returned results; its name does not require an application callback presenter.

For an additional entry preserve the actual domain gateway and operation-specific absence,
authorization and failure behavior. Reuse the existing use-case shape. Do not introduce
a second input interface or replace all application outcomes with one convention.

Check the real category write for concurrent update protection. Separate persistence types
alone cannot prevent lost updates. For broker publication trace committed state and recovery
across each failure window. Verify against the target engine and listener wiring.
