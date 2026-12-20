# Complete API documentation

"Documente a API", "gere o Swagger" and "document this endpoint" request a usable
consumer contract. Apply the full depth below to the requested scope, including
when the user supplies no checklist. Implement it in the target and add regression
tests. For an explicit review, report gaps and evidence. For a surgical fix, keep
the change local. A generated page with inferred schemas alone is incomplete.

## Establish coverage

Start from the application. Compare the [operation and property inventories](springdoc-openapi.md#inventory-before-annotation)
against the emitted document in both directions. Include inherited mappings, media
variants, optional fields, nested collections and map values, errors and every
published group. For an API-wide request, account for every public operation.
Use the [feature families](springdoc-openapi.md#review-every-applicable-feature-family)
to check security, headers, links, uploads and other capabilities beyond the example.

For Spring MVC code-first generation, use the Springdocs example below as the default.
If an approved specification, REST Docs or a restricted publication pipeline already
owns the contract, keep [that authority](contract-delivery.md) and apply equivalent
coverage there. Preserve wire behavior, authorization, dependency versions and the
consumer language. Explain fields and rules in the API's vocabulary. Keep examples
synthetic. Never copy the sample's contact, criticality, identifiers or domain rules
into another service as facts.

## Document each operation

1. Follow [CustomerApi](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/CustomerApi.java) for a new contract interface.
   Place the shared mapping and described tag there, then the method mapping, stable
   unique operationId, action summary and Markdown explaining choices, preconditions,
   effects, response and recovery. Keep the [controller](../../assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/CustomerRestController.java)
   focused on delegation. Reuse an existing mapping owner without duplicate annotations.
2. Describe each path, query, header and cookie parameter with wire name, location,
   presence, type, encoding, accepted values, constraints, defaults and examples.
   Specify request presence and each accepted media type. Keep Spring's binding
   `@RequestBody` distinct from [@ApiRequestBody](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/ApiRequestBody.java),
   whose runtime `@AliasFor` attributes forward description, required and content.
3. Document each success status, condition, media type, typed body and emitted headers.
   [@ApiCreated](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/ApiCreated.java) keeps the inferred response schema with
   `useReturnTypeSchema = true` while accepting local descriptions and examples.
   Check the concrete payload after wrapper unwrapping. Keep bodyless responses empty.
   Link related operations only when the target and parameter source exist in that contract.
4. For CRUD, search, pagination, async results, PATCH and `Location`, adapt the
   [Customer example](customer-pattern.md). Its global error policy belongs to that
   example. Prefer the operation-specific selection below in a new contract.

## Make schemas and examples agree

Describe every public property in each direction. Include meaning, JSON type,
presence, omission versus null, defaults, enum, formatting, units, bounds, patterns,
item constraints, read/write access and a representative value where applicable.
Trace normalization and validation beyond the DTO. Follow [schemas and examples](schemas-and-examples.md)
for composite types, partial updates and serialization rules.

- [CreateCustomerRequest](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/model/CreateCustomerRequest.java) uses a sealed
  interface with Jackson subtypes. Preserve the real discriminator name and values.
  Align `oneOf`, `discriminatorMapping`, required discriminator and singleton branch
  values, including virtual JSON properties declared with `@SchemaProperty`.
  Check every example selects exactly one branch. Preserve leading zeros and
  alphanumeric identifiers as strings.
- [CustomerResponse](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/model/CustomerResponse.java) describes generated IDs,
  read-only timestamps with `date-time`, response enums and omitted request fields.
  Check output independently, including fields which must never be returned.
- Keep named JSON examples in a feature-local class like [CustomerApiExamples](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/CustomerApiExamples.java).
  Give each `@ExampleObject` a stable name, summary and useful description. Pair a
  request and success example per meaningful variant, plus empty, boundary and
  failure scenarios where applicable. Keep examples as JSON values in the emitted
  media type. Avoid mixing `example` with `examples` on the same media type.
  The two successful customer variants and two distinct 422 corrections illustrate
  the expected depth. Invalid inputs belong in negative tests.

## Select failures per operation

Trace controller, validation, advice, filters and infrastructure. Attach only
supported statuses. The example's POST declares 201, 400, 406, 415, 422 and 500.
Its reusable [annotation library](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/) also covers 401, 403, 404, 405, 409,
413 and 503. Extend or reduce that set to match the actual API. Preserve a mandated
shared catalog using the [merge rules](springdoc-customization.md#shared-errors-without-losing-specific-contracts).

Use composed runtime annotations like [@ApiBadRequest](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/ApiBadRequest.java)
for repeated contracts. Set the status, a default description and a named example.
A local description override must retain default content. When replacing content,
supply its media type, schema and named examples together, as in
[@ApiUnprocessableContent](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/ApiUnprocessableContent.java) on the customer POST.
Keep response references and inline overrides distinct. Check an unannotated
operation and an operation with a partial override for unintended responses.

For RFC 9457, match the actual `application/problem+json` payload.
[ProblemDetailSchema](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/ProblemDetailSchema.java) exposes `type` and `instance`
as URI references, required `title` and `status`, `detail` and optional `errors[]`
with [field, code and message](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/model/ValidationError.java). Preserve flattened
extensions, requiredness and the API's actual error shape. Match HTTP status,
explain how to correct each failure and omit internal details. Documentation-only
schemas and annotations must leave runtime error handling unchanged.

## Make the contract usable

- Populate title, supported version, purpose, contact when known, accepted formats,
  error interpretation and implementation state. Verify resolved values in `info`.
  The [configuration](../../assets/springdocs-reference/src/main/resources/application.yaml) uses
  `springdoc.open-api.info` with Maven version filtering and a runtime override.
  Use the target's supported configuration mechanism and version policy.
- Carry confirmed domain, criticality and seasonality through
  [@TechMetricsExtension](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/TechMetricsExtension.java) and a
  [GlobalOperationCustomizer](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/TechMetricsExtensionCustomizer.java).
  Read the handler's method annotation, including interface metadata. Emit
  `x-techmetrics` only on annotated operations with string `apiDomain`, string
  `apiLevel` and boolean `seasonal` (default `false` in this convention).
  Check both annotated and ordinary operations. Report missing classification data
  when needed instead of guessing it.
- For interactive documentation, enable operation IDs, request duration, extensions,
  filtering, both model expansion depths (2 in this example) and copyable cURL
  snippets for Bash, PowerShell and CMD. Check [Swagger UI configuration](https://swagger.io/docs/open-source-tools/swagger-ui/usage/configuration/).
  Prefer supported settings. The [initializer transformer](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/SwaggerSnippetsTransformer.java)
  adds `requestSnippetsEnabled` to the tested webjar while preserving springdoc's
  initialization. Recheck this integration on upgrades. Follow [UI and publication](swagger-ui.md)
  for access, proxies and browser checks. Keep local tooling within the existing
  exposure policy.
- Include short usage instructions in the project's guide. Give the actual build
  command, document and UI locations, authorization prerequisites, a runnable
  request, expected response, failure and correction. Label planned behavior
  explicitly. Keep unsupported flows out of the public contract.

## Verify the result

Add tests in the target. Use [OpenApiTests](../../assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/OpenApiTests.java) and
[disabled documentation](../../assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/SpringdocsApplicationTests.java) as examples.
Generate the actual document and check operation IDs, exact statuses, headers,
media types, resolved references, properties, discriminator branches and named
examples. Check metadata, extension scope, overrides, UI configuration and disabled
routes. Validate the document and examples against the emitted dialect. Round-trip
request examples through the configured mapper and compare representative positive
and rejected requests with the actual HTTP boundary. Run the [fidelity checks](springdoc-openapi.md#verify-and-report-fidelity)
for each published document. Exercise Try it out, example selection and snippet
output in a browser when delivering the UI.

To replay the packaged tests, copy `assets/springdocs-reference/` to a temporary
directory and run `mvn -B -ntp verify` there. The [POM](../../assets/springdocs-reference/pom.xml) uses Java 25,
Spring Boot 4.2.1 and springdoc 3.2.1. This adaptation of Springdocs has a test-only
controller and simulated registration dependency. It demonstrates documentation
and binding. The 201 and 422 business outcomes are proposed. Verify the target's
actual implementation separately.

Report the operations and variants covered, contract and guide locations, tests run
and any missing, inapplicable or unverified capabilities with reasons. Separate
generated-contract, runtime and browser results. Do not claim completion with
unexplained gaps in operations, properties or applicable features.
