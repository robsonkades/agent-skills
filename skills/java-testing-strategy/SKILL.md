---
name: java-testing-strategy
description: Design, implement, review or repair Java tests. Use for test-level selection,
  JUnit Jupiter, AssertJ, Mockito boundaries, Testcontainers, Spring test contexts,
  HTTP and messaging contracts, async flakiness, TDD, legacy characterization and
  test execution evidence. Defer production wiring and general CI policy.
---

# Java testing strategy

Follow the gates in order. In a review, report concrete failures and corrections
without editing. For a plan, label proposed checks. For implementation, change and
run the tests in the owning project.

## 1. Lock the project stack

Inspect the owning module, entrypoint, adjacent tests, build wrapper, source set,
profiles, JDK, resolved test engines and libraries, CI task, filters and parallelism.
Find the focused command. Check available fixtures, service versions and endpoints
before starting anything with side effects.

- Use the project's supported Jupiter (JUnit 5 or 6). **NEVER** introduce JUnit 4
  `@RunWith`, `@Rule` or Vintage into new tests. Preserve a legacy-only harness.
  Report incompatible additions separately from any requested migration.
- Where AssertJ is standard, use it for value and exception assertions. **BAN** raw
  JUnit equivalents there. Retain runner features needed for lifecycle and execution.
- Match actual Boot, Framework, Mockito and Testcontainers APIs. **NEVER** silently
  upgrade, introduce dependencies or weaken the harness to copy a template.

## 2. Require a defect the test can detect

Name the observable contract, a plausible defect and its consequence. Trace the real
caller. Inspect existing cases for that defect. If the only goal is a higher percentage,
identify an uncovered risk or explain why no test is warranted. Preserve required gates.

**FORBIDDEN** — padding coverage with generated accessors, trivial records, framework
presence or unchanged forwarding. **NEVER** target private methods or mirror internal
call sequences. Test validation, mappings and effects through observable entrypoints.
Reject tests whose only evidence is a stub repeating its configured answer.

## 3. Select the smallest scope that retains the defect

| Failure mechanism                        | Minimum effective check                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------ |
| Rule, state transition, rejection        | Plain Java with real domain objects and deterministic collaborators            |
| Decision on an external failure          | Real caller with a controlled outcome at its boundary                          |
| Routing, binding, validation             | Focused web slice with relevant filters and advice                             |
| Query, migration, commit, rollback, lock | Real target database, schema and transaction boundary                          |
| HTTP encoding, timeout translation       | Real adapter and client against a controlled server                            |
| Message encoding or broker behavior      | Real codec and independent fixture, plus target broker for transport semantics |
| Scheduling or competing operations       | Controlled time, bounded synchronization and observable completion             |
| Cross-component configuration            | Smallest context containing the actual wiring                                  |
| Deployed journey                         | End-to-end ONLY IF the defect requires that deployment boundary                |

## 4. Read every matching reference

Apply all matching rows **before** designing or changing a test. Re-evaluate when a
new boundary appears. Skip unmatched files.

| If the work involves                                                    | MUST read                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------- |
| Selecting levels, overlapping checks, suite scope or speed              | [Strategy](references/strategy/guide.md)                |
| Writing or reviewing any assertion, edge case or invariant              | [Test design](references/test-design/guide.md)          |
| Substitution, Mockito, stubs, fakes or spies                            | [Test doubles](references/test-doubles/guide.md)        |
| Repositories, SQL, ORM, transactions, migrations or locking             | [Persistence](references/persistence-testcontainers.md) |
| HTTP clients, endpoints, protocol or provider contracts                 | [HTTP](references/http-contracts.md)                    |
| Messages, serialization on the wire, delivery or acknowledgments        | [Messaging](references/messaging-testcontainers.md)     |
| Time, scheduling, concurrency, randomness, retries, isolation or flakes | [Determinism](references/async-determinism.md)          |
| Spring slices, test beans, contexts or startup costs                    | [Spring](references/spring-context.md)                  |
| Characterization or blocked legacy access                               | [Legacy code](references/legacy-code/guide.md)          |
| Requested test-first development                                        | [TDD](references/tdd/guide.md)                          |
| Running tests, coverage, filters, skips or questionable results         | [Execution evidence](references/quality-gates/guide.md) |

ONLY IF validating the bundled example, follow the legacy guide and inspect
[the verifier](scripts/renewal-service/verify.sh). Never use that run as project evidence.

## 5–7. Design, implement and challenge

5. Map each gap to **invariant → distinguishing input → independent expectation →
   observable failure**. Include applicable success, boundary, rejection and recovery
   cases. Resolve conflicting expectations before changing them.
6. Exercise the real subject. **BAN** mocks of domain objects, data structures and
   deterministic collaborators. Substitute only unstable external or nondeterministic
   boundaries. Use Testcontainers or an existing isolated target engine. Never
   substitute H2 for a different engine. **BAN** `@SpringBootTest` for pure logic.
7. Reject a test that survives the named defect or breaks on a harmless internal
   refactor. **BAN** uncontrolled `Instant.now()` or `LocalDate.now()`, fixed host ports,
   mutable state shared across tests and order dependencies. **NEVER** synchronize
   with `Thread.sleep()`. Control clocks, bound waits and verify cleanup on failure.

## 8–9. Execute and report

8. For implementation, run the selected cases and affected checks. Inspect fresh reports.
   Verify a regression against the original defect or an isolated negative control.
   If blocked, report the missing evidence. If the assertion never ran, fix selection
   or report the gap. Never retry to green.
9. Return a concise record of the following. Mark unavailable evidence explicitly.

- **Coverage** — invariants, edges, failures and recovery, with the level and reason.
- **Boundaries** — justify each double, container and context. State what remains unverified.
- **Stability** — identify traps checked, eliminated or outstanding in timing, isolation,
  cleanup and context reuse. Never certify zero flakes from passing runs.
- **Execution** — exact targeted command, module, test identities, executed, passed, failed,
  skipped and aborted counts, sensitivity evidence and any checks still planned.

## Scope limits

Defer production wiring to `spring-boot`, domain modeling to `java-ddd`, JMH to
`java-performance`, PR and CI policy to `engineering-workflow`, production concurrency
to `java-concurrency`, distributed guarantees to `distributed-systems`, ArchUnit rules
to `architecture-governance` and general refactoring to `java-language`. If a companion
is unavailable, finish the test work and state the unresolved specialist question.
