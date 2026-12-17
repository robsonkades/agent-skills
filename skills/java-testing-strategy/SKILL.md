---
name: java-testing-strategy
description: Choose, design, implement or review tests and quality gates. Use for Java testing
  strategy, unit, integration and contract tests, JUnit, Mockito, fakes and stubs,
  red-green-refactor TDD, testability of legacy code, characterization tests, flaky checks and
  release criteria. For framework wiring use spring-boot.
---

# Test strategy and implementation

## Start from a failure that matters

State the behavior and the consequence of getting it wrong. Inspect the affected
callers, existing tests, test runner, build configuration and target JDK. Choose
the narrowest level that can observe the failure. For example, a unit test can
verify a decision to save an object. To establish that a rollback undoes the
write, exercise the transaction boundary and check the persisted result.

For an existing test, start with the guide for its actual weakness. Use the
strategy guide when several levels or teams share responsibility. The design
and doubles guides address individual tests. A request for TDD or legacy
characterization determines the order in which to make changes.

## Select and exercise a check

| Decision                                                                            | Guide                                              |
| ----------------------------------------------------------------------------------- | -------------------------------------------------- |
| Choose unit, integration, contract or end-to-end coverage for a concrete failure    | [Test strategy](references/strategy/guide.md)      |
| Write a deterministic test with an observable outcome and useful diagnostics        | [Test design](references/test-design/guide.md)     |
| Decide between real collaborators, fakes, stubs and mocks, including Mockito        | [Test doubles](references/test-doubles/guide.md)   |
| Drive a change through a failing example, a small implementation and refactoring    | [Test-driven development](references/tdd/guide.md) |
| Characterize existing behavior and introduce a seam before changing legacy code     | [Legacy code](references/legacy-code/guide.md)     |
| Decide which checks block delivery and how exceptions and flaky results are handled | [Quality gates](references/quality-gates/guide.md) |

## Verify that the test is effective

Demonstrate that the check detects the intended failure using the original
defect or a controlled negative case when feasible. Confirm the correct runner,
test selection, counts, failures and skips. Exercise representative success,
rejection and recovery paths in proportion to the risk. State what simulated
collaborators leave unverified.

The [legacy example](scripts/renewal-service/verify.sh) needs a POSIX shell and
a compatible JDK. Run it from a disposable copy with both Java files. Use
`spring-boot` for framework-specific harnesses, `distributed-systems` for fault
scenarios and `architecture-governance` for architectural checks when relevant.
Report the executed evidence separately from planned checks.
