# Follow the Servlet request

Record the effective route, media types, binding, validation, principal, transaction,
response status, headers and exception owner. Include inherited mappings and the actual
message converters. Reproduce failures with sanitized input and the same dispatch type.

## Mandatory routes

- For binding, validation, PATCH, exception handling or response bodies read
  [validation and errors](validation-and-errors.md).
- For body limits, untrusted JSON or input memory pressure read [request bounds](request-bounds.md).
- For async work, uploads, streaming, quotas, Tomcat tuning or timeout changes read
  [capacity and lifecycle](capacity-and-lifecycle.md).
- For new routes or caller-dependent behavior read security `references/security-for-apis/guide.md`.
  For a changed published contract or documentation request read
  [complete documentation](complete-api-documentation.md) for the affected scope.

## Decide by wire behavior

- Preserve Boot MVC defaults. Use `WebMvcConfigurer` for local extensions. Require evidence
  that full MVC takeover is necessary before adding `@EnableWebMvc`. Check retained converters,
  content negotiation and error handling after customization.
- Keep HTTP-specific status and headers at the adapter. Prefer concrete typed responses.
  NEVER leak entities, lazy proxies, framework pagination internals or unauthorized fields.
- For 201 with Location verify the URI round trip, context path, safe origin, encoded ID
  and query exclusion. Reject unsafe caller-selected segments before writing. For 202 name
  the actual acceptance and recovery mechanism. Keep 204 and 304 bodyless.
- For conditional writes coordinate strong `If-Match` comparison and mutation atomically.
  Verify the agreed missing-precondition behavior, 412 for failed HTTP preconditions and
  competing edits. A shallow content ETag cannot guard an earlier unconditional write.
- For idempotency bind key, principal, operation, payload equality, retention and replay
  outcome. Exercise simultaneous duplicates. Verify paging bounds and deterministic ties.

Use the real server for connector behavior, dispatch and transport. Check response headers,
media type and independently observed side effects for both success and failure.
