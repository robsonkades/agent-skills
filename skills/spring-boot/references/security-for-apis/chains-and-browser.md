# Check route coverage, object access and browser behavior

## If a surface or security rule changes

Map method, path, servlet context, dispatcher, ordered chain matcher, credential, authority and
expected response. The first matching `securityMatcher` selects a chain. `requestMatchers` and
`anyRequest` authorize only within that chain. Unmatched requests have no protection from
Spring Security. Verify the intended fallback against a real handler outside the API prefix.

- Test exact and neighboring routes, alternate methods, trailing slashes, servlet base paths,
  a management port and relevant encoded paths. Preserve the firewall. Use `permitAll` on
  approved public routes when the rest of the filter chain must still run.
- Trace ERROR, FORWARD and ASYNC dispatches. A deny-all fallback can turn a legitimate error
  into an authorization failure. Verify the original status and body through the container.
  Do not open a public error route to repair a dispatcher mismatch.
- For bearer APIs, distinguish missing or invalid credentials (401 with challenge) from
  insufficient permission (normally 403). Identify CSRF or CORS rejection separately.
  Preserve headers and redact sensitive details in bodies and challenges. Test with
  sentinel values. A controller advice alone cannot translate pre-dispatch failures.

## If the method or record is protected

Check `@EnableMethodSecurity`, proxy crossing, call order and non-HTTP callers. Prevent
a catch-all MVC handler converting access failures to 500. Let the security mechanism
translate them or integrate the same policy. A post-authorization check after a side
effect is too late. Verify both method denials and filter denials.

Use authenticated membership to constrain every query, count, secondary lookup and update.
Do not post-filter pages or bind ownership, privilege or tenant fields from general DTOs.
If authorization can change between read and write, enforce the predicate atomically or
use a suitable lock/version check. Test a concurrent reassignment and verify the stored
state independently. Apply a chosen concealment policy consistently to missing and
inaccessible records.

For worker checks, propagate only the intended security context through the selected
executor. Verify the same worker after Alice, Bob, a failure and an anonymous submission.
Test restoration of preexisting worker state. A trace header cannot establish identity.

## Browser decision table

| Accepted credential delivery on this surface                                                 | CSRF decision                                                                                                            |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Caller explicitly sets `Authorization: Bearer`; no cookie/session/Basic alternative accepted | A scoped CSRF disable is justified for this contract. Verify credential-free browser submissions cannot authenticate.    |
| Browser automatically sends an authentication cookie, including a self-contained JWT cookie  | Retain CSRF protection on unsafe methods; stateless token content does not change browser delivery.                      |
| Browser Basic authentication or a combined browser login/API surface                         | Inspect automatic credential behavior and retain the required browser protections; separate chains when policies differ. |
| Credential transport is unknown                                                              | Inspect clients, gateway rewrites and credential resolvers before disabling CSRF.                                        |

`SessionCreationPolicy.STATELESS` governs Spring Security's use of the HTTP session for
security context. It does not prohibit application code or other libraries from creating a
session, and does not turn a cookie into an explicitly supplied credential. Diagnose
unexpected `JSESSIONID` at its creator. Keep safe HTTP methods free from business mutations.
[Session behavior](https://docs.spring.io/spring-security/reference/servlet/authentication/session-management.html),
[stateless CSRF cases](https://docs.spring.io/spring-security/reference/features/exploits/csrf.html).

For a cookie/browser application, use the version's supported CSRF token repository and
request-handler pairing; test missing, invalid and valid tokens. A CSRF token cookie must
be paired with a request token comparison, not accepted merely because the cookie exists.
SPA handling depends on deferred tokens, BREACH masking and refresh after login/logout;
read the version-specific [SPA integration](https://docs.spring.io/spring-security/reference/7.1/servlet/exploits/csrf.html)
before transplanting a cookie-token snippet. `SameSite` can complement this contract.

## CORS is a browser permission policy

Process legitimate preflight before authentication because it normally carries no user
credential. Wire the relevant `CorsConfigurationSource` to the selected chain; explicitly
select the source when several sources/chains exist. Allow only intended origins, methods
and request headers. For header bearer requests, allow `Authorization`; do not set
`allowCredentials(true)` merely because an Authorization header is used.

Credentialed cookie requests need trusted origins and intentional credentials support.
`allowedOrigins("*")` with credentials is invalid; a wildcard origin pattern or arbitrary
Origin reflection can still grant untrusted origins credentialed response access. An
intentional uncredentialed public API can have a wider origin policy. CORS is not server
authorization: non-browser clients are unconstrained, and browser requests may cause effects
even when JavaScript cannot read a response. Test allowed and hostile preflight and actual
requests independently. [Spring CORS integration](https://docs.spring.io/spring-security/reference/7.1/servlet/integrations/cors.html).

Check [dispatcher authorization](https://docs.spring.io/spring-security/reference/servlet/authorization/authorize-http-requests.html)
against the selected chain and actual deployment.
