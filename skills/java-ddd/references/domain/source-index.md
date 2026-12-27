# Compatibility only · domain sources

Open ONLY for explicit reproduction or comparison of `ddd-example` at
`8d964ce4106c2299164e28980ae7553e2afbdc92`. For another supplied revision,
inspect its actual files. For ordinary development stay on the production
guides. Never infer a new project's rules from this catalog.

Match the requested class to its row. Read that file and the types it uses
before reproducing the contract. For a root, include the matching ID, validator
and base types. For a full replay compile the 49 production files once each.
`D/` means the original `com.robsonkades.admin.catalogo.domain` package.

## Characterize these hazards

- Category and Video require explicit validation. Genre and CastMember mutate
  before validation. On rejection inspect fields and timestamps even when the
  gateway was never called.
- Check each `with` overload. Constructor inputs may be retained. An unmodifiable
  view may still reflect later changes. Resource exposes its original byte array.
  Media equality excludes ID and status. VideoID lowercases with the default locale.
- Category's shallow clone shares its event buffer. Video's copy retains pending
  facts in a separate list. Field-based restoration starts empty. A throwing
  publisher leaves even the delivered prefix pending. A retry can redeliver it.
- Notification catches `Throwable` and shares a mutable error list. Trace the
  exact handler and error channel. Preserve defects only when reproducing them.

## Common bases, exceptions and utilities (12)

| Reference source                           | Complete Java asset                                                                                                                           |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `D/AggregateRoot.java`                     | [AggregateRoot.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/AggregateRoot.java)                              |
| `D/Entity.java`                            | [Entity.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/Entity.java)                                            |
| `D/Identifier.java`                        | [Identifier.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/Identifier.java)                                    |
| `D/ValueObject.java`                       | [ValueObject.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/ValueObject.java)                                  |
| `D/exceptions/DomainException.java`        | [DomainException.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/exceptions/DomainException.java)               |
| `D/exceptions/InternalErrorException.java` | [InternalErrorException.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/exceptions/InternalErrorException.java) |
| `D/exceptions/NoStacktraceException.java`  | [NoStacktraceException.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/exceptions/NoStacktraceException.java)   |
| `D/exceptions/NotFoundException.java`      | [NotFoundException.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/exceptions/NotFoundException.java)           |
| `D/exceptions/NotificationException.java`  | [NotificationException.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/exceptions/NotificationException.java)   |
| `D/utils/CollectionUtils.java`             | [CollectionUtils.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/utils/CollectionUtils.java)                    |
| `D/utils/IdUtils.java`                     | [IdUtils.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/utils/IdUtils.java)                                    |
| `D/utils/InstantUtils.java`                | [InstantUtils.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/utils/InstantUtils.java)                          |

## Aggregate roots (4)

| Reference source               | Complete Java asset                                                  |
| ------------------------------ | -------------------------------------------------------------------- |
| `D/category/Category.java`     | [Category.java](../../assets/reference/category/Category.java)       |
| `D/castmember/CastMember.java` | [CastMember.java](../../assets/reference/castmember/CastMember.java) |
| `D/genre/Genre.java`           | [Genre.java](../../assets/reference/genre/Genre.java)                |
| `D/video/Video.java`           | [Video.java](../../assets/reference/video/Video.java)                |

## Identifiers and value types (12)

| Reference source                   | Complete Java asset                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `D/category/CategoryID.java`       | [CategoryID.java](../../assets/java/CategoryID.java)                                                                          |
| `D/castmember/CastMemberID.java`   | [CastMemberID.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/castmember/CastMemberID.java)     |
| `D/castmember/CastMemberType.java` | [CastMemberType.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/castmember/CastMemberType.java) |
| `D/genre/GenreID.java`             | [GenreID.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/genre/GenreID.java)                    |
| `D/video/VideoID.java`             | [VideoID.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/VideoID.java)                    |
| `D/video/AudioVideoMedia.java`     | [AudioVideoMedia.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/AudioVideoMedia.java)    |
| `D/video/ImageMedia.java`          | [ImageMedia.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/ImageMedia.java)              |
| `D/video/Resource.java`            | [Resource.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/Resource.java)                  |
| `D/video/VideoResource.java`       | [VideoResource.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/VideoResource.java)        |
| `D/video/MediaStatus.java`         | [MediaStatus.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/MediaStatus.java)            |
| `D/video/Rating.java`              | [Rating.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/Rating.java)                      |
| `D/video/VideoMediaType.java`      | [VideoMediaType.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/VideoMediaType.java)      |

## Gateways, search and pagination (9)

| Reference source                      | Complete Java asset                                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `D/category/CategoryGateway.java`     | [CategoryGateway.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/category/CategoryGateway.java)        |
| `D/castmember/CastMemberGateway.java` | [CastMemberGateway.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/castmember/CastMemberGateway.java)  |
| `D/genre/GenreGateway.java`           | [GenreGateway.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/genre/GenreGateway.java)                 |
| `D/video/VideoGateway.java`           | [VideoGateway.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/VideoGateway.java)                 |
| `D/video/MediaResourceGateway.java`   | [MediaResourceGateway.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/MediaResourceGateway.java) |
| `D/video/VideoSearchQuery.java`       | [VideoSearchQuery.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/VideoSearchQuery.java)         |
| `D/video/VideoPreview.java`           | [VideoPreview.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/VideoPreview.java)                 |
| `D/pagination/Pagination.java`        | [Pagination.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/pagination/Pagination.java)                |
| `D/pagination/SearchQuery.java`       | [SearchQuery.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/pagination/SearchQuery.java)              |

## Events (3)

| Reference source                     | Complete Java asset                                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `D/events/DomainEvent.java`          | [DomainEvent.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/events/DomainEvent.java)                   |
| `D/events/DomainEventPublisher.java` | [DomainEventPublisher.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/events/DomainEventPublisher.java) |
| `D/video/VideoMediaCreated.java`     | [VideoMediaCreated.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/VideoMediaCreated.java)        |

## Validation (9)

| Reference source                                    | Complete Java asset                                                                                                                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `D/validation/Error.java`                           | [Error.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/validation/Error.java)                                             |
| `D/validation/ValidationHandler.java`               | [ValidationHandler.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/validation/ValidationHandler.java)                     |
| `D/validation/Validator.java`                       | [Validator.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/validation/Validator.java)                                     |
| `D/validation/handler/Notification.java`            | [Notification.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/validation/handler/Notification.java)                       |
| `D/validation/handler/ThrowsValidationHandler.java` | [ThrowsValidationHandler.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/validation/handler/ThrowsValidationHandler.java) |
| `D/category/CategoryValidator.java`                 | [CategoryValidator.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/category/CategoryValidator.java)                       |
| `D/castmember/CastMemberValidator.java`             | [CastMemberValidator.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/castmember/CastMemberValidator.java)                 |
| `D/genre/GenreValidator.java`                       | [GenreValidator.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/genre/GenreValidator.java)                                |
| `D/video/VideoValidator.java`                       | [VideoValidator.java](../../assets/domain/src/main/java/com/robsonkades/admin/catalogo/domain/video/VideoValidator.java)                                |

## Select the matching tests

Use [UnitTest](../../assets/domain/src/test/java/com/robsonkades/admin/catalogo/domain/UnitTest.java) for these Jupiter tests. When checking
factories, transitions or pending facts, run [AggregateLifecycleTest](../../assets/AggregateLifecycleTest.java).
For ID equality and reconstruction run [IdentifierTest](../../assets/java/IdentifierTest.java).
For resource aliases and media semantics run [MediaValueObjectsTest](../../assets/java/MediaValueObjectsTest.java).
Use [Fixture](../../assets/domain/src/test/java/com/robsonkades/admin/catalogo/domain/Fixture.java) when an application test imports it. It uses
JavaFaker and Vavr. The shipped tests and fixtures include local adaptations.

Compile in an isolated directory with a compatible JDK and Jupiter API/engine.
These sources have no standalone build. Check the `unitTest` tag and discovery
of 8 lifecycle, 7 identifier and 12 media tests for a complete domain replay.
Never present passing characterization tests as approval of these defaults.
