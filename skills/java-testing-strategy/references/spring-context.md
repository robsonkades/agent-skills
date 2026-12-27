# Keep Spring test contexts small and reusable

## Gate every context

| Behavior under test                           | Start with                                                                    | Escalate only when                                                   |
| --------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Domain rule, deterministic service, mapper    | Direct construction, no Spring                                                | A separate test needs container behavior                             |
| MVC or reactive endpoint                      | `@WebMvcTest` or `@WebFluxTest` with relevant advice, converters and security | The defect needs actual server transport or wider configuration      |
| JPA or JDBC mapping                           | Appropriate data slice and target engine                                      | Application transactions or configuration are missing from the slice |
| Configuration binding or conditional bean     | Small focused context with the production configuration                       | Required auto-configuration is absent                                |
| Application startup or interacting subsystems | `@SpringBootTest` with the narrowest suitable web environment                 | Use `RANDOM_PORT` only for a real HTTP server                        |

**FORBIDDEN** to load Spring for pure business logic, prove wiring by bean presence
alone, or turn off filters, advice, validation or migrations that own the failure.
Exercise a distinguishing property value, rejection, mapping or effect. Before any
context starts, isolate all writable services, clients, scheduled jobs and migrations.

## Audit context reuse

1. Compare representative classes in the same JVM. Inspect effective context
   configurations, imports, profiles, test properties, dynamic property methods,
   bean overrides, fork settings, eviction and dirty-context annotations. For slow
   suites enable `org.springframework.test.context.cache` at DEBUG in the test run.
   Record loads, hits, misses and elapsed time for the selected classes.
2. Group equivalent configurations. Share the smallest fixture or composed
   annotation. Keep bean names, qualifiers and override sets consistent. A change
   in method-level stub answers alone needs no new context. Never merge genuinely
   different profiles or create one oversized shared context for every slice.
3. With Framework 6.2+ use supported `@MockitoBean` overrides for justified
   boundaries. On older stacks inspect existing `@MockBean` support. When the
   real bean must exist, check replacement semantics (e.g. `enforceOverride = true`
   where supported). Creating a missing mock can hide a wiring defect.
4. **BAN** routine `@DirtiesContext` cleanup. Use it ONLY IF the test irreversibly
   corrupts context state. Name that state and limit the invalidation. Reset test
   data, server journals and external resources independently.
5. Keep container and server endpoints valid until all cached consumers close.
   Avoid class-scoped shutdown beneath a reusable context. Isolate mutable data
   per case even when the context survives. Do not race stub resets in parallel.
6. Rerun the same classes together, then the affected suite. Compare executed
   cases, cache statistics and startup time. Report unmeasured speed claims as
   hypotheses.

See [cache keys](https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/ctx-management/caching.html)
and [bean override qualifiers](https://docs.spring.io/spring-framework/reference/testing/annotations/integration-spring/annotation-mockitobean.html).
