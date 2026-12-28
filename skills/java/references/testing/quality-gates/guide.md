# Verify that the selected tests ran

Trace the test from source set through the module, engine, plugin bindings, active
profiles, filters and required fixtures. Use the project's wrapper and supported
selector. Substitute real names and options before reporting a command.

| Observed harness                     | Example from the build root                                      | Inspect                                                          |
| ------------------------------------ | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| Maven Surefire                       | `./mvnw -pl billing -Dtest=RenewalTest test`                     | Module's current Surefire XML, selected class and parameter rows |
| Maven Failsafe with both goals bound | `./mvnw -pl billing -Dit.test=RenewalIT verify`                  | Current Failsafe reports, teardown and verification result       |
| Gradle Test task                     | `./gradlew :billing:test --tests 'billing.RenewalTest'`          | Actual task outcome and its per-class XML                        |
| Configured Gradle integration suite  | `./gradlew :billing:integrationTest --tests 'billing.RenewalIT'` | Source set, engine and actual task selected by CI                |

Use `mvnw.cmd` or `gradlew.bat` on Windows as applicable. Preserve required profiles
and prerequisites. Maven `test` does not reach Failsafe. Stopping at `integration-test`
can omit cleanup and failure enforcement. Gradle `shouldRunAfter` orders scheduled
tasks without selecting them. Inspect the actual task graph before claiming CI coverage.

## Decide what the run establishes

1. Check process exit, task result and report provenance together. Find the intended
   class, method and parameter invocations. Count distinct cases and retain retry
   attempts separately. Report skipped and aborted cases as the runner exposes them.
   If merged, give the combined count. Never invent a finer breakdown.
2. **FORBIDDEN** to claim a fresh pass from zero matches, a disabled or aborted
   case, stale XML, compilation, `NO-SOURCE`, `SKIPPED`, `UP-TO-DATE` or `FROM-CACHE`.
   For missing cases, fix selection or report the blocker. For reused results, use
   the supported targeted rerun option when fresh evidence is needed.
3. Inspect ignored failures, retries and missing services. Keep the first failure.
   Reproduce the triggering order, seed or concurrency after repair. Quarantine,
   retries or higher timeouts cannot establish a fix.
4. For a coverage request, map missed code to plausible faults. JaCoCo branch
   coverage excludes exception-handling edges. Challenge an untested fallback even
   at 100% branches. Preserve thresholds. Reject padding with generated behavior.
5. Distinguish a local pass from CI execution and enforcement. Exclude pipeline
   changes. Return command, working directory, discovered identities, evidence
   and gaps as required by `references/testing.md`.

Check version-specific behavior against [Failsafe](https://maven.apache.org/surefire/maven-failsafe-plugin/),
[Gradle test filtering](https://docs.gradle.org/current/userguide/java_testing.html)
and [JaCoCo counters](https://www.jacoco.org/jacoco/trunk/doc/counters.html).
