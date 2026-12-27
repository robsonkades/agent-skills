# Inspect the emitted OpenAPI before adding a workaround

Compare runtime behavior, annotation inputs and each generated group. Fix the narrowest
owner. Perform the checks below with available artifacts. Create or run contract tests
only in the requested test mode.

## API interfaces and composed annotations

Preserve an established API interface that owns mappings, parameters, Swagger metadata and
validation, with a concrete controller implementing delegation. Inspect inherited methods
and parameter annotations; scanning only annotations directly on the implementation misses
this contract. Verify effective MVC mappings and generated operations together. Do not
duplicate parameter constraints on overrides without checking Bean Validation inheritance.

Spring binding `RequestBody` and Swagger documentation `RequestBody` are different annotations.
Honor project import conventions. Where the project forbids fully qualified annotations and
the simple names collide, a method-level composed annotation such as `ApiRequestBody` can
wrap Swagger's annotation while the API interface imports Spring's binding annotation.
Use runtime retention, the appropriate target and `@AliasFor` pointing to the exact Swagger
attribute for forwarded `description`, `required` and `content`, with compatible attribute
types/defaults. A same-named member alone is not a verified alias.

Do not assume every annotation reader supports every form of composition. Confirm the
resolved springdoc discovery path, and assert the emitted body presence, description, media
type, schema and named examples. Reusable response annotations need the same check, including
their interaction with `@Operation.responses`, `@ApiResponses` and interface overrides. If an
existing layout works, preserve it; annotation relocation is not a goal in itself.

For operation-specific failures use only evidenced responses. A composed annotation's
description override must preserve default content. When replacing content, supply media,
schema and named examples together. Confirm `useReturnTypeSchema` retains the concrete success
type. If `x-techmetrics` is requested, read verified method or interface metadata and emit
`apiDomain` and `apiLevel` as strings and `seasonal` as boolean on annotated operations only.
Never invent a classification. Verify one plain operation remains unchanged.

## Async response inference

Trace the final nested generic payload, status and headers. Never document executor internals
or infer 202 from an async wrapper. For a demonstrated missing wrapper check the resolved
springdoc API before registering it. In 3.1.1, `SpringDocUtils.getConfig().addResponseWrapperToIgnore`
can register a non-wire wrapper before generation. Account for JVM-wide state. Verify both
an explicitly typed operation and an inferred response in each group. When tests are requested,
dispatch the async result before asserting its final response.

## Shared errors and group scope

Register owned components explicitly. Use a global customizer only for policy shared across
groups. If advice inference is disabled, explicitly cover applicable errors. Preserve response
references, local overrides and unrelated controllers.

- Preserve success statuses, Location, links and operation-specific error descriptions.
  For an absent applicable status, a reusable response reference can supply the common part.
- Preserve explicit response `$ref` ownership, including external references. Do not add
  content/examples as siblings and assume they augment the referenced Response Object.
  Enrich its owning component or use an intentionally complete inline response instead.
- For an inline response, keep existing media types, headers, links and schema. Add common
  examples only when they satisfy that schema; a domain-specific envelope may be incompatible
  with the generic Problem Details example. Existing named examples win name collisions.
- Respect the exclusivity of media `example` and `examples`. Do not replace a deliberate
  inline example with a generic example set. Preserve explicit header overrides.
- Do not mutate a shared component to add one endpoint's business error. A new unannotated
  controller must not inherit another module's missing-customer or conflict example.

For Problem Details, describe flattened extension fields at the top level, required versus
optional presence, nested violations, public field paths, localization and unknown-extension
handling. Include parameter/header/cookie/part identifiers, supported methods/media types and
upload limits only where the handler emits them. Preserve applicable protocol headers such
as Allow, Accept-Patch, WWW-Authenticate and Retry-After; do not turn illustrative values into
configured limits or a promise that a header is always supplied. Trace security, servlet error
dispatch and committed-response/disconnect paths independently of MVC advice.

Compare standard, overridden and excluded operations. For requested regressions apply
the customizer twice, test name collisions, singular examples and incompatible schemas,
and check a second group for accidental mutation.

## Targeted schema repair

Compare three artifacts before adding a fix: the runtime contract, the annotation/model
input and the generated schema. Prefer correct inference or a local metadata correction;
use a customizer/model converter only for a demonstrated lost or contradictory constraint.
Keep the fix scoped to owned schemas/properties and the affected input/output direction.

Common checks include lost `minLength`/pattern metadata after validation inference, nullable
arrays/enums, numeric defaults becoming strings and collection examples disappearing. Use
[schema semantics](schemas-and-examples.md) to choose the correction; setting a keyword
without checking its interaction with `$ref`, `enum` or composition can create an impossible
schema. In Swagger Core's 3.1 models, inspect `types` as well as legacy `type`; verify the
serialized result rather than treating an in-memory setter call as evidence.

Account for Jackson naming strategies, views, explicit component names and multiple
composition branches. Never silently skip a required schema or property. Preserve
unrelated constraints and examples. Recheck every affected group and remove workarounds
once the resolved generator proves correct inference.
