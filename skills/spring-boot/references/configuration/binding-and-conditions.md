# Diagnose registration and property binding

## If a bean is missing, duplicated or replaced

- Compare scan roots, explicit imports, test slice exclusions, auto-configuration exclusions
  and the condition evaluation report. Capture only relevant redacted entries.
- Inspect the declared return type of a factory and when the definition became visible.
  `@ConditionalOnMissingBean` sees definitions processed so far. For library defaults use
  ordered auto-configuration and the release's imports file. Isolate optional class references
  behind a guarded configuration so signature resolution cannot fail before the condition.
- With `proxyBeanMethods = false`, direct calls between factory methods construct ordinary
  objects. Inject dependencies as parameters or preserve required interception. Verify
  identity and cleanup. This flag does not disable transaction advice on produced beans.
- For a prototype inside a singleton, capture two actual invocations. Use provider lookup
  only if a fresh instance per operation is required. Assign cleanup of prototype resources.
- When a default factory backs off, check separate `@EnableConfigurationProperties` and
  scan registration. If credentials belong solely to the default client, guard registration
  with that client. Keep application-wide policy validation active through replacement.

## If a flag activates the wrong component

With `@ConditionalOnProperty`, a present value other than `false` can match by default,
including `treu`. Use `havingValue = "true"` for opt-in and choose `matchIfMissing` explicitly.
Require typed validation independent of the gated factory if malformed input must fail startup.
Never infer a nonempty collection from an indexed key with this condition.
Exercise absent, true, false, malformed and replacement cases. Assert startup result and
selected instance separately. Check the [condition contract](https://docs.spring.io/spring-boot/api/java/org/springframework/boot/autoconfigure/condition/ConditionalOnProperty.html).

## If a setting appears ignored

1. Trace the canonical key, binding target, units, default, profile, import and winning
   origin through the deployed command, environment, external files and packaged defaults.
   Record sources without values for secrets. `spring.config.location` replaces defaults.
   `spring.config.additional-location` augments them.
2. Verify the bound object at the consumer. A higher-priority list replaces the entire
   list. A map may merge fields by key, while nested lists still replace. Test a partial
   profile override for missing elements, omitted URLs and unchanged sibling keys.
3. For cohesive settings use validated `@ConfigurationProperties` with explicit units,
   nested validation and limits. Check missing, zero, overflow and invalid combinations.
   Test registration without the expected validation provider when diagnosing silent acceptance.
4. Exercise actual config data and deployment overrides. A runner supplied with the final
   winning value cannot test precedence. Document changed keys, migration and restart needs.

For packaged-only faults inspect the artifact contents, runtime classpath, main class and
toolchain. For native-only faults verify reachability hints, generated proxies and resources
in an actual native launch. See [Boot external configuration](https://docs.spring.io/spring-boot/reference/features/external-config.html).
