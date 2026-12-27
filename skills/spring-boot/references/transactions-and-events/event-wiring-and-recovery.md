# Choose event timing and recovery

| Required behavior                                                                                | Small starting point                                                                              | What changes the choice                                                                                                                       |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| One required collaborator must succeed or fail with the command                                  | Call it directly inside the application's transaction                                             | Independent consumers can justify a synchronous application event; inspect any custom multicaster before assuming the same thread/transaction |
| An independent local hint should run only after successful commit; loss on restart is acceptable | `ApplicationEventPublisher` and `@TransactionalEventListener`                                     | If listener latency must leave the request path, consider bounded async execution and its failure policy                                      |
| A local database projection is updated after commit                                              | The listener's own effective transaction, if eventual repair/loss policy permits this arrangement | If the projection must survive interruption, retain intent atomically and operate recovery                                                    |
| Work must resume after a crash                                                                   | The existing outbox or a deliberately selected persistent registry                                | New stores, providers or replicas require additional atomicity, identity and recovery evidence                                                |

## Trace one publication

- Inspect actual publisher transaction, manager, event type, listener registration, condition,
  phase, fallback, executor and failure channel. A listener on a nested scope can be bound
  to a different physical transaction from the business outcome.
- Choose an immutable snapshot for facts at publication time. An ID and reload observes
  later state. Test an update and deletion between publication and consumption.
  NEVER hand a managed aggregate or open request to another thread.
- Verify unchanged behavior with no transaction. Transaction-bound listeners normally
  skip such publications. `fallbackExecution` changes that contract. Verify successful
  completion, rollback and the absence of unintended delivery in each phase.
- A synchronous failure before commit can affect the business unit. After completion,
  independent writes need a new effective transaction. An async failure needs its own
  reporting and recovery path. Do not equate callback submission with execution.

Under Framework 7.0.9's standard transaction listener factory, a post-completion listener
with `@Transactional` must declare REQUIRES_NEW or NOT_SUPPORTED; other propagation modes
are rejected when the listener is registered. Check class-level annotations too. That
release exempts BEFORE_COMMIT from this check. NOT_SUPPORTED creates no transaction for
a database unit; it is not a substitute for the independent transactional write above.
Distinguish a context startup failure from a registered callback that fails at runtime.
[Version-matched listener restriction](https://github.com/spring-projects/spring-framework/blob/v7.0.9/spring-tx/src/main/java/org/springframework/transaction/annotation/RestrictedTransactionalEventListenerFactory.java).

Do not rely on REQUIRED in the completed resource context. To distinguish synchronous
AFTER_COMMIT from BEFORE_COMMIT, look for a newly inserted row from an independent
READ_COMMITTED transaction **inside the callback**, then verify the listener write survives
completion. A delayed worker might see that row even if scheduled before commit. For
async execution, trace task submission at the listener boundary separately from execution.
[Transaction-bound listener API](https://docs.spring.io/spring-framework/docs/7.0.9/javadoc-api/org/springframework/transaction/event/TransactionalEventListener.html).

## When an effect must survive interruption

Commit the outbox or publication record with the business row, then verify both disappear
on rollback. Force failure after commit, restart with pending work, replay a duplicate and
check exactly which effect becomes visible. Coordinate two consumers if multi-replica
exclusion is promised. A provider can accept a request before local progress is recorded.
Use stable operation identity and provider reconciliation for this window.

Define bounded attempts, backoff, exhausted-record owner, oldest-pending alert, compatibility
of stored payloads and cleanup. Separate orderly restart evidence from process-kill evidence.

## Only for a selected Spring Modulith registry

Use this path when a compatible registry already exists or persistent local listener
tracking is the chosen solution. `@ApplicationModuleListener` composes async execution,
transaction-bound delivery and REQUIRES_NEW, but durable tracking also requires a persistent
registry and an operated recovery policy. Keep async enablement and the executor explicit.
[Annotation source, 2.1.1](https://github.com/spring-projects/spring-modulith/blob/2.1.1/spring-modulith-events/spring-modulith-events-api/src/main/java/org/springframework/modulith/events/ApplicationModuleListener.java).

Verify these integration points before claiming recovery:

- The business row and listener publication share the publisher's committed transaction.

A rollback must leave neither. The JDBC starter must use the intended datasource/manager;
multiple-resource wiring needs its own test.

- Registration covers the intended listener. Modulith 2.1.1 selects transaction-bound
  listeners in the AFTER_COMMIT phase for publication tracking. The
  `spring.modulith.events.registry-trigger-annotation` setting further filters that set;
  it does not make BEFORE_COMMIT, AFTER_ROLLBACK or AFTER_COMPLETION listeners eligible.
  Check the actual phase as well as the annotation before promising replay. Adding a starter
  can affect other eligible listeners.

- Stored event data remains deserializable and its listener ID remains resolvable across
  deployment. Preserve explicit IDs or plan migration of pending records; renaming a method
  can change the default listener identity. Payloads should not contain credentials or
  unnecessary private data.
- Inspect publication state before replaying. In Modulith 2.x, failure, processing and
  completion are distinct. A live slow handler is not necessarily abandoned work. Configure
  staleness/replay with processing bounds and multiple replicas in mind.
- Choose one recovery owner and bounded attempts/concurrency. Startup replay is opt-in and
  can overlap live work in another instance. An explicit administrative retry and a
  production recovery scheduler have different ownership and operational requirements.
- Retention and completion mode must allow the required inspection/reconciliation. Updating
  completed entries retains them; plan supported cleanup rather than letting the table grow
  indefinitely or deleting unfinished work.

[Registry lifecycle and persistence](https://docs.spring.io/spring-modulith/reference/events.html),
[2.1.1 listener selection](https://github.com/spring-projects/spring-modulith/blob/2.1.1/spring-modulith-events/spring-modulith-events-core/src/main/java/org/springframework/modulith/events/support/PersistentApplicationEventMulticaster.java),
[configuration properties](https://docs.spring.io/spring-modulith/reference/appendix.html#appendix.configuration-properties).

For a 2.1.1 retry, `FailedEventPublications.resubmit(ResubmissionOptions)` uses the supplied
batch size, minimum age, filter and max in-flight settings. Choose these from the recovery
workload; defaults do not bound in-flight work. If the application needs a retry cutoff,
add an event filter/attempt budget and an owner for exhausted or incompatible records.
A batch size controls database fetch size, not a universal total-attempt limit.
[Resubmission options source](https://github.com/spring-projects/spring-modulith/blob/2.1.1/spring-modulith-events/spring-modulith-events-api/src/main/java/org/springframework/modulith/events/ResubmissionOptions.java).
