# Apply the historical catalog DDD conventions only on explicit request

Confirm that the target follows `robsonkades/ddd-example` at
`8d964ce4106c2299164e28980ae7553e2afbdc92` or identify the actual revision.
Use its architecture only. The reference pins Boot 2.7.7 and Gradle 7.6 and uses
`javax.persistence`. Its Java 17 build-logic settings do not establish the application
toolchain. NEVER import its dependency generation into Boot 4.

## Check only the requested integration

1. Check `settings.gradle` and both module builds. Require `application` to depend on
   `domain` and `infrastructure` to depend on both. Keep model validation independent.
2. Trace `infrastructure.api.controllers.CategoryController` through
   `infrastructure.api.CategoryAPI`. Keep HTTP forms and `CategoryApiPresenter` in
   `infrastructure.category.models` and `.presenters`. Preserve the record factories
   `with` and `from` on the existing command and output where used.
3. Check `application.category.create.CreateCategoryUseCase` still extends
   `UseCase<IN, OUT>`. Invoke the existing `execute` contract. Confirm that
   `infrastructure.configuration.usecases.CategoryUseCaseConfig` creates the plain
   implementation via `@Bean`.
4. Follow `infrastructure.category.CategoryMySQLGateway` to `domain.category.CategoryGateway`.
   Require typed `Pagination`, `SearchQuery` and `Optional<Category>` at the port.
   Keep `CategoryJpaEntity` and `CategoryRepository` in `.category.persistence`.
   Verify `domain.category.Category extends AggregateRoot<CategoryID>` and preserve
   `CategoryID` value equality as an `Identifier`. Recheck callers before renaming.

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
