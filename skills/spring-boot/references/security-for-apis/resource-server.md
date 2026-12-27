# Wire and challenge a Servlet resource server

Resolve the managed resource-server starter, effective decoder or introspector, converter,
timeouts and winning filter chain. Read [token validation](token-validation.md) before
changing trust. Keep a suitable managed decoder. A replacement must preserve every required
validator and algorithm restriction. Use synthetic values only in isolated checks.

## Only for explicit header-only bearer clients

The following partial configuration targets Boot 4.1.0 and Security 7.1.0. Verify property
binding and API signatures before reuse. It assumes a single trusted issuer, generic JWT
profile, fixed RS256 policy and separate read and write scopes. NEVER transplant this CSRF
disable to cookie, Basic, browser login or mixed credential surfaces. Verify gateway behavior.
For the actual dispatch and fallback policy read [chain checks](chains-and-browser.md).

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://issuer.example.test
          jwk-set-uri: https://issuer.example.test/keys
          audiences: [orders-api]
          jws-algorithms: [RS256]
```

Keep the managed decoder when it meets the contract, including audience validation.
[Boot 4.1.0's decoder configuration](https://github.com/spring-projects/spring-boot/blob/v4.1.0/module/spring-boot-security-oauth2-resource-server/src/main/java/org/springframework/boot/security/oauth2/server/resource/autoconfigure/JwtDecoderConfiguration.java#L107-L155)
applies `jws-algorithms` to the explicit JWK Set URI builder. The issuer-only discovery
branch skips that property and [Security 7.1.0](https://github.com/spring-projects/spring-security/blob/7.1.0/oauth2/oauth2-jose/src/main/java/org/springframework/security/oauth2/jwt/NimbusJwtDecoder.java)
can derive accepted algorithms from the discovered keys. Keep discovery when that policy
is intended. For a fixed allowlist, verify the effective restriction on the resolved
version, including builder customizers and any replacement `JwtDecoder`. A direct URI
bypasses metadata discovery, so its owner must track endpoint changes. The decoder still
retrieves keys from that endpoint. [Spring's resource-server configuration](https://docs.spring.io/spring-security/reference/7.1/servlet/oauth2/resource-server/jwt.html).

```java
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration(proxyBeanMethods = false)
class ApiSecurity {
    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
            .authorizeHttpRequests(rules -> rules
                .requestMatchers(HttpMethod.GET, "/api/orders/{id}")
                    .hasAuthority("SCOPE_orders.read")
                .requestMatchers(HttpMethod.POST, "/api/orders/{id}")
                    .hasAuthority("SCOPE_orders.write")
                .anyRequest().denyAll())
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable())
            .oauth2ResourceServer(server -> server.jwt(Customizer.withDefaults()))
            .build();
    }
}
```

The chain covers all requests. Verify any required public route, management surface and
error dispatch before adopting that fallback. Keep issuer and audience externalized.
Reject missing required configuration instead of supplying a production fallback.

## Prove trust through the real chain

Send signed tokens in the real header. Include an allowed operation, a scope denial and a
missing header. Assert challenge, status and absence of effects. For the algorithm restriction
above use an isolated public test JWK without `alg`. With identical valid claims and key,
require RS256 to succeed and RS512 to fail. A key already restricted to RS256 can mask a
missing decoder restriction. Repeat separately for issuer and audience.

## Remote-validation cases

Use these only when changing key retrieval, introspection, caching or their failure policy.
Reuse the project's maintained local HTTP stub/test-server facility and the real decoder
or introspector with its configured client. A mocked `JwtDecoder` or `OpaqueTokenIntrospector`
cannot establish these properties. Bind to loopback on an ephemeral port, use invented
credentials, bound delayed responses and close the server/client resources after the test.

| Changed boundary                  | Scenario and meaningful observation                                                                                                                                                                                                                                                                                  |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JWKS retrieval and rotation       | Fetch key A, reuse it, publish A+B, then request B to exercise refresh. Remove A upstream and distinguish cached acceptance from rejection after refresh. Use an unknown key to prove rejection; count fetches according to the resolved cache/refresh contract.                                                     |
| JWKS outage or malformed response | With a warmed cache, compare a retained known key with an unknown key that needs retrieval. Assert the unknown key never reaches the handler. A known cached key may remain valid; do not equate provider outage with revocation.                                                                                    |
| Introspection and revocation      | Use the same token with active then inactive responses. Test missing `active`, malformed JSON/claim types, wrong audience/purpose where the provider requires them, failure and recovery. Verify actual client authentication and configured cache policy.                                                           |
| Remote time bounds                | Delay response bytes beyond the configured read timeout. Assert the documented error, no business effect, bounded elapsed time with reasonable scheduling slack and expected outbound request count. A read-timeout case does not test DNS, TLS, connection stalls, pool acquisition or aggregate key-flood traffic. |

Do not adopt an exact fetch count, cache lifetime or status from another application's
probe. Record the dependency/configuration and the claim exercised. A forced refresh does
not establish TTL expiry, and local HTTP does not prove production TLS or provider uptime.

Keep invalid credentials separate from an unavailable validation service. For an API
whose agreed policy is 401 for invalid tokens and sanitized 503 for backend failure, test
both through the actual filter chain, including the bearer challenge for 401 and no leaked
upstream content for 503. In Security 7.1.0 the default failure handler rethrows
authentication-service exceptions; changing only the entry point is insufficient.
Inspect the effective failure handler and how malformed provider responses are classified.
Test both paths before promising a distinct availability status.
