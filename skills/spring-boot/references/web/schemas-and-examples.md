# Match every schema to the wire

Compare actual binding, validation, normalization, serialization and the emitted schema.
For documentation-only work inspect existing evidence. Run contract tests and exercise UI
only under their separate explicit requests.

## Presence, null and direction

Required parameter, required request body and an object's required property are separate.
Presence does not imply non-null, and non-null does not imply non-empty. Use
`Schema.requiredMode` for current Swagger annotations rather than the deprecated Schema
`required` attribute; Parameter/RequestBody have their own `required` contracts.

In OAS 3.1, express an allowed null with the relevant JSON Schema union/variant (for example
types string and null); do not transplant OAS 3.0 `nullable` blindly. Check actual generator
output and client support. Java primitive defaults, constructor defaults, query defaults and
schema defaults are different mechanisms. A schema default describes a receiver's behavior;
it does not cause MVC/Jackson to apply one.

Null must satisfy every active constraint. `type: [string, null]` with an enum containing
only strings still rejects null. When null is accepted, include it in the enum or use a
separate null alternative, including when the enum comes through a reference/composition.
Test omission, explicit null, each wire enum value and an unknown value independently.
Defaults such as `exact` or `ASC` must describe the actual handling of omission and null;
do not assume both trigger the default just because a Java field can be null.

Inspect nullable referenced objects in generated 3.1 schemas. A sibling `type: null` beside
`$ref` to a non-null object is an intersection, not a union: neither null nor the object
satisfies it. Verify both values and all groups before choosing a targeted correction.

| Contract                                                      | Appropriate representation                                                            | Counterexample to catch                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Create requires name; patch omission preserves name           | Separate operation schemas or another explicit presence-aware contract                | Reusing create required-list makes a legal partial patch appear invalid             |
| Optional note: absent preserves; null clears; string replaces | Presence-aware binding plus optional property admitting null, examples for all states | Plain nullable record field collapses omission and null before business logic       |
| Server ID appears only in output                              | Separate DTO or readOnly documentation plus actual serialization/binding policy       | `@Schema(accessMode=READ_ONLY)` alone is treated as runtime input rejection         |
| Secret accepted only in input                                 | Write-only JSON binding and schema, request-only synthetic example                    | Documentation hides the property but runtime serializes it or logs rejected input   |
| Unknown fields rejected                                       | Schema additionalProperties policy aligned with actual mapper/validator               | Documenting a closed object while runtime silently ignores meaningful client errors |

For each property record consumer meaning, public name, units, type, format, presence,
nullability, default, bounds, normalization and example. Include collection and map values.
Check numeric defaults retain their JSON type. Java string length, JSON Schema code points
and database bytes can differ. Check regex anchoring, enum wire names, decimal precision
and actual format validation. Separate creation, replacement, patch and output constraints.
For PATCH read and apply [real merge behavior](validation-and-errors.md#partial-updates).

## Containers and polymorphic input

- Distinguish collection constraints from item constraints and legal null elements.
  Compare omission, empty, minimum, maximum and nested violations. Verify array examples
  survive generation as arrays. Check `@ArraySchema` metadata on both levels.
- Resolve `$ref`, apply every `allOf` constraint and require each `oneOf` example to match
  exactly one branch. Align the actual discriminator, required tag, mapping and singleton
  branch values with Jackson. Include virtual discriminator fields where inference omits them.
- Reject same-instance cycles such as base → union → variant → base. Allow true recursive
  collections and object properties. Inspect missing, unknown and ambiguous discriminator
  cases. Do not publish an impossible schema to silence a renderer.
- For date intervals requiring at least one non-null endpoint, check an empty object,
  both null, either endpoint and both bounds. Document ordering checks enforced in code.
- For multipart requests verify encoding and MIME type per part. For binary responses
  verify headers, range support and documented representation against the actual dialect.

## Named examples

Provide minimal and optional-rich requests, meaningful variants, successes and applicable
failures. Use stable names, useful summaries and descriptions. Match response identifiers,
derived fields, timestamps and error paths to the same scenario. Keep invalid examples out
of the valid request set. Use synthetic values and the consumer's language.

Never combine `example` with `examples` on one media type or `value` with `externalValue`
on one example. Inspect the serialized JSON value for double encoding. Verify every occurrence
against its resolved directional schema. Report unsupported format checks and runtime-only
constraints separately.
