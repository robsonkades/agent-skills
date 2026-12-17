# Projections, Evolution and Erasure

The write side of event sourcing is the easy half. These are the three problems that decide
whether the system is still pleasant in year three.

## Projections

A projection folds the event stream into a shape a query can use: a SQL table, a search index,
a cache, a report. Its state should be rebuildable from the declared event/snapshot horizon.
External effects triggered while projecting are not disposable: rebuild mode must suppress or
deduplicate them, and irreversible notifications generally belong to a separate integration
consumer rather than the read-model fold.

### Position tracking and idempotency

A transactional SQL projection can record its checkpoint with its data. Other sinks require
equivalent idempotent/versioned writes and crash recovery; a search index cannot normally
join a separate SQL checkpoint transaction.

**Example protocol: conditionally advance position with the fold in one transaction.**
Partial Java 21/Spring snippet for one ordered feed and a preinitialized checkpoint row.
`previousPosition` is the preceding feed cursor, not necessarily `position - 1` or the
aggregate's prior revision. `RetryProjectionAdvance` is an application runtime exception;
the subscription must retry without acknowledging a failed delivery. `PROJECTION_NAME`
identifies this fold generation and feed domain, and `balances` writes only that generation's
data. Position parameters preserve the provider's complete cursor, encoded without losing
components; the SQL below uses equality, not arithmetic on that cursor.

```java
@Transactional
public void handle(RecordedEvent recorded) {
    // A duplicate, missing predecessor, or competing worker can all make this fail.
    if (positions.advance(PROJECTION_NAME, recorded.position(), recorded.previousPosition()) == 0) {
        throw new RetryProjectionAdvance();
    }
    switch (recorded.event()) {
        case AccountEvent.FundsDeposited e -> balances.add(e.accountId(), e.amount());
        case AccountEvent.FundsWithdrawn e -> balances.subtract(e.accountId(), e.amount());
        case AccountEvent.AccountOpened e  -> balances.create(e.accountId(), Money.zero());
        case AccountEvent.AccountFrozen e  -> balances.markFrozen(e.accountId());
    }
}
```

```sql
-- positions.advance(...)
UPDATE projection_position SET position = :new
WHERE name = :name AND position = :expected
```

Before acknowledging a failed advance as a duplicate, verify from committed state that
this feed event is already covered by the checkpoint. Otherwise retain/retry it and recover
the missing predecessor; do not skip ahead. Avoid an infinite retry loop for known duplicates:
classify them in the subscription adapter. A missing checkpoint row is initialization failure.
Verify rollback on fold failure and acknowledge only after successful transaction commit.

This works only when position and projected rows commit in the same database transaction (or
one equivalent atomic sink operation). The check and claim are one atomic statement. The
obvious-looking alternative —
`if (recorded.position() <= positions.lastProcessed(name)) return;` followed by a write — is a
check-then-act, and two workers (a rolling deploy overlap, a consumer-group rebalance, a
manual catch-up) both read the same watermark and both apply `balance = balance + amount`.
`@Transactional` does not prevent it under read-committed. This is exactly the shape
[Idempotency](../idempotency/guide.md) forbids.

**A watermark must cover a complete committed prefix of the relevant feed.** Numeric gaps
from filtering, aborted writes or reserved offsets can be legitimate. A store that assigns a
position at insert but makes rows visible in commit order — a `bigserial` or `IDENTITY`
column — can commit position 100 before 99. A projection that has recorded 100 will never
see 99, and the balance is permanently wrong in a way that a rebuild silently corrects,
producing two different numbers for the same account. Either use a subscription API that
guarantees ordered resumable committed delivery, or use a commit-order-safe CDC/publication
protocol. A homemade low-water mark needs complete visibility of in-flight writers and is
not established by polling `MAX(id)`. **Establish which one your store gives you before
writing the first projection.**

The remaining rule is unchanged and still load-bearing: **the position and the data are
written in one transaction.** Written separately, a crash between them either loses an event
or double-applies one — the dual-write problem an outbox solves, in a different place
([Transactions and sagas](../distributed-transactions-and-sagas/guide.md)).

Design for redelivery/replay according to the subscription contract. Reconnects and rebuilds
commonly re-read events; even an exactly-once broker boundary does not automatically include
the projection database ([Delivery semantics](../delivery-semantics/guide.md)).

### Ordering

A noncommutative fold needs its declared ordering domain. Simple additive totals may commute,
but initialization, state transitions and business invariants often do not. Event stores normally
provide stream order; a global cross-stream order exists only if the selected store exposes
and preserves one. Depending on it couples the projection to that sequencing contract.

**The checkpoint is per projection generation and ordering domain.** Bind it to the feed,
including filters that determine which events the fold must cover. A totally ordered
catch-up subscription has one cursor, which need not be a number: KurrentDB's `$all` API
uses a `Position` with commit and prepare components. Preserve the native cursor and use the
provider's ordering and resume contract; do not invent numeric comparisons or discard components.
From a partitioned broker keep a cursor _per partition_; a single `lastProcessed` over a
partitioned feed silently discards every event
whose offset is below the highest seen on another partition. From a per-stream subscription it
is one per stream.

Distinguish the initial subscription marker from a saved checkpoint. KurrentDB Java 1.2
subscriptions resume after the supplied position; a numeric zero is not generally a marker
before the first event. Use the documented beginning marker, or a validated snapshot/bootstrap
cursor whose covered prefix is already represented in this generation's data.

Where projections are fed through a partitioned broker, partition by the aggregate id so one
stream's events stay ordered, keep a position per partition, and accept that cross-aggregate
order is not guaranteed ([Message ordering](../message-ordering-and-partitioning/guide.md)).

### Rebuilds

A projection you cannot rebuild is a schema you cannot migrate. The rebuild is not an
emergency procedure; it is the normal way a projection changes shape.

```text
1. Create the new projection generation with isolated data and checkpoints at the feed's start.
2. Replay history into it. The old projection keeps serving reads.
3. When the new one catches up to the live position, switch reads over.
4. Delete the old one once the switch is proven.
```

This is a blue/green deployment for derived data. A new query shape can be built by replay
when retained facts contain the information it needs; replay cannot supply absent history.

Use a distinct generation key or separate schema/tables for both its data and checkpoints.
Reusing an old checkpoint with empty new tables skips history; sharing target rows while old
and new folds run can mix incompatible state. Changing the feed filter can also expose earlier
events that the old checkpoint never covered; replay or prove an explicit compatible migration
before reusing it.

“Catches up” needs a race-free protocol: capture a high-water position, consume through it,
continue tailing while routing switches, then atomically publish the active projection version.
Keep the old view until correctness and rollback are established. Compare equivalent results
at the same covered position when semantics are unchanged. For a new query or a corrected
fold, state the expected differences and check independent domain invariants and curated
historical cases; an old buggy projection is not the oracle. Counts or matching checkpoints
alone do not validate balances, joins or event coverage. Rebuild consumers must not re-emit
emails, integration events or other historical side effects.

**Measure the replay against production volume, and keep measuring.** Rebuild time grows with
history and is the metric that quietly turns event sourcing from an asset into a liability.
When it exceeds the acceptable window:

- parallelise by aggregate id — projections that fold per-aggregate state partition cleanly;
- fold from snapshots where the projection tolerates it;
- archive older events if replay tooling still reads that prefix in the required order;
  a carry-forward event can accelerate current-state loads only if it contains all required
  state, and does not replace historical detail needed by arbitrary projections;
- reconsider whether that aggregate should have been event-sourced.

Archiving accessible history differs from deleting it. Deleting a prefix makes retained
checkpoints/carry-forward facts authoritative for whatever information they preserve;
name the changed replay/audit contract. A balance snapshot cannot reconstruct past transactions.

### Restoring the authoritative log

If the log is intact and only a derived view was lost, rebuild that view in a new generation.
If recovery restores the event store to an older point, first establish the recovered committed
prefix and any missing acknowledged writes. The remaining snapshots, command indexes, read models
and consumer checkpoints may describe history no longer present. An apparently newer checkpoint
is not evidence that the restored source contains its effects.

Within the authorized recovery plan:

- Keep writers and effect-producing consumers from mixing old and recovered authority until the
  recovery boundary is established. Follow the deployed store's supported backup/restore
  procedure; a collection of copied event files is not automatically a consistent backup.
- Verify that saved cursors and snapshots belong to the recovered history, not merely the same
  endpoint/stream name. Restore aligned data/checkpoints or rebuild derived generations from
  their documented start. Resetting a cursor against already-populated rows can double-apply
  non-idempotent folds; retaining an ahead cursor can omit recovered/new work.
- Reconcile acknowledged commands and external effects against the recovered log before
  accepting retries or replaying integrations. A missing dedup record does not prove a payment
  or notification never happened. Do not fabricate replacement events from a lossy projection;
  recover authoritative records or explicitly account for loss and repair with domain owners.
- For recovery readiness, exercise the mismatch in an isolated drill: source backup older than a read model,
  snapshot or dedup index, with an external effect already applied. Check the supported recovery
  objective, absence of duplicate effects and handling of missing facts; use the results to define
  reopening criteria, reusing applicable evidence during an incident.

These are application consistency checks derived from source authority and cursor semantics,
not guarantees supplied by event sourcing. For example, KurrentDB 25's restore procedure requires
a stopped node and coordinated database/checkpoint files; match the actual server version.

### Read-your-own-writes

The user saves, is redirected, and their change is not there yet. This is the most common
production complaint about event-sourced systems and it is a design decision, not a bug.

| Mitigation                                                               | Cost                                                                                                  | Use when                                                      |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Return the new state in the command's response                           | The write handler must now produce the read shape; **does not survive a redirect or a second device** | A screen that can render from the response and never re-reads |
| Read from the write model (replay the stream) for the affected aggregate | A stream read per request                                                                             | Detail screens right after a write                            |
| Block until the projection reaches the written position                  | Latency, a timeout and a fallback; needs a comparable position and a read path that includes it       | A redirect to a list the user expects to be current           |
| Client-side optimistic update                                            | Client complexity; divergence if the command failed                                                   | Rich clients that already model pending state                 |
| Accept the staleness and show it                                         | Freshness indicators and a policy for excessive lag                                                   | Dashboards/reports whose contract permits stale results       |

Two traps in that table:

- The first row is not read-your-own-writes — it is one screen not needing a read. The moment
  the flow is POST-redirect-GET, the response is discarded and the problem returns.
- The third row needs the append to return a position **in the coordinate system the projection
  tracks**. The stream version from an append is per stream; a projection's position is global
  or per partition. They are different coordinate systems. Send a session consistency token
  to a reader/coordinator capable of comparing it; sticky routing is only one implementation
  ([Consistency models](../consistency-models/guide.md)).

The barrier must cover the **actual read**. A committed checkpoint on the projection writer
does not prove an asynchronous read replica, cache or already-open database snapshot contains
the same data. Serve from a generation and storage path known to include the required position,
with a suitable read snapshot; revalidate after routing, failover or generation changes. If the
deadline expires, use the declared fallback or fail the strict read, rather than silently
returning stale data. Replica and snapshot mechanisms belong to [Consistency models](../consistency-models/guide.md).

Choose per screen. Applying one answer everywhere produces either needless latency or a
confusing UI.

## Event evolution

Events are normally immutable for their declared retention/replay horizon; requirements are
not. Every stored shape remains a reader/upcaster/migration obligation until it is verifiably
outside that horizon.

### The changes, from cheapest to worst

**Make a format-compatible additive change.** Optional/defaulted fields are often cheapest,
but behavior depends on JSON binding, Avro writer/reader schemas or Protobuf semantics. Test
archived bytes in every supported compatibility direction. Avoid Java native serialization
for long-lived events because class evolution, security and cross-language constraints are
poor fits (`jvm-platform` (Serialization), [Schema evolution](../schema-evolution-and-compatibility/guide.md)).

**Remove a field.** Stop reading it; leave it in the stored payload. It is part of history.

**Rename or restructure — upcast on read.** A function from the stored shape to the current
one, applied as events are loaded. The write model and projections only ever see the current
shape.

```text
Pseudocode: FundsWithdrawn v1 -> v2
require accountId, timestamp and amountInCents with their declared types
parse amountInCents exactly; reject overflow, fractional or coercible string values
look up currency in a versioned, immutable migration mapping for this historical account
if no proven mapping exists: stop/quarantine with a repair record; do not default to EUR
construct v2 Money from exact cents and the proven currency
preserve event identity, ordering and provenance
```

An upcaster cannot recover a currency that history never recorded. A documented historical
single-currency invariant or immutable reference mapping can supply it; today's mutable
account settings cannot prove yesterday's value. Unresolved meaning needs explicit repair,
not a convenient default. Do not silently advance a dependent projection past that event.

Upcasters accumulate. Keep them in one place per event type, keep them pure, and test them
against real archived payloads rather than freshly serialised ones.

**Split or merge event types — a new type alongside the old.** Write the new type going
forward; keep an old reader/upcaster for the supported horizon, or migrate with an explicit
cutoff. Dual publication needs deduplication and decommission evidence.

**Copy-and-replace the stream.** The last resort: read the old stream, write a new one with
transformed events, switch over, archive or destroy the original according to policy. It is
high-risk because identities, positions, store-assigned timestamps, signatures and downstream copies
may change. Require an explicit reason (defect, privacy obligation or bounded migration), mapping/audit record,
downstream rebuild plan, rollback point and retention decision.

Before the first copied append, inspect active subscription names/filters and follow their handlers
through any outbox or relay to external effects. A `$all` or event-type subscriber can receive copied
history as new log records even when the rebuilding projector has notifications disabled. Establish
enforced exclusion or original-effect deduplication covering the copied history; a temporary pause
only postpones delivery. Preserve the protection across restart and cut-over, without moving a
checkpoint past unrelated unprocessed live events. In an isolated drill, copy an already-effected
historical event, restart the relay, then append a genuine new command's event: the historical effect
must not repeat and the new effect must still follow its delivery contract. A separate, authorized
historical correction may require compensating effects; replay alone does not authorize them.

Keep source identity and required original recorded/effective times in the migration mapping or
envelope, separately from the destination cursor and append timestamp. KurrentDB's documented
live migration changes native positions and creation timestamps; reusing them as original history
changes temporal answers. Validate checkpoint translation and a historical cutoff query against
the declared temporal semantics before switching readers.

Establish write authority during replacement: quiesce and account for all in-flight appends,
or use a store-enforced fence/equivalent protocol that prevents obsolete writers committing to
the retired stream. A route flip or caller timeout does not settle an earlier append. Reconcile
the final committed prefix and retained command identities into the replacement before making
it authoritative; include any tail captured while copying. If writes are accepted there,
rollback must preserve or reconcile those new facts before restoring old authority. An old
backup or pointer reversal alone is insufficient. Test late completion, restart and rollback
within the existing migration authority and recovery budget.

### What to do about it in advance

- Give every payload an unambiguous schema identity/version, in the envelope or registry. Do
  not infer shape from deployment date.
- Keep payloads explicit and evolution-friendly. Nesting is acceptable for a stable value
  boundary, but replacing a deep shared structure is harder to upcast.
- Store the raw payload as written. If the store keeps only deserialised objects, upcasting
  has nothing to work from.
- Keep archived payload samples as test fixtures. They are the only real evidence that an
  upcaster works.

## Erasure and personal data

A legal erasure obligation and an immutable log are in direct conflict, and the conflict must
be resolved before the first event is written, not when the first request arrives.

**Cryptographic deletion** is one possible control: personal data is encrypted with a key held
outside the event store, and erasure destroys every usable key copy. Whether this satisfies a
specific legal obligation is a legal/privacy decision. The event remains ordered/countable
while protected fields become computationally inaccessible under the encryption and key-
destruction assumptions.

```text
Event payload:  { accountId: "1234",
                  holderRef: "subject-9f2a",
                  holderData: <ciphertext> }

Key store:      subject-9f2a → encryption key  ← all usable copies are in scope
```

This can preserve sequence and replay for folds that do not need the erased fields;
it does not automatically preserve every audit query or establish tamper evidence.

**What it does not do, and this is the part that gets systems into trouble: destroying every
usable key copy may render event ciphertext inaccessible, but it does not erase other copies.**
The live projection may already have persisted
the name and the email in clear text, because that is what it was built to do. So did the
search index, the cache, the snapshots, the logs, and every downstream consumer. Delete the
key, declare compliance, and the personal data is still queryable through the UI.

Cryptographic deletion addresses the event ciphertext only if no usable key copy remains; it
addresses the data subject only if derived stores no longer hold plaintext.
Enumerate every derived copy before adopting it, and make erasure a fan-out across all of
them — projections, snapshots, indexes, caches, logs, downstream services.

The rest of what must be decided up front:

- **Key backups and replicas are inside the erasure boundary.** A restored usable key can
  undo the intended deletion. A tombstone prevents restoration only if every restore/access
  path enforces it; it does not itself destroy backed-up key material. Verify key wrapping,
  replicas, backups and restore procedures against the declared deletion contract.
- Key management becomes a durability-critical system. Lose a key by accident and you have
  erased a subject you did not mean to.
- Projections must tolerate unreadable fields on rebuild, after erasure. A rebuild that throws
  on a shredded payload is a rebuild you cannot run.
- Choose erasure/key granularity deliberately. Events involving multiple people may need
  separate encrypted payloads, fields or segregated records; a shared key can erase too
  much, while another key/copy may retain the same person's data. Evaluate the actual mapping.

**The simpler alternative worth considering first:** keep personal data out of events
where feasible. Events reference an identifier; personal fields live in a separately managed
store. This simplifies deletion but identifiers and other linkable facts may still be personal
data. A single `DELETE` does not remove backups, derived copies or downstream data. Decide
retention and erasure obligations with the relevant owners; GDPR Article 17 includes
conditions and exceptions, not an unconditional technical deletion recipe.

## Sources for projection recovery and visibility

- [Martin Fowler: Event Sourcing, external updates](https://martinfowler.com/eaaDev/EventSourcing.html) — replay and live processing need distinct external-update behavior.
- [KurrentDB live migration](https://docs.kurrent.io/cloud/guides/migration) — replication changes native timestamps/positions and requires subscription checkpoint handling; match the deployed migration mechanism.
- [KurrentDB 25 backup and restore](https://docs.kurrent.io/server/v25.0/operations/backup) — store-specific backup components and restore prerequisites; application-state alignment remains an application obligation.
- [KurrentDB Java 1.2 catch-up subscriptions](https://docs.kurrent.io/clients/java/v1.2/subscriptions) — complete positions, beginning markers and exclusive resume semantics.
- [PostgreSQL 18 transaction isolation](https://www.postgresql.org/docs/18/transaction-iso.html) — a repeatable-read snapshot does not advance when another transaction commits; verify the actual database and isolation level.
