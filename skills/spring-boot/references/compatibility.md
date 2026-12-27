# Lock the target before generation

## Resolve the actual module

1. Inspect the wrapper, parent or platform, dependency locks, catalog, plugins, compiler
   release, toolchain, CI and deployed JRE. Check profiles and overrides in the affected
   module. A Java installation or build-logic project alone cannot establish the target.
2. Inspect the effective graph for the affected compile, runtime and test classpaths.
   For Maven use the project wrapper with `-pl <module> help:effective-pom` and
   `-pl <module> dependency:tree`. For Gradle use `:<module>:javaToolchains` and
   `:<module>:dependencyInsight --dependency <artifact> --configuration runtimeClasspath`.
   Switch configuration for test-only failures. Prefer existing reports when available.
3. Record the effective Java release, Boot patch, Framework version, server model and only
   the relevant managed libraries. Identify the overriding dependency when versions differ.
   Verify uncertain properties against that release's metadata and actual binding.
4. If Boot is outside 4.x, explain the boundary and use version-matched evidence for the
   requested diagnosis. NEVER apply this package's Boot 4 recipes to that build. If the
   graph is unavailable, mark versions as inferred and hold incompatible choices open.

## Choose one baseline

- Existing target wins, including a supported Java release below 25. Preserve its build,
  architecture and managed versions. Require explicit scope for upgrades or preview APIs.
- New service without project or user constraints defaults to Java 25, Boot 4.2.1,
  managed dependencies and no preview. Pin the selected release. Check current support
  and maintenance requirements before deployment. Honor a stricter approved platform.
- Example POMs apply only to their own copies. A snippet's source level cannot establish
  runtime compatibility. Never transplant a fixture dependency override.

## Reject legacy additions in the diff

Apply to new code and changed mechanisms. Preserve unrelated existing usage. A deprecation
alone does not establish a production incident or authorize a wholesale migration.

| Reject                                                                                   | Use or verify                                                                                                        |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| New `RestTemplate` calls on Framework 7                                                  | Managed `RestClient.Builder` for imperative calls, `WebClient.Builder` for reactive or streaming work                |
| `WebSecurityConfigurerAdapter`, `antMatchers`, `authorizeRequests`, `HttpSecurity.and()` | `SecurityFilterChain`, lambda DSL, `authorizeHttpRequests` and matching `requestMatchers`                            |
| Boot `@MockBean` or `@SpyBean`, Boot 3 slice packages                                    | Framework `@MockitoBean` or `@MockitoSpyBean` where supported, resolved Boot 4 test module and import                |
| `javax.persistence`, `javax.validation`, `javax.servlet`                                 | Corresponding `jakarta` packages. Keep Java SE packages such as `javax.sql`                                          |
| Boot 3 MVC dependency recipes                                                            | For new MVC code use `spring-boot-starter-webmvc` and capability-specific test starters                              |
| Copied Jackson 2 databind modules on Jackson 3                                           | Verify the active mapper and `tools.jackson` APIs. Jackson annotations can retain `com.fasterxml.jackson.annotation` |
| Arbitrary Framework, Hibernate or Jackson pins                                           | Establish the BOM owner and the exact incompatibility before overriding. Verify the resulting graph                  |

If using springdoc, resolve Boot, springdoc, Swagger Core, Jackson and the emitted OpenAPI
dialect independently. When crossing from springdoc 3.1.1 to 3.2.1 check the change to Swagger Core 3 and
Jackson 3 mappers. Verify artifact names and customizers before carrying over a workaround.

Verify against the [Boot migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide),
[HTTP clients](https://docs.spring.io/spring-framework/reference/integration/rest-clients.html),
[Security 7 changes](https://docs.spring.io/spring-security/reference/7.0/whats-new.html)
and [springdoc matrix](https://springdoc.org/faq.html). Select the resolved release for implementation.
