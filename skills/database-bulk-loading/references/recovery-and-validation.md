# Failure, restart, and validation

## Decode and verify records before scaling

Use a small representative corpus through the chosen loader: null, empty and omitted values;
delimiters, quotes and embedded newlines; non-ASCII text; precision/scale limits; and relevant
date/time offsets. Include a changed column order whose types still convert successfully. Check
stored values by stable business key against the declared transformations; counts alone can pass
after a column swap or lossy conversion. Compare checksums only after defining the same ordering,
null representation and normalization on both sides.

When rewriting statements or changing bulk batches, compare trigger-produced summaries, audit rows
and other required effects as well as the destination rows. Test one-row and proposed multirow
groups, repeated parent/business keys within a group, different keys, and the final short batch.
Keep transaction boundaries fixed when isolating grouping effects; counts can agree while a
single-row-only trigger silently loses a required effect.

Distinguish malformed file structure, type-conversion errors and domain/constraint failures.
Text staging can postpone type validation, but does not automatically repair malformed quoting
or prove where the next record starts. Do not recover an arbitrary malformed CSV record by
skipping one physical line. Stop or quarantine the affected input according to a bounded policy
when record boundaries cannot be established. Test rejection thresholds as well as isolated rejects.

## Chunk transaction contract

Chunk commits permit partial durable progress; use them only when the visibility/recovery contract
allows it. For whole-job atomic visibility, retain a feasible bounded transaction or load a staged
generation and publish it atomically through a boundary honored by every relevant reader. Include
concurrent writes, publication failure and old-generation cleanup in that design; staging alone
is insufficient.

A restartable chunk commits these together:

1. target mutations or a staging partition;
2. deduplication/idempotency identity;
3. source checkpoint or high-water mark;
4. accepted/rejected counts needed for reconciliation.

Co-commit does not make a checkpoint valid after every failure. Inspect the table's persistence
in schema/runtime metadata, not its `staging` name. PostgreSQL 18 `UNLOGGED` data is truncated after
a crash or unclean shutdown and is not replicated to standbys; a logged checkpoint can survive
without the staged rows it describes. For disposable staging, retain a replayable source and
rebuild the staging generation with its staging-only checkpoint, deduplication and counts;
surviving claims must not suppress reconstruction of lost rows. Preserve evidence of already
published target effects. Otherwise use staging that survives the required failures, or advance
the durable completion checkpoint only with durable target promotion. A loader-process restart
alone does not test server-crash or failover recovery; exercise those paths in an isolated
environment when they belong to the contract.

When the checkpoint shares the destination transaction, advancing it separately creates a crash
gap. External broker/file checkpoints often cannot join that commit: persist a destination-side
chunk/source identity with the data, then acknowledge externally. A crash in between causes replay,
which must be deduplicated. Fence concurrent workers or use disjoint checkpoint ownership; a
high-water mark must not advance past uncommitted lower ranges. An offset alone is unsafe if source
order can change; use stable source identity and a versioned input snapshot.

For delimited files, physical lines and byte chunks are not necessarily records: quoted CSV
fields can contain newlines, and arbitrary byte boundaries can split encoded characters. Partition
and checkpoint at parser-confirmed record boundaries with the source version and decoding contract.
Resume only where the reader can reconstruct its parsing state; otherwise reparse the stable
source and deduplicate committed records. Verify a restart beside a quoted multiline field and
reject a replaced input rather than applying its old offsets to new contents.

Connection loss during commit means the outcome may be unknown, not necessarily rolled back.
Reconnect and reconcile the durable chunk identity before resuming. A missing record, even from
a fresh authoritative read, does not establish that the original attempt has finished. Reuse the
same atomic claim/data boundary so competing attempts cannot both apply, or establish that the
earlier attempt cannot still commit. A replica or old snapshot is not decisive absence evidence.
Capture rollback/cleanup failures without replacing the original error; close streams/statements and return pooled
connections only after transaction state is resolved or the connection is discarded. Do not
commit or reset autocommit behind a framework transaction manager.

## Partial errors

Inject one bad row in the middle of a chunk and observe:

- whether processing continues;
- update-count array contents;
- whether the transaction is aborted or remains committable;
- warning/reject visibility;
- rollback result;
- retry behavior for already accepted rows.

Do this with the exact driver and engine configuration. Driver continuation behavior and engine
transaction state are independent layers.

JDBC counts describe statement execution, not committed source rows. A nonnegative value is an
update count, `SUCCESS_NO_INFO` means success with an unknown count, and `EXECUTE_FAILED` denotes
failure when the driver continues. A shorter array can describe only the successful prefix.
Never sum sentinel values or treat an unreported suffix as committed. With `executeLargeBatch`,
read `getLargeUpdateCounts`; correlate results with the submitted batch and retain the exception
chain. Rewrites and upserts can prevent exact source-row accounting from JDBC counts alone.

## Upsert and deduplication

State the conflict key and concurrent-writer rule. PostgreSQL `ON CONFLICT`, MySQL `ON DUPLICATE KEY
UPDATE`, and SQL Server approaches do not select conflicts or lock identically. Avoid no-op updates:
they can create new row versions, fire triggers, generate log/WAL, and increase bloat. Suppress them
only when doing so preserves the required audit, trigger and source-version effects.

Test two sessions racing on the same key and a table with more than one unique constraint. If order
matters, encode and compare a source sequence/version; arrival order is not a correctness rule.

## Completion assertions

At minimum reconcile:

- source, accepted, rejected, warning, duplicate, inserted, updated, and unchanged counts;
- null/type/range/domain constraints, field mapping and representative values or canonical checksums;
- generated keys, sequence/identity state for subsequent application writes, and source-to-target identity;
- statistics freshness and representative executed plans;
- replica/CDC convergence and lag recovery;
- final configuration, triggers, constraints, indexes, and durability settings, including validation
  of previously unchecked rows and constraint trust where the engine tracks it.

Define mutually exclusive row dispositions (for example inserted/updated/unchanged/rejected)
and count warnings separately: one row may produce multiple warnings and still be accepted.
Document upsert affected-row semantics and deduplication before writing a reconciliation equation.
Include a lost commit acknowledgment and overlapping-worker replay in interruption scenarios.

When implementing or validating restart behavior, reuse sufficient existing checks or run an
interruption test at chunk boundaries and inside a chunk, then restart twice. The second restart
should preserve the same final state and repeat no protected effects under the declared contract.

## Source

- [RFC 4180 CSV description](https://www.rfc-editor.org/rfc/rfc4180)
  — quoted delimiters/newlines and format variation; informational, not a universal loader dialect.
- [JDBC BatchUpdateException contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.sql/java/sql/BatchUpdateException.html)
  — continuation, sentinel counts and large-batch counts; verify the actual driver's behavior.
- [PostgreSQL unique-index checks](https://www.postgresql.org/docs/17/index-unique-checks.html)
  — a concrete engine's wait/recheck behavior for conflicting in-flight claims; verify the chosen
  engine and transaction boundary rather than inferring completion from a missing row.
- [PostgreSQL 18 table persistence](https://www.postgresql.org/docs/18/sql-createtable.html)
  — unlogged data loss after a crash/unclean shutdown and absence from standby replication.
