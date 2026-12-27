# Observe committed state and listener timing

| Claim                                                                         | Small useful test                                                                                                                                                                         | What it does not prove                                                                                                                          |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| A field is mapped and database validation executes                            | Keep `@DataJpaTest`; save, flush, clear, reload through the repository. Use `TestEntityManager` for persistence-context control.                                                          | Flush is not commit. Clearing avoids a first-level-cache answer, not every possible cache.                                                      |
| A service returns with committed data visible                                 | Call the real bean without an outer test transaction; read afterward and clean committed data. For a JPA slice importing that service, use `@Transactional(propagation = NOT_SUPPORTED)`. | A single write does not establish atomicity across multiple writes or prove that the service, rather than its repository, owns the transaction. |
| Existing test setup must remain transactional, but one assertion needs commit | Use `TestTransaction.flagForCommit()` and `end()` for that case; observe after completion and clean independently.                                                                        | Listener count after completion does not identify its phase.                                                                                    |
| Rollback must remove all work in a use case                                   | Invoke the real application entry point, trigger the actual failure after relevant writes, then query outside the failed transaction.                                                     | An outer test transaction can supply a missing service transaction and hide the defect.                                                         |

## Database assertions

- For a mapping round trip flush and clear, reload and assert converted values. A cached
  entity can hide a missing column mapping. Trigger constraint failures at the actual
  flush or commit boundary.
- For service atomicity disable any surrounding test transaction, call the real entry
  and read from a fresh transaction. Inject a failure after the first write. A single
  saved row cannot prove multiple writes share a unit.
- For server HTTP use committed setup, unique owned IDs and explicit committed cleanup
  after both success and failure. A test rollback cannot undo a server thread's commit.
  For `@Sql` cleanup use the intended manager and isolated transaction. Never delete
  another test's rows. For parallel runs isolate databases or scope every cleanup.
- Avoid preemptive timeouts that move work off the transaction-bound test thread.

## Only for a claimed listener phase

For a real `AFTER_COMMIT` requirement, inspect the actual listener registration and
exercise it through the proxied publisher. Zero callbacks before `TestTransaction.end()`
and one afterward also accepts `BEFORE_COMMIT`: both occur during completion. Preserve
the distinction in a test that claims phase correctness.

For synchronous handling, observe independently committed state **inside the actual
callback**, or use an equally discriminating signal. A test observer attached to that callback
can read through a `TransactionTemplate` using the relevant manager,
`PROPAGATION_REQUIRES_NEW` and `ISOLATION_READ_COMMITTED`, then record whether the
published row was visible at that moment. Arrange an insert that is flushed but still
uncommitted before completion. On an engine where that independent read returns no
uncommitted row, a `BEFORE_COMMIT` mutation must fail the visibility assertion. Engines
with blocking reads need bounded waits and an engine-appropriate observation instead.
Allow a second connection; verify manager, isolation and pool behavior before claiming
independence. A repository read joining the existing bound transaction is insufficient.

Repeat publication with a distinct event ID and force rollback **after** publication.
Confirm the event was published in that transaction and assert zero invocations for
its ID after rollback. A listener changed to
[`AFTER_COMPLETION`](https://docs.spring.io/spring-framework/docs/7.0.9/javadoc-api/org/springframework/transaction/event/TransactionPhase.html)
can pass the commit visibility check but also runs on rollback. For asynchronous work,
observe when the listener dispatches the task and bound the wait for completion
separately. A delayed worker can see committed data even when dispatched before commit.

For async listeners observe submission separately from completion and wait on a bounded
condition. A delayed worker seeing committed data cannot by itself identify submission phase.
For durable recovery require the [replay checks](../transactions-and-events/event-wiring-and-recovery.md).
