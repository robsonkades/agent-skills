# Where ordering holds, and where it breaks

## The guarantee, stated per scope

| Scope             | What actually holds                                                  | What it requires                                                        | What it does not cover                                                             |
| ----------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **None**          | Nothing                                                              | —                                                                       | Everything                                                                         |
| **Per partition** | One broker offset/sequence orders accepted records in that partition | Stable log semantics and a consumer that respects that order            | Real-time producer action, other partitions, handler completion or sink visibility |
| **Per key**       | Key records share a partition/group and inherit its log order        | Canonical key bytes and mapping stable within an epoch                  | Mapping changes, independent producers' domain order, late side effects            |
| **Global log**    | One sequencer/consensus log assigns a total order                    | One serialization point and consumers/sinks that apply it appropriately | Automatically ordered parallel completion; external systems outside the log        |

Two requirements in that table that are usually assumed rather than checked:

- **The partitioner must agree across every producer.** A key is mapped by hashing its
  _serialised bytes_, so changing that serialisation (an id written as a number in one service
  and as a string in another) moves the key. Client libraries in different languages do not
  necessarily default to the same hash either — verify, do not assume.
- **One current assignee per partition is a consumer-group property.** `KafkaConsumer` group
  subscription uses exclusive partition assignment under either the classic or consumer group
  protocol. Independent groups can each read the same partition; assignment still does not
  fence an old owner's late effects.

Kafka 4.1 preview **share groups** have a different contract: `KafkaShareConsumer` allows
multiple members to consume one partition, so member count can exceed partition count and
ordered record delivery is not guaranteed. A stable key and a serial lane inside each process
do not serialize effects across those members. Share groups acknowledge individual records;
the completed-prefix offset commits below are `KafkaConsumer` mechanics, not a share-group
recipe. Append order still exists, but a required effect sequence needs its own enforcement
or a suitable consumer model. Check the actual API/group type before transferring these rules.

## The breakage catalogue

**1 — The missing key.** Can silently violate the assumed domain-key routing.

```java
producer.send(new ProducerRecord<>("orders", event));            // no key: partitioner places it
producer.send(new ProducerRecord<>("orders", order.id(), event)); // key: per-key ordering possible
```

With default unkeyed placement across multiple partitions, domain-key ordering is not ensured.
An explicit partition, single-partition topic or custom mapping changes that conclusion.
Inspect producer configuration and actual serialized routing, not just constructor arity.

**2 — Parallel dispatch inside the consumer.**

```java
for (var rec : records) executor.submit(() -> handle(rec));   // concurrent workers may reorder effects
```

Inspect the executor contract: a FIFO serial lane can preserve its admitted order when each
effect completes before the next task starts. Submission alone proves neither preservation
nor breakage. One ordering-preserving shape is a serial lane per key (usually many keys share a lane).
This partial snippet assumes non-null keys, nonempty workers, stable routing, FIFO submission
and one worker per lane. `handle` must finish its effect before returning; merely enqueueing
another asynchronous operation does not preserve completion order:

```java
// Here the consumer's declared key type is byte[] containing canonical, unchanged key bytes.
byte[] canonicalKey = rec.key();
int worker = Math.floorMod(java.util.Arrays.hashCode(canonicalKey), workers.length);
workers[worker].submit(() -> handle(rec));    // one slow key now blocks every key sharing it
```

Hash the logical key's value, not its object identity. Distinct `byte[]` instances with equal
contents inherit `Object.hashCode()` and may choose different lanes if `key.hashCode()` is
used. `Arrays.hashCode(byte[])` gives equal hashes for equal contents; a suitable immutable
value type such as `String` can use its own value hash. Keep canonicalization and worker
mapping stable, and do not mutate key bytes between routings. Hash collisions merely share
a serial lane; they do not require different keys to be equal. Test separate key objects with
equal values, holding the first effect open while admitting the second.

Offsets advance only through the completed prefix of **delivered records** per partition;
numeric offsets can have gaps. Use an explicit safe next-offset commit map and ownership epoch;
`Future.isDone()` includes failure/cancellation, not only success. A maximum completed offset
skips unfinished lower records on crash. Keyed lanes also need bounded
queues and cancellation/revocation semantics.

**3 — Retry by republish.**

```java
catch (TransientException e) { producer.send(new ProducerRecord<>("orders.retry", key, value)); }
```

The record goes to the back; later records for the same key are applied first. Three options,
and the bug is choosing one without noticing:

In-place retry must stop later records already returned by the same poll, not just future
fetches. `pause` does not cancel those records or in-flight handlers. Keep polling within
the membership budget; serialize seek/retry on the owning consumer thread, resume deliberately
and reconcile pause/ownership after rebalance ([Kafka consumers](../kafka-consumers-in-java/guide.md)).

| Option                                              | Ordering                                          | Cost                                                      |
| --------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------- |
| Blocking in-place retry                             | Preserved for the partition                       | Head-of-line blocking on the whole partition              |
| Pause the partition, seek back to the offset, retry | Preserved for the partition                       | Same blocking, but the consumer stays alive and polls     |
| Republish to a retry topic                          | Arrival order lost; sink order needs resequencing | Order-insensitive handlers or bounded sequence/gap repair |

**4 — The DLQ skip.**

```java
catch (Exception e) { dlq.send(rec); }   // and the loop continues to the next record
```

The next record for that key is applied to a state the skipped record never produced. The
result violates sequencing if the skipped transition is required. Where that requirement holds, park the key
or pause the partition instead ([Poison messages and DLQ](../poison-messages-and-dlq/guide.md)).

**5 — Rebalance overlap.** A handler can outlive ownership; the new owner resumes from the
committed offset while old work still completes. Revocation callbacks are best-effort during
crash/eviction and Kafka does not fence the external sink. Stop admission and request
cancellation, but do not assume cancellation stopped an effect already dispatched. Enforce
an ownership epoch/sequence at the sink or otherwise establish that late old-owner effects
cannot violate the required order. Keep repeat-safe replay as a separate requirement: dedup
by operation ID does not reject a distinct stale operation. Mechanics are
[Kafka consumers](../kafka-consumers-in-java/guide.md).

**6 — Producer in-flight retries.** Without producer idempotence, with several request batches
in flight and retries enabled, a failed/retried batch can land after a later success — reordering inside
the partition, at the producer, with no consumer involved. Prevent it by role: bound in-flight
requests per connection to one, or enable the idempotent producer, which preserves per-partition
order across retries within its in-flight window. Read your client's documented limit for that
window rather than copying a number.

That guarantee concerns the client's internal retry of an admitted send. An application
calling `send` again, or an outbox relay replaying the same event, makes a new send
invocation. For example, appending source versions `v2, v3` and then resending `v2` can produce
`v2, v3, v2` in one perfectly ordered partition. Producer idempotence does not deduplicate
that application resend or establish authoritative source order. A new producer session
does not restore the missing ordering protocol either. See the
[Kafka 4.1 producer contract](https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/producer/KafkaProducer.html).

First distinguish a caller's wait timeout from a terminal send failure: a timed
`Future.get` can expire while the send remains pending. Inspect the callback/Future and
the pinned client's exception/recovery contract; keep an unknown append outcome unknown
until authoritative evidence resolves it. Do not translate every timeout into "not sent".

Choose recovery from the required effect history:

- For predecessor-dependent transitions, retain the same logical event identity and source
  version. Gate dependent same-key admission while resolving the predecessor, or use
  authoritative sink sequencing with bounded gap repair. Deduplication alone cannot repair
  the order of two distinct operations; retries must not acquire a new business version.
- If all required effects commute, duplicate-safe atomic application may suffice without
  sequencing. Keep every required delta; a newer-version snapshot guard would discard some.
- For complete snapshots with deliberately skippable intermediate effects, the atomic
  newer-version guard can reject a late older resend; preserve equal-version conflict checks.
  If a compacted topic is the rebuild source, also check the retained-log counterexample in
  [Designing without ordering](designing-without-ordering.md#live-convergence-is-not-cold-rebuild-correctness).
- When source order is required, a concurrent outbox relay also needs per-key scheduling/
  recovery or sink resequencing. Inspect relay claims, retries and completion order rather
  than inferring order from outbox insertion alone.

Pass event identity/version, pending send evidence, later admitted events and the required
effect history to [Delivery semantics](../delivery-semantics/guide.md), [Idempotency](../idempotency/guide.md) or [Retries and backoff](../retries-and-backoff/guide.md) for the matching
recovery mechanism. If unavailable, retain the bounded ordering finding and specify the
missing outcome/recovery check; do not invent an outcome or retry policy.

**7 — Concurrent producers for one key.**

```java
CompletableFuture.runAsync(() -> producer.send(rec));   // enqueue order is now the scheduler's
```

Ordering is decided by arrival at the broker. Producing one key from several threads, or from
several instances does not establish domain order unless source sequencing constrains sends.
A consumer can buffer/reorder using trustworthy source sequence metadata; it cannot recover
an unrecorded domain order from broker arrival alone.

**8 — Ordering assumed across channels/topics.** Independent logs usually expose no shared
order. A Kafka transaction can commit records across partitions, but `read_committed` consumers
are not guaranteed to receive them as one atomic cross-partition snapshot or processing unit. Carry causal/version information or
use an explicit sequencer when the invariant spans streams.

## The partition count is a one-way door

With Kafka's common default key mapping, increasing the count remaps part of the key space. New records for key K can land on a different partition
while K's earlier records remain in the old one. Kafka supplies no shared order across those
partitions; without an application cutover protocol, a consumer can apply the new before the
old. Kafka does not support reducing a topic's partition count at all; the only path down is a
new topic.

Consequences to plan for at creation:

- For `KafkaConsumer` group subscription, the current partition count bounds simultaneously
  assigned members for that topic; share groups do not have this exclusive-assignment bound.
  Partition count is not permanent because Kafka permits increases, but changing it may violate key
  mapping/order and Kafka does not support an in-place decrease. Partitions cost broker
  metadata, files, replication, recovery and rebalance time.
- Increasing in place can preserve the ordering contract when per-key ordering is unnecessary
  or writers are quiesced, buffered/retried sends are resolved and old effects are drained
  through a known barrier. Zero consumer lag alone does not prove these conditions.
- Otherwise it is a protocol: establish a source-side cutover epoch/barrier, stop or dual-write
  under a deduplicated operation ID, drain every old partition through its barrier, then allow
  effects from the new mapping. Merely consuming old and new topics concurrently can apply new-
  epoch records before old ones. Keep rollback/replay until reconciliation proves the cutover.
- If no safe migration fits the constraints, retain the current mapping or redesign upstream.
  Relax ordering only when the domain permits it (`designing-without-ordering.md`); capacity
  pressure does not remove a required transition or effect history.

## Primary references

- [Kafka 4.1 introduction: partition ordering](https://kafka.apache.org/41/getting-started/introduction/)
- [Kafka 4.1 producer configuration: idempotence and in-flight requests](https://kafka.apache.org/41/configuration/producer-configs/)
- [Kafka 4.1 producer API: application resend and session boundaries](https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/producer/KafkaProducer.html)
- [Java 17 Future: timed waiting versus cancellation](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/Future.html)
- [Kafka 4.1 consumer API: offsets, assignment and transactional reads](https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html)
- [Kafka 4.1 share consumer API: shared assignment and record acknowledgements](https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/consumer/KafkaShareConsumer.html)
- [Kafka 4.1 operations: partition-count changes](https://kafka.apache.org/41/operations/basic-kafka-operations/)
- [Kafka 4.1.0 built-in key mapping](https://github.com/apache/kafka/blob/4.1.0/clients/src/main/java/org/apache/kafka/clients/producer/internals/BuiltInPartitioner.java) — implementation example; inspect the target client's partitioner.
- [Java 17 Executors: single-worker execution](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/Executors.html) — serial execution is possible; the factory's unbounded queue is not an overload policy.
- [Java 17 array members](https://docs.oracle.com/javase/specs/jls/se17/html/jls-10.html#jls-10.7) and [Arrays content hashes](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/Arrays.html) — arrays inherit object identity methods; content hashing is a separate operation.
