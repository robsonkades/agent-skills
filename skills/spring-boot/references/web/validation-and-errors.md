# Locate the rejecting layer

## Binding and validation

1. Exercise actual JSON token types before Bean Validation. Coercion can erase the original
   representation. Check absent, explicit null, blank, unknown, malformed and boundary values.
   Verify nested and collection element validation. Scope coercion changes to the intended type.
2. Compare validation before and after normalization. Distinguish Java UTF-16 length from
   code points and storage bytes. Check supplementary characters, NBSP and normalization
   collisions when identifiers are involved. Verify the domain rule on alternate entry paths.
3. Distinguish missing or malformed body, argument validation, method validation and return
   validation. Check class-level `@Validated` proxy behavior against built-in MVC method
   validation. Preserve existing failure formats and status. Invalid output is a server fault.
4. Map public error paths through actual Jackson names, aliases, indices and nested objects.
   Never expose rejected secrets, internal Java names or arbitrary exception messages.

## Partial updates

Establish the patch format from media type, consumer contract and implementation. Preserve
omission, explicit null, replacement and illegal states through binding and persistence.
For [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7396.html#section-2) recursively
merge object members. Null removes a member and arrays replace as a unit. Exercise an
existing nested optional value, then patch a sibling and verify the omitted value survives.
A mapper constructing a whole replacement address can silently clear it. Report any
mismatch between claimed semantics and observed behavior. Never silently change PATCH
behavior during documentation work. Treat JSON Patch operations separately.

## Failure ownership

- For standard Problem Details check `spring.mvc.problemdetails.enabled` and existing advice
  before adding infrastructure. Extend only where the consumer needs additional fields.
  A shared handler must preserve framework status, protocol headers and safe extensions.
- Controller-local handlers precede applicable advice. A high-priority catch-all can mask
  a later specific handler. Check wrapped causes, module selectors and actual order.
  Use `ResponseEntityExceptionHandler` hooks when retaining built-in mappings. Preserve
  override signatures. Never classify every persistence failure as conflict.
- Trace filter, method-security, MVC and servlet error dispatch separately. Propagate
  security exceptions to the configured policy or integrate that policy explicitly.
  Verify method denials cannot become 500. Do not write a second response after commit
  or disconnect. Sanitize unexpected failures while keeping one correlated diagnostic.

Verify applicable 400, 404, 405 with Allow, 406, 415, business conflicts and unexpected
500 paths. Use real known failures and confirm safe fields, status, media type and absence
of mutations. Do not manufacture a response catalog for unsupported cases.
