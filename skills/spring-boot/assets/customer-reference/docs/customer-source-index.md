# Complete Customer source index

Read this index when implementing or checking a specific class. All links point to the
packaged Customer snapshot `assets/customer-reference/README.md`.
Start with [the organization and implementation sequence](customer-pattern.md), then use
[the operation/property coverage matrix](customer-coverage.md) to check completeness.

The 41 production Java files are grouped below by responsibility. Supporting business code
makes the example executable; it is not a replacement for the target domain model.

## Bootstrap and global documentation

| Complete source                                                                                          | Responsibility                                                                                  |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `assets/customer-reference/src/main/java/io/github/robsonkades/Main.java`                                | Application bootstrap.                                                                          |
| `assets/customer-reference/src/main/java/io/github/robsonkades/config/OpenApiConfiguration.java`         | Info and consumer semantics; registers WebAsyncTask as a non-wire response wrapper.             |
| `assets/customer-reference/src/main/java/io/github/robsonkades/config/GlobalErrorOpenApiCustomizer.java` | Shared ProblemDetail/response components, conditional catalog, compatible per-operation merges. |
| `assets/customer-reference/src/main/java/io/github/robsonkades/exception/StandardProblem.java`           | Standard safe titles, types and descriptions; exception/status classification.                  |
| `assets/customer-reference/src/main/java/io/github/robsonkades/exception/GlobalExceptionHandler.java`    | Framework validation/binding hooks, safe fallback, response headers and extensions.             |
| `assets/customer-reference/src/main/java/io/github/robsonkades/exception/GlobalErrorController.java`     | Hidden servlet error-dispatch endpoint and original request URI.                                |

## Transport and documentation

| Complete source                                                                                                                 | Responsibility                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/documentation/CustomerApi.java`              | All six interface-owned mappings, operations, parameters, request bodies, responses, headers and link. |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/documentation/ApiRequestBody.java`           | Runtime method annotation with exact Swagger @AliasFor forwarding.                                     |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/documentation/CustomerApiExamples.java`      | Central named JSON examples for writes, responses, search and pagination.                              |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/documentation/CustomerNotFoundResponse.java` | Composed business 404 response and example.                                                            |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/documentation/InvalidCustomerResponse.java`  | Composed business 400 response and example.                                                            |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/documentation/RecordSchemaMetadata.java`     | Record/accessor metadata reader used by the schema customizer.                                         |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/CustomerRestController.java`                 | Concrete delegation, DTO mapping, async execution and absolute Location.                               |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/CustomerExceptionHandler.java`               | Controller-scoped highest-priority business error advice.                                              |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/CustomerPatchMapper.java`                    | JsonNode parsing, presence tracking and explicit unknown-field/type rejection.                         |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerRequest.java`                    | Complete create/replace input and raw-input Bean Validation.                                           |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerAddressRequest.java`             | Nested create/replace address input.                                                                   |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerResponse.java`                   | Public Customer output; guarantees shared by all write paths.                                          |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerAddressResponse.java`            | Normalized address output with required nullable complement.                                           |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerPatchRequest.java`               | Documentation-only PATCH root model; does not replace JsonNode parsing.                                |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerPatchAddressRequest.java`        | Complete supplied-address replacement schema.                                                          |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerSearchRequest.java`              | Optional filters, paging and sort; concrete variant array and defaults.                                |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerFilterRequest.java`              | Tagged union and all eight nested variant records.                                                     |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerSortOrderRequest.java`           | Allowed sort fields/directions and default direction.                                                  |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/controller/dto/CustomerPageResponse.java`               | Content and pagination metadata.                                                                       |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/config/CustomerSchemaOpenApiCustomizer.java`            | Scoped corrections for record metadata, nullable enums and date-bound anyOf.                           |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/config/CustomerApplicationConfiguration.java`           | Builds the service from the injected repository port. Scanning finds the in-memory implementation.     |

## Executable support and actual business semantics

| Complete source                                                                                                                     | Responsibility                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerService.java`                           | Create/read/list/search/replace/patch behavior, validation and mapping.          |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerRepository.java`                        | Persistence port used by the reference service.                                  |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerDetails.java`                           | Create and replace input mapped by the controller, including the domain address. |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerCriterion.java`                         | Text/date search criteria and operators.                                         |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerSearch.java`                            | Page bounds, sort field allowlist and copies of filter and sort lists.           |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerSort.java`                              | Sort field/direction contract.                                                   |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerPage.java`                              | Snapshot of the matching customers plus pagination metadata.                     |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerPatch.java`                             | Fields involved in a partial root update.                                        |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/FieldPatch.java`                                | Absent-versus-present field representation.                                      |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/application/CustomerNotFoundException.java`                 | Missing-resource diagnostic exception.                                           |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/domain/Customer.java`                                       | Canonicalization, CPF/email/date validation and immutable customer data.         |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/domain/CustomerAddress.java`                                | Required text, complement, state and CEP normalization/validation.               |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/domain/InvalidCustomerException.java`                       | Business validation failure.                                                     |
| `assets/customer-reference/src/main/java/io/github/robsonkades/customer/infrastructure/persistence/InMemoryCustomerRepository.java` | Process-local repository, filtering, sorting, pagination and atomic replacement. |

## Tests

All seven classes retain the reference assertions and test configuration. Every one of the
56 test methods has `@DisplayName`. Parameterization produces 126 executions.
The MVC slice substitutes the repository. It cannot prove persistence or a domain
decision that the substitute bypasses.

| Complete source                                                                                                      | Evidence                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/customer-reference/src/test/java/io/github/robsonkades/customer/config/CustomerSearchOpenApiTests.java`      | Default/group schemas for all eight variants; named search examples through deserialization and async HTTP.                                             |
| `assets/customer-reference/src/test/java/io/github/robsonkades/customer/config/CustomerValidationOpenApiTests.java`  | Create/PATCH/output schemas, nullability, bounds, examples, operation IDs/link, Location and differing write-path behavior; writes generated documents. |
| `assets/customer-reference/src/test/java/io/github/robsonkades/customer/config/GlobalErrorOpenApiTests.java`         | Common catalog, business-error merging, unannotated test probe, async unwrapping and query constraints.                                                 |
| `assets/customer-reference/src/test/java/io/github/robsonkades/customer/controller/CustomerSearchTests.java`         | Actual filters, ranges, sorting, limits and invalid search inputs.                                                                                      |
| `assets/customer-reference/src/test/java/io/github/robsonkades/customer/controller/ExceptionHandlersTests.java`      | MVC slice with real controller/service and mocked repository; business/framework errors and safe unexpected failures.                                   |
| `assets/customer-reference/src/test/java/io/github/robsonkades/customer/controller/GlobalExceptionHandlerTests.java` | Direct framework error/status/header handling, multipart, committed/disconnected response behavior.                                                     |
| `assets/customer-reference/src/test/java/io/github/robsonkades/customer/MainTests.java`                              | Context, base document/body metadata and hidden servlet error response behavior.                                                                        |

## Build, configuration and provenance

- `assets/customer-reference/pom.xml`: exact Java, Boot, springdoc and test dependencies.
- `assets/customer-reference/src/main/resources/application.yaml`: application name, Problem Details and disabled generic advice-response inference.
- `assets/customer-reference/source-provenance.json`: original source hashes and dirty-working-tree identity.
- `assets/customer-reference/README.md`: access rules and scope limits.
- [Verification](verification.md): evidence boundaries and reproducible acceptance cases.

No source class is replaced by pseudocode or an ellipsis. Before copying a class, read its
collaborators and tests; never infer missing production configuration from a test-only bean.
