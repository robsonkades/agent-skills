# Designing an event

## Naming

`<Entity><PastTenseVerb>` in the **producer's** vocabulary: `OrderPlaced`, `PaymentCaptured`,
`ShipmentDispatched`.

Inspect the meaning behind these names:

- `ShipOrder` — imperative. It is a command; see `references/event-driven-architecture/choosing-the-style.md`.
- `OrderSaved`, `CustomerRowUpdated` — often the persistence mechanism, not the business fact. A consumer
  cannot tell an address correction from a cancellation, so every consumer reacts to every
  write and then filters. Storage-change notifications can still be an intentional CDC contract;
  do not rename them into domain facts they do not establish.
- `OrderReadyForShipping` — valid when the publisher owns and records that readiness policy.
  It couples domains when another producer embeds shipping's private rules solely to trigger
  the consumer. Decide from authority and semantics rather than rejecting the name alone.

## Envelope and payload

Keep identity and routing metadata separate from the domain payload, so a consumer can
deduplicate, order and route without parsing the body:

```java
record EventEnvelope<T>(
        String eventId,        // globally unique occurrence identity
        URI source,            // publisher/domain identity
        String type,           // stable semantic type, e.g. "OrderPlaced"
        URI dataSchema,
        String subject,        // domain subject; not automatically the broker key
        String partitionKey,   // explicit ordering/placement scope
        Instant occurredAt,    // domain occurrence time when known
        String causationId,
        String correlationId,
        String traceparent,
        T payload) {}
```

This is a domain-oriented example, not a replacement for a standard envelope. CloudEvents
defines interoperable core attributes such as `id`, `source`, `specversion`, `type`, optional
`subject`, `time` and `dataschema`; broker partition key and trace propagation remain binding-
specific. Define nullability, size and trust for every extension. CloudEvents occurrence
uniqueness is the pair `source` + `id`; the example's globally unique eventId is a stronger
application choice. State the deduplication key explicitly. A Java record is only shallowly
immutable: T must be an immutable snapshot or serialized/copy-owned before asynchronous use.

`occurredAt` should represent domain occurrence time when the domain can know it. Preserve
separate observed/published/broker-append times: they diverge under backlog, retry and outbox
relay, and each answers a different question. Cross-host clocks need an uncertainty policy.

## Fat versus thin

|                            | **Thin** (id only)                                    | **Fat** (event-carried state)                  |
| -------------------------- | ----------------------------------------------------- | ---------------------------------------------- |
| Consumer needs             | May call/fetch if the notification lacks needed state | Usually no synchronous read for included state |
| Producer availability      | Back in the read path for every consumer              | Out of the path                                |
| Payload and retention cost | Minimal                                               | Grows with the data, for the whole retention   |
| Access control             | The read API can enforce it per consumer              | Every topic reader sees every field            |
| Schema surface             | Small                                                 | Every carried field is now a contract          |

**Read-back stampede is a failure mode of notification-only events.** If one publish reaches N
consumers and each immediately calls the producer for details, fan-out of N
becomes N synchronous reads landing at the moment the producer has just finished the work that
emitted them. Under a burst, or a backlog replay, it is a self-inflicted load spike against the
service whose availability the events were supposed to stop depending on.

The workable middle: carry the fields that define the fact and the ones most consumers need;
leave large blobs, rarely used detail, and anything with a stricter access policy behind a
fetch. Say which is which in the schema's documentation, because consumers cannot tell.

Choose delta versus resulting state from semantics. A delta preserves the business operation
and may compose/commute, but often requires complete ordered history and duplicate handling. A
state snapshot enables repair but must carry an authoritative version; otherwise an older
snapshot arriving late overwrites newer state. Some contracts carry both operation and resulting
versioned state. See [Message ordering](../message-ordering-and-partitioning/guide.md).

## The schema is a contract with consumers you cannot enumerate

Two properties that become especially important with retained asynchronous messages:

- **Consumer discovery is imperfect, not impossible.** Maintain owners, schema registrations,
  usage telemetry and deprecation acknowledgements, while assuming unknown/offline consumers
  may exist. A registry validates structural rules, not semantic dependence.
- **Choose compatibility directions from actual overlap.** Existing readers receiving new
  writes need forward compatibility; new/reset readers replaying old writes need backward
  compatibility. Their windows differ: deployed reader support versus oldest replayable
  data, including compacted current values, archives and DLQ recovery. A cold key's last
  value can retain an old schema indefinitely under compact-only cleanup; inspect the
  actual cleanup policy instead of deriving its age from a nominal retention duration.
  Choose the covered schema versions explicitly; a latest-version check does not establish
  compatibility with all retained history.
  Full/transitive compatibility, upcasters or a migration cutoff are alternative policies.
  The per-format rules belong to
  [Schema evolution](../schema-evolution-and-compatibility/guide.md).

Consequences to apply directly:

- Prefer additive compatible evolution, but exact legal changes are serialization-format and
  compatibility-mode specific. Defaults, nullability, enum handling, field-number reuse and
  validation changes all need old/new producer-consumer fixture tests.
- For a breaking change, choose a new type/topic, versioned transformation or explicit cutoff.
  If dual-publishing, keep logical occurrence identity/correlation and prevent subscribers to
  both forms from applying the business effect twice. A version number alone does not make
  changed meaning compatible.
- Retire using owner acknowledgements, consumption evidence and the archive/DLQ/replay policy;
  zero recent traffic does not prove that an offline consumer or recovery path is retired.
- A consumer rejecting unknown properties can break on an added field that newer readers
  accept. The Jackson default and Spring Boot's override are in [RPC and API contracts](../rpc-and-api-contracts/guide.md).

## Payload contents

- **Belongs in the event:** the entity id, the occurrence time, the fields that define the
  fact, and the authorized historical values needed to interpret it — the price charged, the tier applied,
  the address used. A consumer fetching them later gets today's values and computes a different
  answer for a past fact. This is the strongest argument for a fatter event.
- **Fetch instead:** large binaries, data owned by another service, and anything whose access
  policy is stricter than "everyone who can read this topic".
- **Do not publish without policy:** mutable derived state consumers may misread as current,
  secrets, or personal/regulatory data lacking purpose, access, retention and erasure design.
  Encryption does not solve broad reader authorization; immutable logs, replicas, DLQs and
  backups all extend deletion scope.

Historical truth is not authorization for a new action. Preserve past values when rebuilding
a historical view; separately apply the required current cancellation, eligibility, access
and retention contract before an external effect. An old `PaymentCaptured` remains a fact
after cancellation, but does not by itself authorize shipping now. Define whether replay
rebuilds projections or may reissue effects; enforce the latter at the action owner without
requiring a synchronous publisher fetch for every event.

With event-carried state transfer, **name the authority and the resync path** in the same
document as the schema: which service owns the current value, and how a consumer that missed a
window rebuilds — a read API, a snapshot event, or a compacted topic. Without it, consumers'
projections diverge and no one can say which is right.

Make the recovery contract checkable:

- **Snapshot-to-stream continuity.** Bind the snapshot to an authoritative revision or
  replay position for each relevant feed/partition, and define how changes during its capture
  are replayed or reconciled. A paginated scan followed by subscribing at the current tail can
  omit intervening updates. Prevent snapshot installation from overwriting newer live state;
  use a separately rebuilt projection and defined cutover, or an equivalent proven merge
  protocol. Retain deduplication and version checks across the overlap. A timestamp alone
  does not establish coverage; use the source/connector's supported snapshot protocol.
- **Compaction and deletion coverage.** A compacted topic can rebuild current per-key state
  only when keys, retained values and cleanup policy support that representation; compacting
  operation deltas does not preserve the complete operation history. Check `cleanup.policy`
  (`compact` versus `compact,delete`), tombstone retention and catch-up duration. A consumer
  can miss a deletion after its tombstone expires. Replaying retained records over an old
  projection can then retain deleted entities: rebuild into empty state with sufficient
  coverage, use an authoritative full replacement, or explicitly reconcile missing keys.
  Do not infer historical replay or a consistent cross-partition snapshot from compaction.

## Proving it

- A CI check that runs the registry's compatibility test for the target mode against the
  schema on the branch and the required historical versions. This checks structural evolution;
  semantic consumer fixtures remain necessary. Run it before merge, not before release.
- A consumer test that deserialises a **stored fixture of an old event** — a real serialised
  record, checked in — rather than one produced by the current schema. A round-trip test with
  today's classes on both ends proves nothing about the events already in the log.
- Contract tests for new-producer→old-consumer, old-producer→new-consumer and replayed archive
  combinations that actually occur; include unknown enums, omitted/default fields, maximum
  payload, duplicate/out-of-order versioned state and authorization redaction.
- Recovery cases: update and delete entities during snapshot capture, then assert the
  recovered projection at the declared replay boundary equals the authoritative state.
  Resume an old projection after a needed tombstone has expired; require a rebuild or
  reconciliation that removes the deleted entity rather than reporting successful catch-up.
- Compatibility case: retain an unchanged key in an older schema on a compact-only topic
  beyond the nominal retention setting, then test the new reader's real bootstrap path.
  Healthy recent traffic and a latest-schema check do not establish that this path works.

## Sources

- [CloudEvents 1.0.2](https://github.com/cloudevents/spec/blob/v1.0.2/cloudevents/spec.md): occurrence identity and envelope attributes.
- [Confluent schema evolution](https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html): reader/writer direction and transitive versus latest-version checks.
- [Kafka 4.1 compaction guarantees](https://kafka.apache.org/41/design/design/#compaction): retained per-key state and the conditions for observing tombstones.
- [Kafka 4.1 cleanup policy](https://kafka.apache.org/41/configuration/topic-configs/#cleanup.policy): compaction versus combined deletion and compaction.
- [Debezium PostgreSQL 3.3 snapshots](https://debezium.io/documentation/reference/3.3/connectors/postgresql.html#postgresql-snapshots): a concrete connector protocol linking snapshot capture to streaming position; inspect the deployed version and configuration.
