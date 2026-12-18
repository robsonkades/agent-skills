# Routing

Choose the row for the current decision. Follow relative links to guides in this package.
Other names refer to optional catalog skills. Parentheses identify a topic within that skill,
such as test-driven development (TDD) in `java-testing-strategy`. If a needed specialist is
unavailable, report the limitation and continue work supported by project evidence. Do not
fabricate instructions or install anything without authorization.

This workflow is language-neutral. Use Java-specific routes only for applicable Java work;
for other stacks, use their project conventions and relevant available specialists. Shared
testing or design principles do not make Java libraries or runtime assumptions portable.
Carry forward the established outcome, constraints and evidence during a handoff; reopen
questions only when the specialist exposes a material gap.

## Before writing code

| Situation                                                     | Skill                                                                  |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| The ticket's edge cases are unstated                          | [Requirements and acceptance](../requirements-and-acceptance/guide.md) |
| The request names a solution rather than a need               | [Requirements and acceptance](../requirements-and-acceptance/guide.md) |
| Someone wants a date                                          | [Estimation](../estimation-under-uncertainty/guide.md)                 |
| Comparing architectural options with conflicting goals        | architecture-governance (Trade-off analysis)                           |
| Recording, reviewing or superseding an architectural decision | architecture-governance (Decision records)                             |
| The boundary or package structure is being argued about       | enterprise-application-architecture (Layering and boundaries)          |
| Which layer the business rules belong in                      | enterprise-application-architecture (Domain logic)                     |

## While writing code

| Situation                                                | Skill                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| A method or class has grown past comprehension           | `java-language` (clean code)                                             |
| Naming, signatures, what is public, API evolution        | `java-language` (API design)                                             |
| Deciding whether two similar pieces should be merged     | `java-language` (DRY, KISS and YAGNI)                                    |
| A class seems to do too much; a principle is being cited | `java-language` (SOLID, cohesion and coupling)                           |
| Choosing between inheritance and composition             | `java-language` (composition over inheritance)                           |
| Depending on a concrete type across a boundary           | `java-language` (dependency inversion)                                   |
| Designing a value object or an immutable type            | `java-language` (immutability)                                           |
| Nullability contracts; NPEs recurring                    | `java-language` (null safety and Optional)                               |
| A service reads state, decides, writes it back           | `java-language` (Tell, Don't Ask)                                        |
| Long navigation chains                                   | `java-language` (Law of Demeter)                                         |
| Designing the exception surface; a swallowed failure     | `java-language` (exception design)                                       |
| Where to validate, and where validation became noise     | `java-language` (defensive programming)                                  |
| Invariants that live in the callers' heads               | `java-language` (design by contract)                                     |
| Splitting decision from effect to make logic testable    | enterprise-application-architecture (Humble objects and functional core) |

## Testing

| Situation                                           | Skill                                        |
| --------------------------------------------------- | -------------------------------------------- |
| Deciding where a change should be tested            | java-testing-strategy (Test strategy)        |
| Writing the test; it is flaky, slow, or unreadable  | java-testing-strategy (Test design)          |
| Choosing what to mock, fake or use for real         | java-testing-strategy (Test doubles)         |
| Deciding whether to drive the change with tests     | java-testing-strategy (TDD)                  |
| Threading, races, cancellation under test           | java-concurrency (Concurrency tests)         |
| Layer and dependency rules as tests                 | architecture-governance (Architecture tests) |
| Failure injection, resilience under partial failure | distributed-systems (Distributed tests)      |
| Benchmarking a method                               | java-performance (JMH)                       |
| Load, throughput, saturation                        | java-performance (Load testing)              |

## Changing existing code

| Situation                                      | Skill                                        |
| ---------------------------------------------- | -------------------------------------------- |
| Restructuring without changing behaviour       | `java-language` (refactoring)                |
| Pinning behavior before an untested change     | `java-language` (refactoring)                |
| Constructing the code opens real dependencies  | java-testing-strategy (Legacy code)          |
| Auditing for structural problems               | `java-language` (code smells)                |
| Moving from one architectural shape to another | architecture-governance (Refactoring paths)  |
| Deciding whether a shortcut is acceptable      | architecture-governance (Technical debt)     |
| Pricing a dependency on the framework          | architecture-governance (Framework coupling) |

## Concurrency

| Situation                                                | Skill                                        |
| -------------------------------------------------------- | -------------------------------------------- |
| The construct is not yet decided — start here            | java-concurrency                             |
| Correctness, visibility, happens-before                  | java-concurrency (Java Memory Model)         |
| Fan-out with failure propagation                         | java-concurrency (Structured concurrency)    |
| Request-scoped context without ThreadLocal               | java-concurrency (Scoped values)             |
| Migrating off platform threads or a reactive stack       | java-concurrency (Virtual thread migration)  |
| Sizing pools and thread counts                           | java-concurrency (Thread sizing)             |
| Executor lifecycle and shutdown                          | java-concurrency (Executor lifecycle)        |
| Cancellation and interruption                            | java-concurrency (Cancellation)              |
| Timeouts and deadline propagation                        | distributed-systems (Timeouts and deadlines) |
| Composing asynchronous stages                            | java-concurrency (CompletableFuture)         |
| A live system is stuck or slow and threads are suspected | java-concurrency (Concurrency diagnostics)   |

## Diagnosing

| Situation                                            | Skill                                     |
| ---------------------------------------------------- | ----------------------------------------- |
| A fault whose cause is unknown                       | [Debugging](../debugging/guide.md)        |
| Latency or CPU regression, cause not yet established | java-performance                          |
| GC confirmed as the cause                            | jvm-memory-gc (Collector and heap sizing) |
| Memory growth; a heap dump to read                   | jvm-memory-gc (Heap dumps)                |
| Choosing what to measure and how                     | java-performance (Experimental method)    |

## Operating

| Situation                                  | Skill                                                                               |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| A new failure mode needs to be visible     | java-performance (Metrics)                                                          |
| Log structure and correlation              | java-performance (Structured logs)                                                  |
| Spans, context propagation                 | java-performance (Distributed tracing)                                              |
| Defining or alerting on an objective       | java-performance (SLOs and alerting)                                                |
| Probes, draining, rolling deploys          | jvm-platform (Kubernetes lifecycle)                                                 |
| Retry, backoff, circuit breaking, shedding | distributed-systems (Retries and backoff), Circuit breakers, Admission and shedding |
| Safe-to-retry semantics                    | distributed-systems (Idempotency)                                                   |

## Finishing

| Situation                                   | Skill                                                              |
| ------------------------------------------- | ------------------------------------------------------------------ |
| Deciding which checks this change must pass | java-testing-strategy (Quality gates)                              |
| Reviewing, or being reviewed                | [Code review](../code-review/guide.md)                             |
| Bad news, a risk, a refusal, an escalation  | [Engineering communication](../engineering-communication/guide.md) |
| About to claim work is complete             | [Agent discipline](../coding-agent-discipline/guide.md)            |

## When two skills seem to disagree

Usually they are scoped to different contexts and the disagreement is in the reading. The
recurring pairs:

| Tension                                               | Resolution                                                                                                                                      |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| "Extract for clarity" vs "extraction has a price"     | `java-language` (clean code) owns both; the test is whether the fragment stands alone                                                           |
| "Prefer abstraction" vs "avoid premature abstraction" | `java-language` (dependency inversion) applies at boundaries you must substitute; `java-language` (DRY, KISS and YAGNI) applies everywhere else |
| "Wrap third-party types" vs "do not add indirection"  | Wrap what you need to substitute or isolate; call the rest directly                                                                             |
| "Readable code" vs "fast code"                        | `java-language` (clean code) yields to performance only with a measurement attached                                                             |
| "Test everything" vs "do not test the framework"      | java-testing-strategy (Test strategy): test the risk, at the narrowest level it is real                                                         |
| "Always TDD" vs "TDD is contextual"                   | Use java-testing-strategy (TDD) to decide whether writing the test first improves feedback on this change                                       |
| "Fix what you touch" vs "minimise the diff"           | Opportunistic within the change's own footprint; report the rest                                                                                |

If a genuine contradiction remains after reading both skills' boundary statements, that is a
defect in the skills, not a judgement call to make silently — say so ([Skill engineering](../skill-engineering/guide.md)).
