# Trace the Customer example

Use the [source index](customer-source-index.md) to locate the matching mechanism.
Keep the target API's existing owners. NEVER copy the entire reference to document one route.

## Trace the selected operation

1. Compare the inherited `CustomerApi` mapping with `CustomerRestController`. Unwrap
   `WebAsyncTask<ResponseEntity<T>>` to its final status, headers and concrete payload.
   Inspect `OpenApiConfiguration` for the early wrapper registration.
2. Follow DTO binding and business normalization separately. Create/PUT validate raw
   input. PATCH binds a tree and uses a documentation-only model. Check the
   [nested replacement mismatch](../README.md#known-mismatch) before adopting examples.
3. Inspect the runtime-retained `ApiRequestBody` alias and its emitted content. Trace
   named examples to `CustomerApiExamples`. For search or page variants use the
   [operation matrix](customer-coverage.md) to check all discriminator choices.
4. For a missing constraint compare the record accessor, `RecordSchemaMetadata` and
   the allowlist in `CustomerSchemaOpenApiCustomizer`. Recheck input and output
   separately, including nullable enums and conditional date bounds.

## Separate four parts of the error contract

| Trigger                                | Owner and check                                                                                                         |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Customer missing or invalid            | Highest-precedence scoped `CustomerExceptionHandler`, 404 or 400 with the matching feature URN                          |
| MVC validation or unexpected exception | `GlobalExceptionHandler`, preserve framework status, headers and body. Return-value validation remains a server failure |
| Servlet error dispatch                 | Hidden `GlobalErrorController`, inspect error attributes and original URI. NEVER publish the servlet exception message  |
| Generated operation                    | `GlobalErrorOpenApiCustomizer`, verify component references and inline business examples separately                     |

The common catalog attaches 18 statuses plus default conditionally. Never claim every
entry is reachable. `springdoc.override-with-generic-response=false` affects generation.
For catalog changes read [customization](../../../references/web/springdoc-customization.md).
Check local headers and named examples win, explicit references survive, and applying the
customizer twice leaves default and grouped documents unchanged.
