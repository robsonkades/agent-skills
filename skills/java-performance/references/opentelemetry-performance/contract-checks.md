# Focused Java contract checks

Read when a context or SDK failure-path question needs executable evidence and the target
does not already have an adequate fixture. [OtelContractChecks.java](../../assets/contract-checks/OtelContractChecks.java)
is a complete, standalone test program using explicit SDK providers and in-memory test
exporters. It supplements the partial examples; it does not measure performance or prove
that a deployed agent, Collector or backend behaves correctly.

## Prerequisites and isolation

The reference replay uses OpenTelemetry Java **1.62.0** and Java 17-compatible source.
Use a compatible JDK with `javac --release 17`. The package contains source only; provide
these five jars through the target's approved dependency mechanism or an existing cache:

- `io.opentelemetry:opentelemetry-api:1.62.0`
- `io.opentelemetry:opentelemetry-context:1.62.0`
- `io.opentelemetry:opentelemetry-common:1.62.0`
- `io.opentelemetry:opentelemetry-sdk-common:1.62.0`
- `io.opentelemetry:opentelemetry-sdk-trace:1.62.0`

Use an explicit classpath containing these jars, without an agent, autoconfiguration,
third-party context-storage providers or network exporters. Inspect inherited JVM launch
options so they do not silently attach an agent to the fixture. The commands below select
default context storage deliberately; they do not test agent or custom-storage propagation.
Run in an isolated child process with writable output and temporary directories, never in
the application process. The fixture owns and shuts down its providers and scheduler.

For another SDK version, inspect its API and processor behavior before adapting the fixture
and record the resolved versions. Do not upgrade an application's dependencies to reproduce
this baseline. Missing jars are a reported prerequisite, not evidence that the contract fails.

## Compile and select a check

Create `OUTPUT_DIR` and `TEMP_DIR`. Replace the quoted placeholders with actual paths;
`OTEL_CLASSPATH` is the five jar paths joined by `;` on Windows or `:` on Unix-like systems.
Use that same separator in place of `SEP` between the classes directory and jars.

```text
javac --release 17 -encoding UTF-8 -proc:none -cp "<OTEL_CLASSPATH>" -d "<OUTPUT_DIR>" "<SKILL_DIR>/assets/contract-checks/OtelContractChecks.java"
java -Dio.opentelemetry.context.contextStorageProvider=default -Djava.io.tmpdir="<TEMP_DIR>" -cp "<OUTPUT_DIR><SEP><OTEL_CLASSPATH>" OtelContractChecks context
```

Replace `context` with the relevant group below. Multiple group names are accepted; no
arguments runs all four. An unknown group fails rather than silently running zero checks.
Checks throw `AssertionError` directly, so `-ea` is not required. Success prints a `PASS`
assertion count; inspect output and exit status. Record compiler/runtime versions and the
selected groups with the result.

| Group      | Observable contract                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `context`  | Parent and trace IDs distinguish registration A, completion/submission B and worker C. A registration-bound callback preserves A and restores C on success/failure; submission-only capture deliberately yields B. Reusable and fixed-context executors differ; an already-completed/inline source is checked separately. Scopes restore, spans end, cancellation before invocation produces no child, and recurring scheduled work does not receive one-shot propagation. |
| `sampling` | A creation-time attribute selects a sampled span. Adding it after creation does not promote a RECORD_ONLY span; the default exporting processor skips it. DROP is non-recording and the default parent-based sampler honors an unsampled remote parent.                                                                                                                                                                                                                    |
| `export`   | A failed or unresolved export result can coexist with successful BatchSpanProcessor forceFlush. The processor wait timeout does not complete/cancel the exporter result, and another flush does not retry the cleared batch. No backend acknowledgment is simulated.                                                                                                                                                                                                       |
| `queue`    | A held in-flight export and a four-entry queue force span loss during 100 further submissions. Releasing the exporter allows bounded draining. The test checks observed loss and distinct exported span IDs, not a general byte-memory limit or sustainable rate.                                                                                                                                                                                                          |

The queue group intentionally emits a queue-full warning and reports how many of 101 spans
were attempted. That loss is part of the fixture, not a production incident. A timeout,
assertion failure or missing `PASS` requires investigation; do not relabel it as a pass.

## Interpret the result

These checks exercise SDK contracts with controlled collaborators. They do not establish
automatic instrumentation coverage, virtual-thread integration, Collector tail-policy
equivalence, Kubernetes association, OTLP retry/delivery or overhead percentages. Verify
those separately in the actual target when needed. In particular, neither the fixture's
successful flush nor successful shutdown proves backend persistence.

The submission-only callback is a deliberate negative control: it names B as parent even
though the registered action belongs to A. To check sensitivity, work on an isolated copy
and remove the registration wrapper from the `registration-A` callback; the `context` group
must fail its parentage assertion. Do not change the expected parent to make it pass.

Read [instrumentation patterns](instrumentation-patterns.md) for the matching API decisions
and [sampling/configuration](sampling-and-config.md) for source-pinned processor contracts.
Keep an SDK upgrade, a target integration result and a measured performance comparison
separate in the report.
