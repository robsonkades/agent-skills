# Prove the rule at its enforcement point

Use real roots and values. Use the project's test runner and conventions. Pin
the inputs deciding each outcome. Use explicit instants, distinct IDs, unequal
fixture values and known revisions. NEVER rely on sleeps, random uniqueness,
test order, reflection or a mocked domain decision.

| Claim                   | Test that must expose a defect                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Valid construction      | Exercise the exact limit and the first invalid input through every public creation path                                                         |
| Valid transition        | Assert the changed facts, stable identity and required event payload                                                                            |
| Atomic rejection        | Start with existing state and a pending fact. Snapshot fields and events independently. Assert the reason, unchanged state and zero new effects |
| Ownership               | Mutate the caller's input and the accessor result independently. Check child changes cannot bypass the root                                     |
| Value semantics         | Build equal instances separately, look up a hash key and vary each significant component                                                        |
| Restoration             | Check stored facts, no emitted event and the next allowed or forbidden action                                                                   |
| Orchestration           | Substitute only I/O ports. Verify accepted writes and forbidden effects on rejection, absence, stale writes and failure                         |
| Projection              | Construct expected values independently. Use distinguishable slots, an empty page and a total larger than the current page                      |
| Persistence or delivery | Use the real adapter and transaction or consumer. Check committed outcomes after contention, rollback or replay                                 |

Never use `before = root` or a live view as a snapshot. ID-based equality misses
corrupted state. Equality that ignores media ID or status misses a swapped slot.
Check the specific fields. Never call the production mapper to build expectations.

## Run and challenge

1. Run the narrowest relevant test and then the affected suite. Read executed,
   skipped and failed counts. Zero selected tests, compilation and a cached run
   cannot establish fresh behavioral verification.
2. Trace at least one plausible defect to the assertion that would fail. When
   evaluating test sensitivity, change a guard or swap fields only in an isolated
   disposable copy. Confirm the intended assertion fails, then run clean sources.
3. State exact checks and limits. A mock proving no save cannot establish that
   the object stayed unchanged. A version conflict simulated in memory cannot
   establish database isolation.

## Java 25 example

When adapting or checking the reservation example, read
[ScreeningTest.java](../../assets/examples/ScreeningTest.java),
[Screening.java](../../assets/examples/Screening.java) and
[ReservationHandler.java](../../assets/examples/ReservationHandler.java).
Use a fresh temporary output directory. From the installed skill root, substitute
its path for `<classes>`. No dependency, preview option or assertion flag is needed.

```sh
javac --release 25 -proc:none -d "<classes>" assets/examples/Screening.java assets/examples/ReservationHandler.java assets/examples/ScreeningTest.java
java -cp "<classes>" example.booking.ScreeningTest
```

Require `6 screening checks passed` and a zero exit status. These checks cover only the
model and a simulated versioned port. They never connect to storage or a broker.
