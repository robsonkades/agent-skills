# Blocking, deadlocks and queue claims

## Reconstruct the dependency

1. Correlate a slow trace with live session/request IDs, exact transaction boundaries,
   isolation, wait duration and affected resource. Run the matching engine probes.
   Capture the chain during the wait. A quiet session may still own a transaction.
2. Record each edge as waiter → requested mode/resource → owner and held mode.
   Include queued DDL, metadata, foreign-key checks, triggers, secondary indexes and
   advisory locks. Trace the head blocker and the statement that acquired its lock.
3. For a deadlock use the engine's actual cycle, statements and access order. PostgreSQL
   server detail, InnoDB deadlock report and SQL Server deadlock XML distinguish a
   cycle from a timeout. Victim selection cannot assign blame.
4. Compare transaction age with time doing SQL, waiting, streaming and performing
   external work. Match pool checkout and return. Confirm the actual locks or retained
   versions before attributing maintenance delay to an old transaction.

## Bound the transaction

- BAN unbounded transactions and HTTP, RPC, broker waits, user input, sleeps or retry
  backoff while holding database locks or connections. Prepare outside the transaction,
  recheck mutable preconditions inside it and commit before external delivery. If moving
  an existing effect breaks an invariant, stop and establish recovery semantics first.
- Acquire shared resources in one documented order across every competing path.
  For multiple keys use a stable order and the necessary lock mode up front. Verify
  actual acquisition with competing sessions. An ORDER BY on results alone cannot
  guarantee physical lock order. Include cascades and lock upgrades in the test.
- Reduce work and lock reach only after proving the cause. An index proposal still
  needs the full plan and write-cost gate. NEVER prescribe NOLOCK, weaker isolation,
  session termination or a larger lock timeout to hide contention.
- Set separate lock-wait, statement, transaction and caller deadlines with cleanup
  room. After a cancelled statement verify transaction and connection state.
  A timeout cannot establish rollback or failure to commit.

| Engine     | Distinguish before retry                                                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PostgreSQL | For 40001 or 40P01 roll back and recompute the whole operation from a fresh snapshot. Long snapshot holders can pin cleanup without blocking row writers.          |
| InnoDB     | Deadlock victims lose the transaction. A lock-wait timeout normally rolls back one statement. Check innodb_rollback_on_timeout and explicitly end the failed unit. |
| SQL Server | Inspect error 1205 versus lock timeout 1222, XACT_STATE(), XACT_ABORT and the transaction owner. End any remaining failed transaction before reuse.                |

Retry ONLY IF the entire operation is repeat-safe, with a fresh transaction,
bounded attempts, jitter, deadline and recorded exhaustion. Resolve ambiguous commits
through a durable operation identity and ownership check before replay. Do not retry
only the last SQL statement or duplicate external effects.

## Claim independent work without holding locks during delivery

Use skipping ONLY IF the workload tolerates out-of-order work, incomplete individual
reads and eventual retry. Verify the queue predicate, stable priority/id ordering,
eligible index path, tenant scope, fairness and reclaim policy. Reject skipping for
general reads, strict FIFO or a forward-only backfill checkpoint.

1. In a short transaction select at most the budgeted number of eligible rows and
   atomically mark ownership, claim generation and expiry. Return only successfully
   claimed IDs. Roll back the unit if ownership cannot be established.
2. Commit and release the connection before remote work. For a transactional outbox
   persist business change and event identity together. Dispatch separately.
3. Complete conditionally on ID, current claim generation and ownership. Handle zero
   affected rows as lost ownership. Reclaim expired work safely. Protect external
   effects with stable idempotency or destination-enforced fencing. A local lease
   cannot undo an already delivered effect.

| Engine     | Claim mechanism to verify                                                                                                                                                                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL | FOR UPDATE SKIP LOCKED on eligible rows inside the transaction, then update selected keys and RETURNING. Table-level locks can still wait.                                                                                                                |
| InnoDB     | Explicit transaction, locking SELECT with FOR UPDATE SKIP LOCKED, then conditional UPDATE before commit. Check next-key footprint and replication mode. Avoid statement-based replication for this shape.                                                 |
| SQL Server | Validate an atomic UPDATE with OUTPUT over a bounded ordered selection. Evaluate UPDLOCK and READPAST under the actual isolation/RCSI configuration. ROWLOCK cannot guarantee absence of escalation. READPAST skips row locks but can wait on page locks. |

With SQL Server READ COMMITTED and RCSI enabled, a versioned SELECT can read committed
versions instead of skipping locked work. Check READCOMMITTEDLOCK for a lock-based
read. Do not combine READCOMMITTEDLOCK and ROWLOCK on the same table reference.
Verify actual locks. Treat OUTPUT rows as provisional until commit succeeds.

## Prove the fix under contention

Hold the first eligible row in session A. Have B claim concurrently and observe the
wait or distinct claimed key in session C. Release A, verify eventual processing and
repeat with a crashed claimant, expired generation, stale completion and duplicate
delivery. Assert every eligible key eventually runs, no stale worker can complete
another claim and no protected effect repeats. Compare lock-wait tails, deadlocks,
retries, throughput, queue age and transaction duration.

[PostgreSQL lock order](https://www.postgresql.org/docs/18/explicit-locking.html) ·
[PostgreSQL skipping](https://www.postgresql.org/docs/18/sql-select.html) ·
[InnoDB locking reads](https://dev.mysql.com/doc/refman/8.4/en/innodb-locking-reads.html) ·
[InnoDB rollback scope](https://dev.mysql.com/doc/refman/8.4/en/innodb-error-handling.html) ·
[SQL Server hints](https://learn.microsoft.com/en-us/sql/t-sql/queries/hints-transact-sql-table?view=sql-server-ver16)
