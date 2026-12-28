# Keep the mechanism under test

1. Compare the slice's primary configuration, imports, filters, advice, validators,
   converters and collaborators with the application. Check the first missing bean.
2. Retain every component whose behavior the assertion claims. Mock only across the
   next boundary. Verify denied or malformed requests never reach protected effects.
3. For JPA slices inspect datasource replacement, real entity/repository selection and
   the enclosing test transaction. Import a real service only when its wiring is the claim.

In Boot 4.1.1, MVC tests use `spring-boot-starter-webmvc-test` and
`org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest`. The old Boot 3 package
path is not a universal import. Match the target's modules and dependency management.
This security-aware slice also needs Boot's `spring-boot-starter-security-test`:
`spring-security-test` alone supplies request helpers but does not supply Boot's
security slice auto-configuration. Missing `HttpSecurity` during context setup can
be a test-classpath defect; removing the real chain would hide it.
Check the resolved Framework API before changing an override. Use `@MockitoBean`
on Framework 6.2+ where supported. When inspecting older tests, verify legacy
`@MockBean` availability separately. Never import that legacy recipe into Boot 4.
`@MockitoBean` can replace **or create** by default.
For a slice where the service is intentionally excluded, creation is appropriate. For
a full wiring test, `enforceOverride = true` can protect the claim that a real bean
existed. Confirm target support before using it. Names/qualifiers matter when multiple
beans implement one interface. A spy wraps a real object and can call real code while
stubbing: avoid accidentally performing I/O during arrangement.

A nested ordinary `@Configuration` can replace the test's discovered primary
configuration; nested `@TestConfiguration` adds to it. Use top-level
`@TestConfiguration` plus explicit import for reusable test additions without making
them application scan candidates. Avoid broad bean-definition overriding just to
silence an unintended duplicate.

## Prove sensitivity

If the original test passes despite a defect, introduce a targeted failing assertion.
Check the real fix and the contrasting failure path. A simulated principal proves only
downstream authorization. Verify password or token validation through its actual provider.
Verify the injected replacement is the instance used by the real consumer.
