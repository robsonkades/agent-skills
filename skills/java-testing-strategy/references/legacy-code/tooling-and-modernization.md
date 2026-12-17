# Tooling, and the 2004 to 2026 sweep

Read this when following older legacy-testing material, or when the output you must pin is too
large to assert on. Older examples can assume different runtimes, mock makers or artifact names.
Check those specific compatibility conditions against the resolved project; age alone does not
establish that a working harness is obsolete.

## Legacy tooling traps

**PowerMock.** The 2026-09-27 coordinate snapshot below recorded
`org.powermock:powermock-core:2.0.9`, published 2020-11-01.
`powermock-api-mockito2:2.0.9` declares `org.mockito:mockito-core:3.3.3` in its published POM.
Dependency management may override it, but that does not prove compatibility with Mockito 5.
Do not introduce PowerMock into a newer stack based on old instructions. An existing legacy
stack may depend on it; inspect resolved versions and preserve the working harness while
planning a compatible seam rather than removing it during unrelated work.

**`mockito-inline`.** The inline mock maker became Mockito's **default in 5.0.0**; the Mockito
javadoc states the artifact "may be abolished in future versions". The snapshot recorded
`org.mockito:mockito-inline:5.2.0` (2023-03-09). Do not add that older artifact merely to enable
Mockito 5's default maker; inspect resolved dependencies and any explicit mock-maker selection.
Default selection does not establish that instrumentation is available on the test runtime.

**Wall-clock abstractions.** Prefer `java.time.Clock` (Java 8+) for instants and dates; it does
not replace a monotonic elapsed-time source or business-calendar policy. How to inject one is in
`references/test-design/determinism.md` and
`references/test-doubles/mockito-hazards.md`; retain an existing abstraction that already
meets those semantics.

## Verified coordinates

These example published versions were rechecked against Maven Central metadata on 2026-09-27;
newer versions may exist. Their presence is not a tested compatibility matrix or an instruction
to upgrade; inspect the project's resolved stack.

| Library        | Coordinate                                   | Note                                                                                                                                                        |
| -------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JUnit          | `org.junit.jupiter:junit-jupiter:5.14.4`     | JUnit 6.1.3 requires Java 17+ to run tests, including tests of older-target code; keep the existing compatible harness and review migration separately      |
| Mockito        | `org.mockito:mockito-core:5.23.0`            | Inline is the default mock maker, but instrumentation availability is conditional; documented explicit `-javaagent` setup avoids relying on self-attachment |
| AssertJ        | `org.assertj:assertj-core:3.27.7`            | 4.0.0-M1 is a milestone; adopting it needs a compatibility assessment separate from the seam change                                                         |
| ApprovalTests  | `com.approvaltests:approvaltests:31.0.0`     | Single artifact, `<scope>test</scope>`; supports JUnit 3/4/5 and TestNG                                                                                     |
| ArchUnit       | `com.tngtech.archunit:archunit-junit5:1.5.0` | Here, one narrow rule only — see below. Anything broader is `architecture-governance` (Architecture tests)                                                  |
| Testcontainers | `org.testcontainers:testcontainers:2.0.5`    | Snapshot includes 1.21.4 on the 1.x line; 2.x uses prefixed module coordinates such as `testcontainers-junit-jupiter` — see the trap                        |

**The Testcontainers 2.x trap.** `org.testcontainers:junit-jupiter` and
`org.testcontainers:postgresql` stop at 1.21.4; the 2.x artifacts are
`org.testcontainers:testcontainers-junit-jupiter` and `org.testcontainers:testcontainers-postgresql`.
Getting it wrong silently resolves a stale 1.x, or does not resolve at all. An OpenRewrite recipe
exists: `org.openrewrite.java.testing.testcontainers.TestContainers2Migration`.
The official 2.0.0 release also relocates container classes to module-specific packages, for
example `org.testcontainers.mysql.MySQLContainer`; review the selected module's API, not just
its artifact name. That release removes JUnit 4 support, so this is not a transparent harness update.

## Approval testing

The technique for pinning output you can recognise but cannot state. Emily Bache's criterion: use
it when the code "is returning a String and you're not sure exactly what that string should be,
but you'll know it's right when you see it". Review observed output against known requirements;
characterization records existing behavior and does not certify that behavior as correct.

**The decision rule:**

| Output                                               | Pin it with                                                                                              |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Small, and the expected value can be _stated_        | Explicit assertions                                                                                      |
| Large, structured and meaningfully reviewable output | Consider `Approvals.verify(String)` over a deliberate representation; retain focused contract assertions |

**Prefer a deliberate representation.** `Approvals.verify(String)` makes it explicit;
`verify(Object)` delegates to `Objects.toString`, which is adequate only when that representation
is stable, safe to disclose and meaningful for the contract (`java-language/references/refactoring/safety-workflow.md`).

**Varying timestamps and UUIDs** can be addressed by controlled inputs or
`Options.withScrubber(...)`. Scrub only irrelevant
variation; keep business timestamps, amounts and meaningful identity relationships observable.
Check that normalization still exposes a relevant wrong value instead of hiding the regression.

**On CI:** preserve a working headless reporter configuration; `QuietReporter` or `Junit5Reporter`
can provide one. In ApprovalTests 31.0.0, front-loaded reporters run before the reporter selected
by `@UseReporter`: for example, `APPROVAL_TESTS_USE_REPORTER` can select an earlier reporter.
The default `DiffReporter` has GUI and non-GUI fallbacks, so headless failure is not inevitable.
Exercise a deliberate mismatch in the actual CI environment: it must fail the test without
launching a GUI or waiting for interaction. Check the effective reporter chain, not only the annotation.

**Review cost:** an approved output alone may not explain the intended contract. A diff shows
what changed; approving it without understanding the change can accept a regression. Split a
large master by concern, retain focused contract assertions, scrub only irrelevant variation,
and leave approval pending when the diff cannot be reviewed meaningfully.

## Whether the pinned suite survives

Not this guide's call. `java-language/references/refactoring/safety-workflow.md` owns characterisation
policy: the pinned suite documents the present, not the intent. Replace opaque assertions with
intent-revealing tests when intent is known, retaining valuable regression rows. Do not delete
the only protection merely because it began as characterization; route the retention decision
to that skill rather than imposing a second blanket policy here.

## The one ArchUnit rule that earns its place here

A rule can enforce an actual test-only boundary or a reviewed mutable-global allowlist.
Distinguish unintended production callers of `setClockForTest` from legitimate calls through a
supported `protected` factory: names/visibility alone do not establish mutable global state.
When automated enforcement is needed, pass the agreed allowed callers, ownership rule and
current hook to `architecture-governance` (Architecture tests). If unavailable, inspect the actual callers and record
the boundary and missing automated check; the first meaningful seam test can still proceed.
Do not invent a DSL rule or treat a manual inspection as recurring enforcement.
`UNVERIFIED:` a specific `ArchRule` DSL expression for this was not verified against 1.5.0.

## The sweep: Feathers's mechanics in Java 21/25

Evaluate each mechanism against the project's contracts and toolchain. The table gives
conditional Java choices, not a measured assessment of how much older advice remains valid.

| Feathers (2004)                                                                    | Status                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JUnit 3/4 idioms — `extends TestCase`, `setUp()`, `@RunWith`                       | Jupiter offers lifecycle annotations/extensions; preserve a working older harness when migration is outside the task or incompatible with its runtime                                                                       |
| Hand-rolled time abstractions                                                      | Prefer `java.time.Clock` for wall-clock instants/dates; monotonic elapsed time or domain calendars may need another abstraction                                                                                             |
| Setter injection / Supersede Instance Variable as the realistic substitution route | Prefer constructor selection where the lifecycle permits it; an existing replacement seam may suffice when initialization, concurrent use and resource ownership are controlled                                             |
| Replace Function with Function Pointer (C only)                                    | **Java equivalent is idiomatic:** a `Supplier`/`Function` field or parameter. A single-method behaviour seam needs no interface                                                                                             |
| Value objects as hand-written classes; parameter objects                           | Records are available without preview since Java 16; generated component methods do not guarantee deep immutability, content equality for arrays or a stable/safe approval representation                                   |
| Subclass and Override, Extract Implementer, Push Down Dependency                   | Still available when their preconditions hold. A sealed type restricts direct subclasses to its permits/module/package contract; use an allowed extension seam or injection rather than assuming any test subclass is legal |
| Extract and Override / test subclasses generally                                   | Final classes/methods block overriding. Supported inline mocking is an instrumentation seam; compare its constraints with an available object seam instead of treating either as mandatory                                  |
| In-memory / fake databases to get persistence code under test                      | Use the real database engine for SQL/transaction semantics; a fake port remains useful for isolated domain policy. Testcontainers needs a compatible runtime and does not replace every fake                                |
| "The tests are too slow to run often"                                              | Measure the affected feedback loop. Parallel execution or container reuse may help only if isolation and resource limits permit; neither is evidence that the existing suite is fast enough                                 |

**Still relevant to choosing the test point:** effect analysis (ch. 11) and
interception/pinch points (ch. 12). Both are in `references/legacy-code/seams-and-interception.md` — they are
what answers "where do I put the test?".

## Sources

- [Java 21 Clock](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/Clock.html) — `systemDefaultZone()` captures the selected zone; it is not a monotonic timer.
- Maven Central metadata, rechecked 2026-09-27, for the coordinate families above.
- [Mockito 5.23.0 API and instrumentation](https://javadoc.io/static/org.mockito/mockito-core/5.23.0/org.mockito/org/mockito/Mockito.html)
- [JUnit 6.1.3 runtime requirements](https://docs.junit.org/6.1.3/overview.html)
- [Testcontainers 2.0.0 release and migration changes](https://github.com/testcontainers/testcontainers-java/releases/tag/2.0.0)
- Published `powermock-api-mockito2:2.0.9` POM for the Mockito 3.3.3 pin.
- [Emily Bache on approval testing](https://coding-is-like-cooking.info/2021/03/why-we-should-be-saying-approval-testing-instead-of-golden-master/)
  and `sammancoaching.org/learning_hours/legacy/approval_testing_intro.html`.
- [ApprovalTests 31.0.0 published sources](https://repo.maven.apache.org/maven2/com/approvaltests/approvaltests/31.0.0/approvaltests-31.0.0-sources.jar) —
  `Approvals`, `Options`, `ReporterFactory`, `DefaultFrontLoadedReporter`,
  `EnvironmentVariableReporter`, `UseReporter`, `QuietReporter` and `DiffReporter` checked;
  no framework runtime integration is demonstrated by the renewal-service verifier.
