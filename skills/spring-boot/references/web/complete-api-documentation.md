# Complete API documentation

“Documente a API”, “gere o Swagger”, “complete a documentação” and equivalent requests
cover every public operation by default. Discover requirements in the project. A named
module, controller or endpoint limits breadth. Preserve depth except for an explicit
restriction such as “documente somente os erros”. In review mode report gaps without edits.

## Select scope and authority before editing

- Identify the authoritative specification, code-first springdoc pipeline, REST Docs
  snippets or maintained guide. Preserve it. Never introduce a second source of truth,
  authorization changes or new runtime behavior to satisfy documentation.
- For models, properties, variants or examples read [schemas and examples](schemas-and-examples.md).
  For inherited metadata, composed annotations, async responses, common errors, extensions
  or generation defects read [springdoc customization](springdoc-customization.md).
- Only for requested UI work or a change to documentation access or publication read
  [UI and publication](swagger-ui.md). UI work and contract tests are independent opt-ins.
  For an ordinary documentation request inspect current artifacts or an authorized local
  endpoint. If generation requires an unrequested suite, leave that check open.

## Reconcile coverage

Apply the checks below to each affected public operation. Track
`group | method/path | variant | rule | expected | observed | status | evidence` internally.
Add profile, direction, response status, media type and JSON path where relevant.

- **DOC-01 — Inventory.** Compare effective MVC mappings, profile selectors, inherited
  routes and published paths in both directions per group. Separate implemented behavior,
  simulated responses and design intent. On a document 404 inspect registration, profile
  and URL. Mark its contents unverified.
- **DOC-02 — Identity.** Verify resolved `info` title, version, purpose and actual contacts.
  Trace generic values through recognized keys, filtered resources and overriding beans.
  Preserve local version policy. Document servers, usage, access and implementation status.
- **DOC-03 — Operation.** Check stable unique operation IDs, described tags, preconditions,
  effects, recovery and any replacement for deprecated behavior. Resolve each parameter
  by public name and location, including Path Item and interface inheritance. Check encoding,
  style, defaults and constraints. Correct omissions at their owner.
- **DOC-04 — Representation.** Distinguish body presence, required properties and permitted
  nulls. Resolve `$ref` and apply all `allOf` constraints in each `oneOf` branch. Inspect
  request, success and error shapes through nested fields, list items, maps and multipart
  parts. Preserve allowed omissions in partial updates.
- **DOC-05 — Response.** Verify statuses, conditions, media, schema, headers and examples.
  Trace validation, advice, filters and infrastructure. Compare standard, overridden and
  excluded uses of shared errors. Repair once and verify untouched consumers in each group.
  Publish a conditional catalog only when owned by the target. Preserve bodyless responses.
- **DOC-06 — Scenario.** Pair named requests and successes. Verify serialized names,
  discriminator, derived values and omissions. Include applicable boundaries, empty results
  and corrections. Ensure each error path exists in that variant and the guidance fixes it.

- **Security** — compare schemes, scopes and public overrides with actual policy. Schemes in
  one requirement combine with AND, array entries with OR. Empty operation security overrides
  global security. An empty requirement object permits an anonymous alternative. Never model
  bearer credentials as an ordinary header parameter.
- **Relationships** — test link expressions against real response shape and target parameters.
  Resolve targets per group. Verify Location separately. Include pagination origin, bounds,
  sort priorities, tie-breakers and continuation. Include callbacks, webhooks, binary or
  streaming formats only for observed contracts. Record unsupported generator features.

## Verify and deliver

Generate or inspect every in-scope artifact from the current revision within the mode limits.
Validate document semantics and named examples with tools supporting the emitted dialect.
A parser proves syntax only. For REST Docs inspect assembled snippets and uncovered
subsections. For requested contract tests exercise actual valid and rejected calls, omission,
null, defaults and every relevant variant with the configured mapper and real response.
Separate browser results, runtime behavior and document evidence.

Count each unit–rule pair once, keeping independent properties distinct. Classify each
as satisfied, divergent, absent, unverified or inapplicable with a reason. Missing evidence
or unknown applicability stays unverified. Claim absence only from an inspected source.
Repeat affected checks after correction. Reconcile before/after totals by group for operations,
properties, responses and examples. Report gaps, evidence and artifact paths. Show the full
matrix only on request. NEVER claim completeness with unresolved coverage or stale evidence.

For a full delivery update the existing usage guide with commands, locations, prerequisites,
a synthetic request, success, failure and correction. Separate editorial changes, published
structure and runtime proof.

See [OpenAPI operations and schemas](https://spec.openapis.org/oas/v3.1.1.html) and
[springdoc](https://springdoc.org/faq.html).
