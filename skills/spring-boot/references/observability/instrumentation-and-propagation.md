# Verify signal ownership and context

## Check automatic instrumentation first

Inspect the active registry, convention, handlers and predicates on the actual component.
Avoid duplicating HTTP observations with an annotated wrapper. Add a business observation
only for an independently meaningful duration or outcome. Check annotation support, aspect
registration and proxy crossing before relying on an annotation.

Use managed `RestClient.Builder` or `WebClient.Builder`. For an existing legacy client
diagnose propagation through `RestTemplateBuilder` without introducing new legacy calls.
Verify actual outgoing trace headers and server/client span parent IDs. Sampling, propagation
and export require separate evidence.

## Only across an executor or reactive boundary

For `@Async`, verify `@EnableAsync`, the proxy crossing, qualifier/default executor
selection and its ownership. Self-invocation is not a proxy crossing. For Boot 4.1.1's
auto-configured executor, check the runtime classpath for Micrometer Context Propagation.
[Boot's decorator configuration](https://github.com/spring-projects/spring-boot/blob/v4.1.1/core/spring-boot-autoconfigure/src/main/java/org/springframework/boot/autoconfigure/task/TaskExecutorConfigurations.java)
requires `ContextSnapshot` for the property below to take effect. If it is missing,
resolve the dependency gap against the project's managed stack before relying on the flag.
Verify the application used the configured Boot builder. A decorator bean alone cannot
configure an executor built manually.

```properties
spring.task.execution.propagate-context=true
```

Keep the existing executor and verify the actual qualified call. If the task is synchronous
and has no context boundary, neither this property nor a new executor is needed.

Preserve its sizing, rejection policy and Spring-managed lifecycle. If it already has a
decorator, compose the required behaviors rather than silently replacing it; verify capture
and restoration order. Do not add a parallel executor solely for observability.

For reactive applications, examine Reactor Context and the target's
`spring.reactor.context-propagation` support rather than transplanting a thread-pool fix.
Do not block a reactive chain to make thread-local assertions pass.

For a custom executor attach a `ContextPropagatingTaskDecorator` when appropriate.
Check registered accessors and capture at submission. Submit a task with context, one without
and one throwing, on the same worker. First establish the probe can see a deliberately
retained marker and remove it in a finally block. If decoration masks residue, inspect after
the wrapper exits. Verify restoration of previous context. Check MDC and security separately.

## Timing, labels and diagnostics

Prefer an existing observation when it measures the required boundary. For a distinct
operation, `Observation.observe` scopes the synchronous body and records thrown errors;
manual lifecycle code must signal errors, close the scope and stop on every path. Merely
returning a `CompletableFuture` from that body measures submission, not completion. Either
place the observation inside the task that completes the operation,
or implement explicit completion/error handling with a tested lifetime. Never leave a
thread-local scope open until a callback on another thread closes it.
[Micrometer's lifecycle contract](https://docs.micrometer.io/micrometer/reference/observation/components.html)
defines these operations.

Low-cardinality values feed metrics as well as traces; do not pass caller-controlled
user IDs, authorization headers, raw paths or exception messages there. Start with
existing HTTP route conventions and bounded operation/outcome values. For outbound
requests use a URI template with variables instead of pre-expanding a different URI
string for every user. Exercise several identities and assert stable meter IDs, counts
and no sensitive labels. High-cardinality trace values are not automatically safe.

For handled HTTP exceptions, inspect status/outcome and the observation's recorded
error separately. MVC exception handlers may consume the exception before the filter
can observe it; explicit framework-supported error recording is a separate choice when
the telemetry contract needs it. In Servlet MVC, obtain the request's context with
`ServerHttpObservationFilter.findObservationContext(request)` and set its error when
the chosen failure contract calls for it; keep that mapping in the HTTP adapter. Do not
turn every expected validation/not-found result into an unexpected infrastructure failure.
Do not deliberately rethrow a handled error and break
the API contract merely to populate a tag. See
[Framework HTTP observations](https://docs.spring.io/spring-framework/reference/integration/observability.html).

Choose one boundary to log an unexpected failure with a stable operation/error code,
correlation and permitted diagnostic context; preserve the cause internally without
repeatedly logging and rethrowing it in every layer. A sanitized HTTP response does not
sanitize the exception message, stack trace, URL or attributes sent to telemetry. Inspect
the configured tracing/logging handlers and redact or omit sensitive data before export.
A meter filter cannot remove a trace attribute. Test with fake secrets in query values,
headers and downstream error bodies, inspecting emitted logs and spans as well as metrics.

With Micrometer Tracing, Boot's default log correlation uses MDC `traceId`/`spanId`; do
not invent a second trace identity to repair a missing pattern field. Confirm the actual
log format and context at the failing boundary. Baggage propagation over the wire and
copying baggage into MDC are separate settings. Allow only approved, bounded fields;
untrusted incoming baggage or correlation headers are not authorization or tenant identity.
The [OpenTelemetry baggage security guidance](https://opentelemetry.io/docs/concepts/signals/baggage/#baggage-security-considerations)
explains unintended downstream disclosure and the absence of built-in integrity checks.
Verify log correlation across the actual executor/client path and cleanup after failure,
rather than copying all MDC data or assuming a propagated span proves emitted logs match.
See the versioned [Boot 4.1.1 tracing contract](https://github.com/spring-projects/spring-boot/blob/v4.1.1/documentation/spring-boot-docs/src/docs/antora/modules/reference/pages/actuator/tracing.adoc).

For structured logging parse an emitted normal and failure record through the actual formatter.
Check correlation fields, stable types and missing context. Use a synthetic secret sentinel
and inspect emitted payloads, headers, exception details and stack traces for disclosure.
