# Select a test that can fail for the right reason

Trace the assertion to the real bean, filter, transaction, transport and resource lifetime.
Use the project's wrapper, test engine, modules, CI profiles, tags and reports. Reproduce
the original failure first. Preserve the first failure of an order-dependent suite.

## Mandatory routes

- For slices, missing collaborators or bean substitution read
  [slices and overrides](slices-and-overrides.md).
- Before any schema-changing launch, and for containers, reused contexts or suite-only
  failures, read [context and services](context-and-services.md).
- For database state, live HTTP cleanup or listener timing read
  [transaction observability](transaction-observability.md).
- For whole-service acceptance read [service delivery](../service-delivery.md).
  For an exercised security decision include [security](../security-for-apis/guide.md).

## Select the smallest sufficient boundary

| Claim                                            | Retain in the check                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------- |
| Pure policy or conversion                        | Direct call with a counterexample                                         |
| Conditions or replacement                        | Context runner with real configuration, absent and conflicting inputs     |
| MVC binding, errors or access                    | Real converter, validator, advice and relevant filter chain               |
| Persistence behavior                             | Actual mapping, driver and production engine when vendor behavior matters |
| Integrated request and committed state           | Application context and real service, independent database read           |
| Connector, redirects, streaming or server limits | Live server and real transport at the enforcing layer                     |
| Production startup customization                 | Selected main class, properties and actual launch path                    |

A default `@SpringBootTest` can skip `main`. If its customization matters, use the
supported `useMainMethod = ALWAYS` and assert its effect without test overrides supplying
it. Launch the packaged artifact separately when packaging is the claim.

Verify discovery in the correct Surefire, Failsafe or Gradle report. Cross-check expected
classes, executed cases, failures, errors and skips. A green build with zero matching tests
provides no evidence. NEVER weaken assertions, disable real filters, broaden the context
or rerun until green to hide a failure. Identify which substitution could mask the defect.
