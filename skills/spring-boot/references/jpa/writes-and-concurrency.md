# Enforce write semantics

For each command name the invariant, authorized rows, transaction owner and expected
outcome under two independent callers. Keep managed entities on one thread. Never rebuild
a partial detached entity and merge omitted fields as null.

## If the client supplies a version

For a conditional edit based on an earlier client read, carry `expectedVersion` (or an
HTTP `If-Match` value translated at the API boundary). After loading the authorized entity,
compare that expectation with its current version **before** applying the patch. Reloading
current state and relying only on `@Version` loses the client's older observation: its
write check guards a database race after this load, not the interval since the client's
original read. Never assign the received version into the managed `@Version` field.
Preserve the provider's version predicate and flush/commit failure handling for writes. Missing
preconditions and stale values need an explicit API policy; do not retry a stale human edit
automatically with a freshly loaded version. An unconditional business command may have a
different contract and need no client version.

An unchanged entity may have no write to check. With Hibernate **7.4.5**, assigning an
already-held note can produce no UPDATE, so a concurrent commit after the initial comparison
need not cause a conflict. If the contract also requires optimistic verification of unchanged
or read-only participants, request `LockModeType.OPTIMISTIC` on the authorized load or with
`EntityManager.lock` inside the transaction. Do not substitute `flush` or `save` as a universal
read-validation mechanism. This is not a blocking lock or a cross-row invariant protocol;
choose force-increment only when its additional version/invalidation semantics are required.
Retain the ordinary path when validation at the initial read is sufficient for a no-op.
Test a writer committing between that read and reader completion, with changed and unchanged
values, plus an uncontended case. [Hibernate optimistic lock modes](https://docs.hibernate.org/orm/7.4/javadocs/org/hibernate/LockMode.html#OPTIMISTIC).

## If concurrent work can violate an invariant

- A unique/check/FK constraint protects the database against all writers. An `exists`
  check can improve an error message but is not race protection; map only a recognized
  constraint violation to a business conflict, not every integrity error.
- A conditional update can reserve inventory with a predicate such as available >=
  requested and a checked affected-row count. Include version/tenant predicates when
  their contracts require them; distinguish missing, forbidden and conflicting states
  without disclosing unauthorized data.
- `@Version` protects participating entity updates against stale versions. It does not
  by itself serialize all rows involved in a cross-row invariant or protect bulk/native
  writes that omit the version predicate/increment. A child-only change need not advance
  its parent's version; inverse relationships are not automatically part of the parent's
  versioned state. If the conflict boundary is the aggregate, establish a common writer
  protocol, such as a justified force-increment/lock on the root. Do not impose root-wide
  conflicts on independent children. Test concurrent edits to different children under
  the shared invariant; hand off broader protocol design to enterprise-application-architecture (Offline concurrency).
  [Jakarta versioned state and lock modes](https://jakarta.ee/specifications/persistence/3.2/jakarta-persistence-spec-3.2.html).
- `@Lock(LockModeType.PESSIMISTIC_WRITE)` requests a persistence lock for the repository
  query. It needs an active transaction that covers the protected decision and update.
  Inspect emitted SQL and lock scope under the real dialect/isolation. JPA lock modes,
  query timeout hints and SQL Server hints are separate contracts.

For lock contention, bound waits and examine acquisition order, transaction duration,
deadlocks and cancellation. `jakarta.persistence.lock.timeout` is a portability request,
not proof every provider/driver honors a millisecond bound. SKIP LOCKED/READPAST/NOWAIT
may change fairness or which rows are observed; they are conditional queue semantics,
not interchangeable performance hints. A row lock alone does not prove exactly-once
outbox delivery, worker crash recovery or consumer idempotency.
[Spring Data locking](https://docs.spring.io/spring-data/jpa/reference/jpa/locking.html),
[Jakarta EntityManager locking contract](https://jakarta.ee/specifications/persistence/3.2/apidocs/jakarta.persistence/jakarta/persistence/EntityManager.html).

Retry only failures identified as transient/retryable under the operation's contract.
Start the next attempt in a fresh transaction, reread required state, bound the entire
deadline, and account for external effects and uncertain commit outcome. Do not keep
using a failed Hibernate session/transaction after a persistence exception as though
it were a clean retry context.

## Translate the failure at the boundary that can observe it

`save()` can queue work. A try/catch around it may miss an error raised by a later query,
explicit flush or transaction commit. With the usual Spring transaction proxy, commit
runs after the target method returns; a catch inside that method cannot catch that
commit failure. Handle it around the actual transaction owner, for example an outer
application adapter invoking a transactional collaborator or `TransactionTemplate`.
If that call joins an existing transaction, its return still does not prove commit.
Do not introduce `REQUIRES_NEW` merely to move the catch point; it changes atomicity.
[Spring 7.0.9 transaction interceptor](https://github.com/spring-projects/spring-framework/blob/v7.0.9/spring-tx/src/main/java/org/springframework/transaction/interceptor/TransactionAspectSupport.java),
[JPA transaction completion and translation](https://github.com/spring-projects/spring-framework/blob/v7.0.9/spring-orm/src/main/java/org/springframework/orm/jpa/JpaTransactionManager.java).

An intentional flush can expose an immediate constraint earlier, but also flushes other
pending work, does not commit and cannot force every deferred constraint to be checked.
For example, PostgreSQL deferred constraints can wait until commit.
[PostgreSQL constraint timing](https://www.postgresql.org/docs/18/sql-set-constraints.html).
After a failed write, leave/roll back the failed unit; do not swallow the exception and
return a success or keep writing inside a rollback-only transaction. Classify a specific
unique constraint using the actual provider/driver metadata and named schema contract,
not a substring of a localized SQL message or SQLState class alone. Constraint metadata
may be absent; preserve an unclassified failure instead of guessing the business rule.
[Hibernate 7.4.5 constraint metadata](https://github.com/hibernate/hibernate-orm/blob/7.4.5/hibernate-core/src/main/java/org/hibernate/exception/ConstraintViolationException.java).
Preserve the cause when translating, and keep SQL, values and driver diagnostics out of
public error details.
Unknown integrity/commit failures must retain their actual failure category.

Distinguish an application precondition rejected before mutation (missing ID or stale
client version) from a database conflict discovered at flush/commit. A shared business
exception can expose stable code and typed context for the former; provider/framework
exceptions for the latter still need the operation's conflict policy. Test both paths,
including transaction completion and a fresh read that the winning state survived.

## Only for bulk operations, batching or auditing

Choose entity changes when lifecycle callbacks, cascades, ordinary version checks and
auditing must run. Bulk JPQL/native DML can be appropriate for set-based work but bypasses
those paths. With `@Modifying`, decide whether pending changes must flush first and when
to clear/refresh affected managed state; clearing can discard unflushed changes and detach
unrelated entities. Include explicit version conditions/increments, timestamps or audit
records when the contract requires them. Check affected-row counts and database state
from a fresh context.

JDBC batching groups compatible DML statements; it is neither a bulk SQL statement nor
association batch fetching. Observe real executeBatch behavior and rows, not just formatted
SQL output. Hibernate identity generation prevents normal insert batching for identity
entities; sequence preallocation may help when a schema change is justified. Ordering
inserts/updates can increase grouping and alter lock order at CPU cost; test the workload.
For large sets, flush/clear in intentional chunks to bound managed memory, while recognizing
that flush/clear does **not** commit, shorten all database locks, or define restartability.
A commit-per-chunk design changes atomicity and requires recovery/idempotency decisions.

When auditing is required, configure `@EnableJpaAuditing`, the entity listener and the
selected `@CreatedDate`/`@LastModifiedDate` or actor fields. Supply `AuditorAware<T>` for
actor metadata with a clear HTTP-user, anonymous and background-job policy. Dates alone
do not require an auditor. Do not cast every security principal to a domain user or use
`isAuthenticated()` alone to identify a human; anonymous and system contexts need explicit
classification. Avoid retaining an actor in thread-local state across unrelated work.

Wire a controllable `Clock` into the **DateTimeProvider actually selected** by auditing
(for example via `dateTimeProviderRef`), not merely an unused bean. Test persisted dates
and actors after flush/clear, including a job with no request. Audit fields describe
creation/latest modification; they are not a full historical ledger. Bulk DML and external
writers require separate auditing provisions.
[Spring Data auditing](https://docs.spring.io/spring-data/jpa/reference/auditing.html).

Verify with two real persistence contexts, distinct transaction completion and an independent
read. Check rows affected, untouched fields, audit records and whether failed attempts left
partial effects. A successful single-threaded test cannot establish race safety.
