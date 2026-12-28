# Bounded writes and bulk loads

## Choose the transaction boundary first

Record target engine, source identity and version, tenant scope, immutable key,
eligible rows and bytes, current transaction duration, online traffic, write rate,
constraints, triggers, indexes, generated values, replication and recovery budget.
Measure throughput by phase, including parsing, transfer, engine work, commit and
publication. Separate driver batch size, transaction size and parallel workers.

**BAN** unbounded production bulk UPDATE or DELETE. If partial visibility violates
atomicity, use a proven bounded single transaction, a staged generation with atomic
publication or an agreed maintenance window. Never split a required all-or-none change
silently. Do not present this procedure as authorization to execute a mutation.

## Bound a purge, backfill or mass update

Specify the membership rule first. A maximum ID bounds traversal but cannot protect
against late inserts below the cursor, eligibility changes or out-of-order commits.
Define a frozen key set, writer bridge or reconciliation sweep for those cases.
Use a stable unique key and confirm the actual access path and lock reach.
For performance rewrites satisfy the root's plan gate before adapting SQL.

```text
Open a short transaction with lock and execution limits.
Lock this job's durable progress record and verify generation and ownership.
Select at most B eligible keys after last_key through high_key, in unique key order.
Lock those rows or preserve their versions for a conditional write.
If no keys remain, reconcile gaps before declaring this range done.
Update or delete only selected keys, repeating tenant, eligibility and version predicates.
Reconcile matched, changed, disappeared and conflicted keys plus required effects.
Advance only over completed work or durably recorded exceptions.
Commit data, claim identity, counters and progress together.
Release the connection before throttle delay. Stop on exhausted budgets.
```

- Use the engine's supported ordered selection and locking syntax. A row LIMIT alone
  can still scan or lock a large interval. Verify the selected-key plan, FK cascades,
  trigger work and secondary-index maintenance. Never advance past skipped rows.
- Assign parallel workers disjoint ownership or fence attempts. Restart after a lost
  response by locking and checking durable progress on the authoritative database.
  An unlocked missing marker cannot exclude an outstanding commit.
- Start with a small representative pilot. Vary one bound at a time. Measure rows/s,
  bytes/s, lock-hold p99, log bytes/row, memory, replica apply, errors and online
  latency. Select the smallest batch meeting the window with spare capacity.
  Pause on any budget breach. Confirm recovery before resuming.
- For deletes, estimate cleanup, version retention and space reuse separately.
  Confirm final membership, untouched tenants and original cutoff boundaries.
  Do not promise immediate disk reclamation following commit.

## Preserve ingestion semantics

Compare actual stored values by stable key. Exercise swapped columns of compatible
types, omitted versus null or empty fields, encoding, multiline records, time zones,
precision, malformed values, duplicate keys, conflicting writers and the last short
batch. Partition files only at parser-confirmed record boundaries. Bound input memory.

| Path                        | Must prove before switching                                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PostgreSQL COPY FROM        | Column order, CSV null policy, identity sequence readiness, constraints, triggers and RLS eligibility. A logged checkpoint cannot certify UNLOGGED staging survived a crash.                           |
| PostgreSQL rewritten upsert | Two rows targeting the same key in one ON CONFLICT DO UPDATE can fail. Test repeated keys across and within commands and changed statement-trigger counts.                                             |
| MySQL LOAD DATA             | Check warnings on the same session. LOCAL or IGNORE can downgrade errors. Restrict client file access. REPLACE can delete conflicting rows. Re-enabling foreign_key_checks cannot validate prior rows. |
| SQL Server Bulk Copy        | Verify explicit mappings, nulls/defaults, identity, CheckConstraints, FireTriggers, multirow trigger logic and constraint trust. Internal transactions can commit earlier batches independently.       |
| JDBC batches                | Confirm actual grouping, generated key associations, error continuation and transaction participation. Never sum failure or unknown-count sentinels.                                                   |

For each path preserve required application callbacks, ordering and audit effects.
Never bypass tenant policy or relax durability as a tuning default. Validate staged
data before publication. Keep a replayable source until durable promotion.

Inject one bad middle row, interruption before commit, lost acknowledgement and an
overlapping retry. Restart twice. Reconcile accepted, rejected, duplicate and changed
keys, warnings, side effects, constraints and subsequent generated IDs. Confirm normal
statistics, online plans, replication catch-up and restored settings before completion.

[PostgreSQL COPY](https://www.postgresql.org/docs/18/sql-copy.html) ·
[Upserts](https://www.postgresql.org/docs/17/sql-insert.html) ·
[LOAD DATA](https://dev.mysql.com/doc/refman/8.4/en/load-data.html) ·
[SQL Server bulk copy](https://learn.microsoft.com/en-us/sql/connect/jdbc/using-bulk-copy-with-the-jdbc-driver?view=sql-server-ver17)
