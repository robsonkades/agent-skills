# Boundaries and Propagation

## Propagation, by what it actually does

| Mode            | If a transaction exists       | If none exists | Resource considerations                                                            |
| --------------- | ----------------------------- | -------------- | ---------------------------------------------------------------------------------- |
| `REQUIRED`      | joins it                      | starts one     | Shares physical transaction and rollback-only state                                |
| `REQUIRES_NEW`  | suspends it, starts a new one | starts one     | Outer resources retained; inner JDBC work can need another connection              |
| `SUPPORTS`      | joins it                      | runs without   | Resource synchronization depends on manager/configuration                          |
| `NOT_SUPPORTED` | suspends it, runs without     | runs without   | Does not release outer locks/connections; inner JDBC work still needs a connection |
| `MANDATORY`     | joins it                      | throws         | Enforces an existing transaction on an intercepted call                            |
| `NEVER`         | throws                        | runs without   | Absence of transaction does not mean absence of a JDBC connection                  |
| `NESTED`        | savepoint inside the current  | starts one     | Typically JDBC savepoints; manager/driver support required                         |

Choose propagation from commit semantics. An audit attempt may commit independently with
`REQUIRES_NEW`; a completed idempotency marker normally must commit with its business effect.
For one datasource, ten outer transactions holding ten connections can all wait for an inner
connection from a pool of ten. Bound concurrent outer work and model nesting, pool-acquisition
timeouts and lock dependencies; there is no universal "effective pool of five" rule.
Count acquired physical connections, not annotations: with a configured lazy datasource,
an empty transactional scope may never borrow a connection. This does not remove the extra
connection demand when both outer and inner scopes perform JDBC work.

An inner `REQUIRED` normally joins the outer isolation/timeout/read-only settings rather
than upgrading them. Inspect manager validation options when mismatches must be rejected.
Suspension and savepoints are manager-dependent. JDBC savepoint rollback does not necessarily
restore a JPA persistence context's in-memory state.

For local JDBC management, verify how each repository obtains its connection. Spring-aware
access such as `JdbcTemplate`/`DataSourceUtils` can use the bound connection; a raw connection
from the underlying datasource may execute independently, even against the same database.
Multiple transaction managers do not automatically combine their resources. Check persisted
state after a mid-operation failure, not only annotation placement or transaction activity.

## Persistence context is not the commit boundary

With JPA, the persistence context maintains one managed instance per persistent entity
identity within its scope. Repeated `find` calls may return that instance without a fresh
database read. Context lifetime and database transaction lifetime can differ; starting a
new transaction alone does not establish fresh entity state. Inspect ownership and enlistment.

Flush synchronizes pending changes with the database; it can execute SQL before commit.
A successful `flush` while the transaction is open, an assigned identifier, or reading the
same managed entity back does not prove commit. Failure can still occur at commit. Rollback
does not restore Java object fields. For joined JPA contexts, formerly managed entities become detached on rollback;
generated identifiers and version values may no longer be suitable for reuse.

After a Hibernate persistence exception, let the lifecycle owner roll back and discard the
failed session. `clear()` does not repair it; do not manually close a framework-owned
`EntityManager`. When the business contract permits a retry, start a fresh transactional unit,
reload managed state and recompute from the original command, retaining its required version
or other preconditions. Do not blindly merge the failed entity graph to repeat the attempt.
JDBC savepoint rollback alone does not rewind the ORM's cached objects; supported JDBC nesting
is not evidence of nested JPA semantics.

For verification, change an entity, flush, then force rollback. Compare the retained object's
fields separately from database state observed after completion using a new persistence
context, bypassing caches and replica routing when necessary to read the authoritative state.
Include a commit-time failure and verify that any permitted retry reloads its inputs. These
checks distinguish SQL execution, in-memory state and durable outcome; none substitutes for
the others.

## What enforces a timeout

Inspect the selected transaction manager and the actual statement-creation path. Spring's
local JDBC `DataSourceTransactionManager` applies transaction timeouts through JDBC statement
timeouts (Spring 6.2.19 contract). `JdbcTemplate`, explicit
`DataSourceUtils.applyTransactionTimeout(statement, dataSource)`, or a configured
`TransactionAwareDataSourceProxy` can supply that propagation. Calling
`DataSourceUtils.getConnection` alone obtains the participating connection; a manually created
statement still needs timeout configuration. Preserve an existing path that already applies it.

This timeout does not interrupt arbitrary Java work or an HTTP call after the configured
duration. Pool acquisition, JDBC/driver cancellation, database lock or statement limits and
remote-call deadlines have their own enforcement points. Identify which one bounds each wait;
do not infer a completed rollback merely because the transaction's nominal duration elapsed.
Other managers/providers may enforce timeouts differently, so do not transfer this local JDBC
mechanism to JTA or JPA without checking their integration.

For a timeout fix, check the remaining timeout passed to the actual statement, then exercise
slow SQL and a deadline expired before the next statement against the target driver/database.
Also verify rollback and released resources from outside the completed boundary. A recording
JDBC double can prove that timeout propagation occurred; it cannot prove database cancellation,
lock release or a wall-clock bound on the use case.

## The silent no-ops

Partial Java illustration (omitted domain methods/imports), assuming Spring proxy mode:

```java
@Service
public class Orders {

    @Transactional
    public void placeAll(List<Command> commands) {
        for (var c : commands) place(c);        // ← self-invocation: no proxy, no new tx.
    }                                            //   With REQUIRES_NEW intended, nothing
                                                 //   is isolated; all-or-nothing instead.
    @Transactional(propagation = REQUIRES_NEW)
    public void place(Command c) { ... }

    @Transactional
    private void audit(String what) { ... }      // ← private: proxy cannot advise it.

    @Transactional
    public final void settle() { ... }           // ← final: CGLIB cannot override it.
}
```

Also silent: `@Transactional` on a class instantiated with `new` rather than injected; on a
method reached through a direct target/self call, including inside a lambda; and on a
method reached from a `@PostConstruct` or from a constructor, before interception is available.
A lambda calling an injected proxy can be intercepted. Thread-bound imperative transactions
do not automatically follow newly started threads or asynchronously scheduled work.

**Verification at runtime**, worth having in a test rather than reasoning about:

Partial AssertJ/Spring imperative assertions; the transaction name is diagnostic, not a
physical transaction identity or evidence of which datasource was enlisted:

```java
assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isTrue();
assertThat(TransactionSynchronizationManager.getCurrentTransactionName())
    .endsWith("PlaceOrder.place");
```

## Rollback rules

```java
// Ordinary default, with no overriding rules or pre-existing rollback-only state.
@Transactional
public void settle() throws InsufficientFunds { ... }   // checked failure may commit

@Transactional(rollbackFor = InsufficientFunds.class)
public void settleCorrectly() throws InsufficientFunds { ... }
```

Two further traps:

- **Catching inside the boundary.** If the intercepted inner failure triggers rollback
  rules or the resource marks rollback-only, catching it does not repair the transaction.
  The outer commit attempt can fail with `UnexpectedRollbackException`. Consider independent
  work, a supported savepoint, or aborting the whole unit according to business semantics.
- **Swallowing to "make it resilient".** A `catch (Exception e) { log.error(...); }` around
  a write can commit partial work if no rollback-only state was set, or still fail at
  commit if it was. Do not infer the final outcome from the caught exception alone.

Run a proxied entrypoint without an enclosing test transaction, inject failure between
writes, then inspect committed rows in a fresh transaction. Test the configured checked
exception rule and caught inner rollback separately. Activity/name assertions alone cannot
prove rollback or atomic enlistment.

## Keeping the boundary small

```java
@Transactional
public void placeOrder(PlaceOrderCommand command) {
    var order = Order.from(command);
    orders.save(order);
    paymentGateway.charge(order.total());   // ← 3 s p99, sometimes 30 s on timeout
}
```

Once the database work acquires resources, remote latency extends their occupancy. Under
slowdown this can exhaust a shared pool or block competitors; measure the actual scope.

Candidate shapes, selected by business semantics rather than a universal ranking:

1. **Do the remote work outside the transaction**, before or after, and make the write
   idempotent so repetition is safe (`distributed-systems` (Idempotency)). Moving the call alone does not close
   the crash gap: persist intent/outcome and define reconciliation for remote success followed
   by local failure, and local success followed by remote failure.
2. **Outbox**: write the order and a `pending_charge` row in the same transaction; a relay
   reads the outbox after commit and calls the gateway with retries. Atomic locally, at
   least once remotely with durable retry/recovery. A crash after the charge but before
   recording completion can repeat it. Reuse a durable operation ID with the gateway's
   verified idempotency contract; reconcile unknown outcomes when safe repetition cannot
   be guaranteed. The outbox alone does not deduplicate the charge (`distributed-systems` (Idempotency)).
3. **Compensate**: charge, attempt the local change, then refund if recovery requires it.
   First persist a recoverable workflow identity and intent; retain the information needed
   to reconcile charge outcomes and schedule compensation after a crash. The business must
   accept the intermediate state and the gateway must support the required refund.
   Compensation can also fail: persist progress, make retries safe and define escalation
   for unresolved outcomes. A refund is a new business action, not database rollback.

Test a crash after remote success but before recording completion, and a timeout during
compensation. Verify that recovery preserves the operation identity, avoids an extra charge
and retains unresolved work for reconciliation rather than silently marking it complete.

The one shape that is never correct is a remote call inside the transaction with the
justification that "it will be rolled back if the call fails" — the remote side may already
have acted, and your rollback does not reach it.

## Work triggered after commit

For imperative Spring transactions, check the actual listener mechanism and framework version.
The Spring 6.2.19 contracts distinguish these cases:

- `@TransactionalEventListener` defaults to `AFTER_COMMIT`. Without an active transaction,
  the event is discarded unless `fallbackExecution` is enabled. Enabling fallback permits
  handling without a transaction; it does not create one or supply an after-commit guarantee.
- Completion callbacks can still access resources bound to the transaction that just ended.
  Repository work that joins that context does not gain another commit. For a database write
  that should commit independently afterward, use a genuinely separate transaction, such as
  an intercepted `REQUIRES_NEW` service call, and verify it from a fresh transaction. If the
  write must be atomic with the original change, put it in the original atomic unit instead.
  A new transaction does not close the crash gap between those commits.
- A plain in-process event or callback has no durable delivery record. Moving it to an
  asynchronous executor changes scheduling, not crash recovery. For required follow-up,
  commit durable intent with the business change and recover it, as in the outbox above.
  Reuse an existing durable job/event facility when it already supplies that atomic capture
  and recovery; a new queue or separate outbox table is not mandatory.
- Failure after commit cannot roll back that commit. Direct
  `TransactionSynchronization.afterCommit` exceptions can propagate to the caller, whereas
  transactional `AFTER_COMMIT` listeners run in the after-completion sequence. Inspect the
  actual error handling; do not equate every listener with the direct callback or infer
  rollback from an error returned to the request caller.

### Same timing, different durability requirement

These synthetic cases guide design; they are not executed application tests:

| Follow-up requirement                                                                             | Appropriate candidate                                                 | What would invalidate it                                                                            |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Optionally warm a cache; misses read the authoritative database and skipped warming is acceptable | A bounded after-commit listener can suffice                           | The cache is authoritative, or a missed callback violates correctness                               |
| Every committed order must eventually create a shipment request, including after a process crash  | Durable intent in the order transaction plus a recoverable dispatcher | Only an in-memory event or a new transaction begun after the order commit records the required work |

For a listener-related fix, test publication with and without an active transaction, committed
state after callback failure, and any follow-up database write from outside the listener's
transaction. For required delivery, also interrupt after business commit before dispatch;
verify pending work remains recoverable and retries retain the operation identity. A happy-path
listener invocation or an active-transaction flag proves neither durability nor follow-up commit.

## Batch work

```java
// Potentially costly: one atomic batch; measure its lock/version/resource lifetime.
@Transactional
public void reindexAll() {
    for (var row : repository.findAll()) { ... }
}

// Partial Java 17+ template: imperative Spring TransactionTemplate, domain types omitted.
// Use only when the business contract permits committed partial progress.
// No enclosing transaction; template starts and commits one transaction per execute.
// Repository and checkpoint use the same enlisted database transaction.
public void reindexAll() {
    while (Boolean.TRUE.equals(transactionTemplate.execute(status -> {
        long cursor = checkpoint.load();
        List<Row> chunk = repository.findNextChunk(cursor, 500);
        if (chunk.isEmpty()) return false;
        processChunk(chunk);
        checkpoint.save(chunk.get(chunk.size() - 1).id());
        return true;
    }))) {
        // Start the next chunk only after this chunk commits.
    }
}
```

Keep one transaction when atomicity is required and its measured footprint is acceptable.
Otherwise compare a bounded atomic redesign or staged atomic publication before weakening the
contract. Chunking replaces one all-or-nothing batch with committed partial progress. Design
restartability (a durable cursor), safe repetition (including a crash with an unknown
commit outcome), and a defined intermediate state — other readers will see the batch
half-applied, and someone must decide that is acceptable. Use stable key ordering and a
defined input snapshot/high-water mark. Serialize ownership of each checkpoint or partition
the job; external effects still require duplicate handling. The template alone does not
implement concurrent-worker claiming, cancellation or changing-input semantics.

## Reads

- `readOnly` effects depend on Spring, provider and driver configuration; inspect flush
  mode and entity read-only state. It is neither automatic replica routing nor portable
  write prevention, and performance benefit must be measured. Explicit database enforcement
  (for example, `DataSourceTransactionManager.setEnforceReadOnly`) is a separate configurable
  behavior; verify supported statements and database scope rather than assuming a universal hint.
- Autocommit reads still use connections and database statement transactions. Connection
  reuse depends on the integration. Move incidental long reads before/after the write
  boundary when safe; `NOT_SUPPORTED` alone retains suspended outer resources.
- Repeatability depends on engine isolation, statement semantics and persistence-context
  caching. `READ COMMITTED` can observe changes even inside one transaction; an ORM cache
  can mask them without guaranteeing a consistent multi-query snapshot.

## Checklist for a use case

- [ ] Actual business atomic unit and intercepted entrypoint identified
- [ ] External effects moved out or deliberately bounded with failure recovery documented
- [ ] Rollback rule matches the exceptions actually thrown
- [ ] No reliance on self-invoked transaction attributes
- [ ] Batch atomicity preserved, or partial progress accepted with durable restartability
- [ ] `REQUIRES_NEW` used where independent commit/rollback is required, with capacity
      for actual nested connection demand and no unbounded wait on outer locks
- [ ] The non-atomic edge (message, remote call) has a named strategy: outbox, retry or
      compensation

## Sources

- [Jakarta Persistence 3.1](https://jakarta.ee/specifications/persistence/3.1/jakarta-persistence-spec-3.1.html): sections 3.1, 3.2.4 and 3.3 distinguish managed identity, synchronization and commit/rollback lifecycle. Check the target specification/provider; this is not an upgrade requirement.
- [Hibernate ORM 6.6 `Session`](https://docs.hibernate.org/orm/6.6/javadocs/org/hibernate/Session.html): a persistence exception requires rollback and discarding the failed session; lifecycle cleanup belongs to its owner.
- [Spring 6.2.19 `JpaTransactionManager`](https://docs.spring.io/spring-framework/docs/6.2.19/javadoc-api/org/springframework/orm/jpa/JpaTransactionManager.html): JDBC savepoints do not provide nested JPA persistence-context semantics.
- [Spring 6.2.19 transactional event listener contract](https://docs.spring.io/spring-framework/docs/6.2.19/javadoc-api/org/springframework/transaction/event/TransactionalEventListener.html): phase, no-transaction fallback and completed-resource warning.
- [Spring 6.2.19 synchronization contract](https://github.com/spring-projects/spring-framework/blob/v6.2.19/spring-tx/src/main/java/org/springframework/transaction/support/TransactionSynchronization.java) and [transaction phases](https://github.com/spring-projects/spring-framework/blob/v6.2.19/spring-tx/src/main/java/org/springframework/transaction/event/TransactionPhase.java): subsequent transaction boundaries and different completion callbacks.
- [Spring propagation](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html): physical versus logical scope, joining attributes and retained resources.
- [Spring rollback rules](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html): default rules and overrides.
- [Spring transaction annotation settings](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html): proxy interception and the 6.2+ global rollback default. Consult the project's version.
- [Spring 6.2.19 `DataSourceTransactionManager`](https://docs.spring.io/spring-framework/docs/6.2.19/javadoc-api/org/springframework/jdbc/datasource/DataSourceTransactionManager.html): bound JDBC connection access, statement-timeout integration and optional database read-only enforcement; verify the target provider.
- [Spring 6.2.19 `DataSourceUtils`](https://docs.spring.io/spring-framework/docs/6.2.19/javadoc-api/org/springframework/jdbc/datasource/DataSourceUtils.html): obtaining a bound connection and applying its remaining timeout are separate operations.
- [Spring 6.2.19 JDBC transaction implementation](https://github.com/spring-projects/spring-framework/blob/v6.2.19/spring-jdbc/src/main/java/org/springframework/jdbc/datasource/DataSourceTransactionManager.java): timeout stored on the connection holder; inspect the manager's begin/commit path rather than assuming a method-interruption timer.
- [Spring 6.2 `LazyConnectionDataSourceProxy`](https://docs.spring.io/spring-framework/docs/6.2.x/javadoc-api/org/springframework/jdbc/datasource/LazyConnectionDataSourceProxy.html): physical connection acquisition can be deferred until statement creation.
- [AWS transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html): duplicate delivery and idempotent processing at the remote edge.
- [Azure compensating transaction](https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction): recoverable progress, retryable compensation and business-specific restoration.
