# Determine what commits

Trace the real entry bean, caller transaction, proxy mode, resource manager, writes,
escaping exception and observer of success. Identify the owner of physical completion
before adding annotations. Keep remote calls outside database transactions unless a
documented requirement justifies the lock duration and failure window.

## Mandatory routes

- For any database write, rollback, propagation, manager or phase question read
  [interception and rollback](interception-and-rollback.md).
- For publication, listening, async follow-up or recovery read
  [event wiring and recovery](event-wiring-and-recovery.md).
- For persistence-context behavior read JPA `references/jpa/guide.md`. For evidence of a
  real commit, rollback or listener phase read transaction tests `references/testing/transaction-observability.md`.

## Decide by the guarantee

- Required local effects must succeed together. Give the use case one effective transaction
  and verify every resource joins it. A transaction per repository call cannot do this.
- For a best-effort effect after success, distinguish callback timing from guaranteed delivery.
  For crash recovery persist intent with business state and require a replay owner.
- FORBIDDEN to promise atomicity across independent managers, assume async workers inherit
  the publisher's transaction or retry the business command to repair a follow-up.
- For reactive transactions, trace the Reactor context and transaction-aware publication
  through `TransactionalEventPublisher`. Stop applying imperative proxy and thread rules there.

Verify an independent read after success and after a forced later failure. Report who can
still roll back work when a nested call has returned. For a failure during completion,
distinguish known rollback from an uncertain result and require reconciliation before replay.
