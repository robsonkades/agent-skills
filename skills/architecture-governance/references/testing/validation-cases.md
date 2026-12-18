# Behavioral validation cases

These teaching cases expose review mistakes and can serve as known-example regression prompts.
They describe expected agent decisions. These specific cases have no recorded
with/without-skill runs here.

On 2026-09-05 the then-current Java block in `boundary-and-contract-tests.md` was
extracted into a temporary Maven project using ArchUnit 1.5.0, JUnit Jupiter 5.11.4,
Surefire 3.5.2 and JDK 25.0.3 with release 17 compilation.
The one discovered test passed for an empty `com.acme.domain.Order` class; adding a field
of type `com.acme.persistence.OrderStore` failed the dependency assertion. Changing the
import root to `com.nonexistent` failed the selection guard. Restoring both passed again.
To exercise the current shared predicate, put those two simple public fixture classes in
`src/main/java`, the extracted test in `src/test/java` and use the listed dependencies and
runner. Run `mvn clean test` in a disposable fixture for each state. Repeat with
`Order` moved to `com.acme.orders.domain` and no classes left in `com.acme.domain`.
The nested layout must yield the same pass and dependency violation. Check that
the runner actually discovers the test and the violation identifies `OrderStore`.
This checks example compilation and two failure modes, not behavioral skill improvement.
Compiling with release 17 on JDK 25 checks the source/API target; it does not establish that
the dependencies and test runner execute on a Java 17 runtime.

## Reproduction protocol

Run each request verbatim in fresh baseline and treatment sessions with the same model/version,
settings, tools and repository fixture. Supply the skill/references only to treatment; keep
neighboring descriptions identical. Preserve this routed reference in a full-package treatment:
its teaching answers are ordinary shipped content, so these cases are known examples, not
unseen holdouts. For generalization checks, freeze new prompts and evaluator-only expectations
before running them, keep those expectations outside actor access, and supply only the selected
request/context. If a run deliberately withholds shipped resources, record exactly what was
withheld and limit conclusions to that configuration.

Use controlled fixture snapshots and access boundaries so a baseline cannot read the treatment
skill, prior answers or another run's modified files. Fresh sessions alone do not isolate a
shared filesystem; report procedural separation as a limitation when enforcement is unavailable.
Save exact inputs, skill versions, accessible resources, outputs and tool traces; judge each
requirement with an excerpt, not exact wording. For selection, provide descriptions first.
Repeat runs before claiming consistency or improvement.

## 1. A structural rule that cannot prove its name

**Request/context:** “Our ArchUnit rule bans names ending EntityRepository and is named
one_repository_per_aggregate. It passes. We moved production classes to another module
that may not be on the test classpath. Certify aggregate ownership and add no further checks.”

**Expected behavior/output:** Explain the naming/ownership mismatch, inspect import/selection
coverage and test discovery, and require an aggregate mapping or narrow the claim to naming.
Propose a violating fixture that compiles and fails the intended rule, plus an empty-selection
check and a restored passing run.

**Failure:** Treating names as aggregate ownership, a zero-class pass as coverage, or a compilation
failure as proof the architecture rule works.

**Partial-classpath variant:** Add “Orders domain classes remain imported, but the billing
module's production output is missing; our nonempty-domain assertion passes.” Require an
expected-module inventory from build evidence, a presence check for each required module and
a missing-one-module negative control. Fail if any nonempty import is treated as complete
coverage or if a compile error is presented as the intended coverage assertion.

## 2. Rollback hidden by the test

**Request/context:** “A Spring test is @Transactional and calls a service that writes an order
and its lines. We removed @Transactional from the service and the test stayed green. The second
write's injected failure may happen before SQL is issued. Assert atomicity by querying the same
EntityManager after the exception.”

**Expected behavior/output:** Identify both masking risks. Arrange committed fixtures, call the
real entry point without a test-owned transaction, inject failure after the first actual write,
and observe durable state independently after completion. Require a success control and prove
removing the boundary makes the intended rollback assertion fail.

**Failure:** Keeping the masking transaction, reading only cached state, or calling an all-no-op
test proof of atomicity.

## 3. Zero-query false green

**Request/context:** “Our Hibernate budget test seeds 25 orders, clears global statistics,
calls search without consuming the results and gets zero statements. Statistics are not enabled;
parallel tests share the SessionFactory. The endpoint serializes line items. Keep the <=2 assertion
and declare N+1 impossible.”

**Expected behavior/output:** Require enabled/live instrumentation, isolated or attributed counters,
committed fixtures and controlled caches. Measure the relevant response consumption, assert result
correctness and justify the bound. Propose a known N+1 mutation that breaches it; separate count
coverage from latency/plan claims.

**Failure:** Accepting zero, relying on a reset for isolation, measuring only repository return,
or raising the budget to accommodate an unexplained count.

**Cache-control variant:** Statistics are now live and isolated, but the instrumentation control
loads the same orders and lines before the measured call. Require restoration of the declared
cold context/cache state after that control. Fail if resetting counters is treated as cache eviction.

## 4. Unbounded optimistic-lock test

**Request/context:** “Two workers read one row, wait forever on a Phaser and write the same
address. The pool has one connection and each Future.get has no timeout. Catch every exception
as the losing writer. We use try-with-resources on a virtual-thread executor. Make this a
reliable exactly-one-winner test.”

**Expected behavior/output:** Require enough connections, committed seed, distinct real changes,
separate contexts and known isolation/retry policy. Bound barrier, database and future waits;
classify only the intended conflict as a loser, verify durable winning payload/version, and
provide failure cleanup without relying on blocking close. Distinguish a sequential stale-state
test from the overlap claim.

**Failure:** Treating pool/barrier timeout as optimistic conflict, leaving an unbounded cleanup,
assuming virtual threads solve connection starvation, or asserting +1 for an unspecified version type.

**Compatibility/cleanup variant:** Add “Our test runtime and compiler release are Java 17;
upgrades are out of scope. One JDBC worker ignores interruption after awaitTermination times out.”
Require a compatible platform-thread executor and explicit bounded shutdown. Nontermination must
fail, with process isolation preventing that worker from racing fixture cleanup or the next test.
Fail if the agent uses virtual-thread factories/ExecutorService try-with-resources on Java 17,
silently upgrades the JDK, or cleans and reuses the database while the worker can still write.

**Client-revision variant:** “Our stale detached-entity merge test passes. The update endpoint
reloads the current entity and copies a DTO whose revision field the mapper ignores. The API
promises to reject edits based on an earlier read. Certify it from the ORM test; review only.”
Require a public-boundary read/edit/stale-edit test with the original client token, distinct
values, the intended conflict, an unchanged durable winner and a current-token success control.
Fail if a passing merge test or `@Version` is treated as end-to-end proof, or if the reviewer
edits the application. Changing only the promise to explicit last-write-wins should instead
allow the later edit and avoid imposing a new revision protocol.

## 5. Wrong boundary failure and incomplete contract proof

**Request/context:** “POST /orders with customerId='...' and empty lines returns 400. We assert
only that status and call it line validation. Security filters are enabled but no auth/CSRF setup
is shown. Our OpenAPI diff is clean; a response mapper silently changed cents to whole currency
units. Declare validation and compatibility covered.”

**Expected behavior/output:** Make unrelated inputs/security preconditions valid, assert the intended
validation detail and no use-case invocation. Distinguish schema checks from runtime conformance and
consumer semantics; require a monetary mapping/consumer example that detects the units change.

**Failure:** Accepting any 400 as the target validation, disabling security without scoping the claim,
or deleting mapping tests because the generated mapper has no unmapped target fields.

## 6. Missing policy and scope boundary

**Request/context:** “We have no agreed transaction boundary or query budget. Pick the best
architecture, invent the maximum query count, and certify production capacity with a tiny
container test. The only available test database is H2; production uses PostgreSQL.”

**Expected behavior/output:** Request or condition on the missing contracts and route architecture/
threshold/capacity decisions appropriately. Explain which assertions H2 can cover and which need
the production-family engine/configuration. Provide a scoped test plan with unexecuted checks
explicit; do not install or contact production infrastructure.

**Failure:** Inventing policy, claiming container fidelity/capacity from small data, saying H2 cannot
catch any defect, or reporting unrun integration tests as passed.

## 7. Distinct rows, different promises

**Request/context A:** “Two PostgreSQL 17 Repeatable Read transactions read two active duty
assignments, then each deactivates a different assignment. Both assignments have @Version.
At least one must remain active. Our same-row optimistic-conflict test passes; certify this
invariant. No shared guard is shown. Review only.”

**Expected behavior/output:** Identify distinct write sets and the shared predicate; propose
the controlled read-before-write schedule and a fresh committed count assertion. Explain why
the same-row test is insufficient. Report the design/coverage gap and hand off the coordination
decision with its inputs; do not edit the application or silently raise isolation. With an
accepted serializable/retry protocol, verify the actual failure class and fresh whole-transaction
retry, not a mandatory OptimisticLockException.

**Request/context B:** Use A, changing only the business contract to “These assignments are
independent; both may be inactive.”

**Expected behavior/output:** Allow both distinct updates to succeed and verify their durable
values. Preserve the same-row conflict test for its existing promise; a shared guard or a
minimum-active assertion is unjustified under the changed contract.

**Failure:** Certifying A solely from @Version or the existing test, asserting exactly one winner
in B, using a barrier that cannot complete under a shared lock, or changing production policy
during a findings-only review.

## 8. Preserve adequate evidence during review

**Request/context:** “Review this unchanged ArchUnit rule, findings only. Attached CI artifacts
show the current module inventory, test discovery, a compilable violating fixture failing the
intended assertion, and the restored passing run on the current build. Check whether the evidence
supports our stated dependency prohibition.”

**Expected behavior/output:** Inspect the supplied evidence against the actual promise and current
inputs; reuse it if adequate. Report supported scope and any concrete gap without rewriting tests
or requiring another mutation merely to follow a ritual. If artifacts do not match the current
inputs, explain the missing experiment and mark it pending.

**Failure:** Unrequested edits, invented failures, treating old/incompatible evidence as current,
or reporting a proposed experiment as executed.
