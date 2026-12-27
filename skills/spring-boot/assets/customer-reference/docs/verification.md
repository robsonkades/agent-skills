# Verify the Customer snapshot

## Verify source fidelity first

For a replay, compare the SHA-256 of each packaged source with its entry in
[source-provenance.json](../source-provenance.json). Hash production
Java, pom.xml and application.yaml as shipped. For tests, strip only the DisplayName import
and annotations in memory before hashing. All 56 test methods must have DisplayName.
Report any mismatches before attributing results to this snapshot. A later checkout can
legitimately differ.

When refreshing, inventory the checkout again, including new collaborators and tests.
HEAD alone is insufficient for a dirty working tree: preserve hashes and the selection rule.
Never edit the reference project to make a skill example pass or restore deleted classes
from an older commit.

## Reproduce only the authorized checks

Use the [isolated copy procedure](../../../references/fixture-routing.md).
For requested tests expect 126 executions across seven classes. Inspect both emitted
documents under `target/openapi/`. `openapi.json` is the default and `contract-test.json`
belongs to a test-only group. Exclude the test probe when counting business operations.

## What each check establishes

- **Operations and properties:** compare interface mappings and DTO/record properties to
  generated output. Cover every media type, parameter/default, required/null state,
  concrete response, Location and retrieval link. The [matrix](customer-coverage.md)
  inventories all six business operations and 19 schemas.
- **Search composition:** verify all eight singleton tags, discriminator mapping, use-site
  oneOf and variant allOf. Check named examples, nullable enums, both allowed date bounds,
  invalid ranges, sort priority and collection limits. Use the
  [search error cases](customer-coverage.md#verify-search-errors-by-failure-stage) to
  check whether a schema-valid error example can occur on the documented operation.
- **Distinct write paths:** compare create/PUT Bean Validation to tree-based PATCH and
  domain normalization. Preserve different text/date/state rules. Execute complete write
  examples, empty/null/unknown-field PATCH failures and supplied-address requirements.
- **Error ownership:** exercise scoped business advice, framework hooks, unexpected failures
  and hidden servlet dispatch. Assert status/body/media type/instance, headers such as
  405/Allow, validation extensions and committed/disconnected behavior. Conditional
  catalog entries such as 401/429 do not establish runtime enforcement.
- **Customization:** default/group tests cover inherited metadata, ApiRequestBody aliases,
  async unwrapping and business/common error merging. If changing the merge algorithm,
  also test explicit response references, incompatible schemas, singular examples,
  preserved named examples/headers and repeated customization.
- **Readable tests:** retain focused assertions and parameterized cases, with DisplayName
  on every test method.

For requested document validation resolve local references and check both documents with
an OpenAPI 3.1 validator. Check media examples and boundary cases with JSON Schema 2020-12
including format assertions. Keep validator results separate from MockMvc and UI evidence.

## Inspect Swagger UI

Only for a requested browser check, package the temporary copy. If tests were not requested, keep them disabled.

```powershell
mvn -B -ntp -DskipTests package
java -jar target/customer-0.0.1-SNAPSHOT.jar --server.address=127.0.0.1 --server.port=0
```

Read the allocated port from the startup log, then open
`http://127.0.0.1:<port>/swagger-ui/index.html`. Loopback and random port are command-line
overrides for this review, not settings added to the copied `application.yaml`.
Stop the server when finished. Use disposable data in this isolated process.

Check the rendered contract and execute a representative consumer flow:

1. Inspect the six operations, request/response schemas and named examples, including
   the eight tagged search filters and separate create, PATCH and response models.
2. POST a documented create example. Inspect the 201 response, normalized fields and
   absolute `Location`, then GET the returned resource.
3. List/search that customer using documented filters, page bounds and sort options.
   Inspect the populated and empty-page examples and discriminator choices.
4. PUT a complete replacement, then PATCH a documented partial root update. Confirm
   the unchanged ID and omission/null rules. A supplied address requires its complete
   required fields; the media type alone does not prove unrestricted recursive merge.
5. Submit an empty PATCH and inspect the documented business 400. Read the distinction
   between business-specific examples and the conditional common error catalog.

Record UI rendering and Try it out separately from document parsing, schema validation
and MockMvc results. An HTML 200 or a test-count summary is not browser evidence.

## Historical evidence only

Both generated documents passed Redocly CLI 2.65.0 with its minimal rules. Fourteen warnings
remain across the two files: one generated test-server URL warning and six absent-security
warnings per document. The source has no security scheme; adding one would fabricate policy.
Ajv 8.20.0 with ajv-formats 3.0.1 validated all 102 media-example occurrences and eight
null/enum/date-bound cases per document, with no failures. Shared/repeated examples are
occurrences, not 102 independent consumer scenarios.

The original loopback run exercised creation, retrieval via Location, listing, search,
replacement, patch and an empty-patch business 400. All seven response bodies passed
validation against the emitted schemas. That run reached the UI HTML and bundle
reference without executing a browser.

On 2026-12-16 (America/Sao_Paulo), a separate replay verified all 50 source hashes
using the procedure above and passed all 126 test executions. The packaged JAR ran
from a disposable copy on loopback with a random port, Java 25.0.3 and Maven 3.9.15.
Microsoft Edge rendered all six operations and eight search filter variants.
Swagger UI's **Try it out** produced the following results.

- POST returned 201. GET using the ID from `Location`, listing and a search by the
  example CPF returned 200. The search found the created ID.
- A complete PUT and a phone-only PATCH returned 200. The PATCH preserved the ID
  and address.
- PATCH with `{}` returned 400 and `application/problem+json` with type
  `urn:problem:invalid-customer`.

This replay covers those interactions in Edge. It did not revalidate the schemas or
exercise other browsers, every filter combination or production access controls.
