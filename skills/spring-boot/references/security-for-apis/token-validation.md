# Validate the credential that reaches the service

Use the resolved Security patch. The 7.1.0 examples below describe that API surface only.

## Transport and trust

Reject URL access tokens. Trace TLS termination, gateway rewrites and bearer resolution.
For a header-only contract exercise the same synthetic credential via header, cookie,
query and form. Only the agreed transport may authenticate. Never log bearer values.

| Choice                     | Use when                                                                                | Cost and failure contract                                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Locally verified JWT       | Issuer supplies signed access tokens and bounded expiry meets revocation requirements   | Requests can use cached keys; revocation is not automatically checked on each request. Discovery, key refresh and unknown key IDs still depend on the issuer's key service.             |
| Opaque-token introspection | Per-token authorization-server decisions or revocation freshness justify a remote check | Requires credentials, bounded connection/read timeouts and an availability plan. Caching introspection lengthens the revocation window; failure must not become authentication success. |

For introspection require an active API access token, expected issuer or provider, audience,
purpose and privileges where contracted. Bound HTTP waits, credentials, cache size and
revocation lag. Fail closed on malformed responses and outages. Distinguish unavailable
validation from rejected credentials. Use [resource server](resource-server.md) for remote checks.

## JWT acceptance

- **Trust source:** fixed trusted issuer/key endpoint or a controlled allowlist for multiple
  issuers. Unverified claims may select an allowlisted authentication manager; they must not
  trigger arbitrary issuer discovery or network fetches. Keys come from configured trust,
  never a token-supplied URL. Use TLS for issuer and introspection communication.
- **Cryptography:** accept the agreed signing algorithm(s) and suitable verification keys.
  Reject unsigned tokens, wrong keys and algorithm substitutions. A `kid` selects a key;
  it does not establish trust. Restrict algorithms according to the provider contract rather
  than accepting whatever the token names.
- **Claims:** exact issuer, intended API audience, timestamp/skew and profile-required
  claims. Check missing claims as well as wrong values. Some generic validators check a
  timestamp only when present; requiring access-token expiry is a separate contract.
- **Purpose:** validate the issuer's agreed access-token profile. Decode-only parsing, or
  a valid signature from the same issuer, does not reject an ID token intended elsewhere.

Spring's resource-server configuration supports issuer discovery and JWKS, with audience
validation configured explicitly. Supplying `jwk-set-uri` directly does not itself check
issuer; preserve issuer validation. A custom `JwtDecoder` or `.decoder(...)` overrides the
default decoder: inspect it instead of assuming Boot properties still apply. Likewise,
`setJwtValidator` replaces the validator; compose with defaults where using the generic JWT
profile. Do not replace issuer/time validation with an audience-only predicate.
[JWT configuration and validation](https://docs.spring.io/spring-security/reference/7.1/servlet/oauth2/resource-server/jwt.html).

Require a valid signed control through the actual decoder. Vary one condition at a time
with an untrusted key, disallowed algorithm, wrong issuer or audience, expired or premature
time beyond skew, missing required claim and an ID token. Verify rejection before the handler.
Never select a trusted key endpoint from a request's unchecked claims.

## Only for RFC 9068 or certificate-bound tokens

For an issuer explicitly issuing RFC 9068 access tokens, this **partial configuration
snippet** uses `org.springframework.security.oauth2.jwt.JwtValidators` from Security 7.1.0.
Here `decoder` is an existing `NimbusJwtDecoder` configured with the trusted key source;
`issuer` and `audience` are trusted application configuration, not incoming claims.
This profile-only replacement needs additional binding validation for certificate-bound
tokens, as described below:

```java
decoder.setJwtValidator(JwtValidators.createAtJwtValidator()
    .issuer(issuer)
    .audience(audience)
    .build());
```

This dedicated validator checks the access-token type and required profile claims,
including expiry; it is not a universal replacement for every provider's token format.
Security 7 moved type validation into its validator model. This snippet relies on the exact
7.1.0 API/defaults; do not copy a `validateTypes` call from another decoder builder or
release. Verify any type-validation change against the resolved version.
[7.1.0 validator implementation](https://github.com/spring-projects/spring-security/blob/7.1.0/oauth2/oauth2-jose/src/main/java/org/springframework/security/oauth2/jwt/JwtValidators.java),
[7.0 migration](https://docs.spring.io/spring-security/reference/7.0/migration/servlet/oauth2.html).

The standalone RFC 9068 validator does not retain the generic defaults' X.509 thumbprint
check in 7.1.0. If the issuer uses certificate-bound tokens, compose the required binding
validation too. `createDefaultWithValidators` can retain that check with an explicit
`JwtTypeValidator` for `at+jwt`/`application/at+jwt` alongside the profile validator; an
unchanged generic `JWT` type check would reject that profile. If the surface requires binding
for every token, also require a well-formed `x5t#S256` value inside `cnf`; the default check
permits tokens without it. Verify missing, mismatched and matching request certificates
through the effective chain and trusted certificate delivery path. An accepted TLS
certificate alone does not establish that it matches the token's binding.
[7.1.0 certificate validator](https://github.com/spring-projects/spring-security/blob/7.1.0/oauth2/oauth2-jose/src/main/java/org/springframework/security/oauth2/jwt/X509CertificateThumbprintValidator.java),
[RFC 8705 resource-server binding](https://www.rfc-editor.org/rfc/rfc8705.html#section-3).

## Multiple issuers and caller types

Use validated issuer plus stable subject unless the provider supplies a stronger key.
Distinguish user delegation from a client acting on its own behalf. Test equal subjects
from two accepted issuers, a service identity colliding with a username and a mismatched
tenant. Include issuer and caller type in ownership and authorization cache keys when
they affect meaning.

## Authorities are a schema contract

Spring's standard JWT converter maps scopes from `scope` or `scp` to `SCOPE_...`. An issuer
role claim is not automatically a Spring role. `hasRole("ADMIN")` ordinarily looks for
`ROLE_ADMIN`; `hasAuthority("SCOPE_orders.read")` checks that exact authority. Document the
chosen prefixes, case and whether scopes and roles are additive.

Keep the default converter when its schema matches. Otherwise add a converter wired into
the resource server's `jwtAuthenticationConverter`, with explicit allowed claim paths and
types. Retain scope conversion if adding roles should preserve scope permissions. Do not
flatten arbitrary nested strings or translate any claim named `admin` into authority. For
mixed issuers, map each trusted issuer's vocabulary deliberately; identical role names need
not have identical meaning.

Test the actual converter with missing/empty claims, malformed types, unknown roles,
multiple scopes and a role/scope prefix mismatch. Choose whether malformed required claims
reject the token or optional unknown claims grant no permission; they must not grant
privilege or cause an uncontrolled 500. Tests that manually inject an authority only test
what happens after mapping. Passing an explicit converter to `jwt().authorities(...)` can
exercise that converter, but still bypasses decoding and does not prove production wiring.
[Authority extraction](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html#oauth2resourceserver-jwt-authorization-extraction).
