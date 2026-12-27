# Trace caller access through the application

Start with the real operation, accepted clients, credentials, trusted identity source and
allowed objects and fields. Identify every route to the operation, including management,
gateway bypass, direct bean entry, jobs and alternate servlet paths. Preserve an explicitly
public operation. Never infer public access from missing security configuration.

## Mandatory routes

- For HTTP exposure, matcher order, browser credentials, denials, method policy, async
  identity or tenant checks read [chains and browser controls](chains-and-browser.md).
- For bearer transport, validation, identity, scopes or role conversion read
  [token validation](token-validation.md).
- For Servlet OAuth2 resource-server setup, key retrieval or introspection also read
  [resource server](resource-server.md). Do not add login redirects to a bearer API.

## Prove the actual decision

1. Trace request → winning chain → authentication → authorities → method → authorized
   object query or mutation. Mark where each decision is enforced. NEVER trust an unsigned
   caller or tenant header. For forwarded identity verify trusted hops strip caller values,
   authenticate the gateway and restrict direct access. Exercise a conflicting header.
2. Test anonymous, authenticated but insufficient, permitted and wrong-owner cases appropriate
   to the surface. Include a real unlisted handler. Assert denied requests reveal no protected
   data, trigger no mutation and cause no outbound effect. Verify allowed access still works.
3. Use the real chain. A simulated user or `jwt()` can exercise downstream permissions.
   It bypasses credential validation. Test changed converters directly and through production
   wiring. Use the actual decoder for trust changes.
4. For a review report the reachable caller, exact rule and protected consequence. Distinguish
   source-visible behavior from assumptions about ingress. Do not claim exposure or protection
   from the absence of one annotation.
