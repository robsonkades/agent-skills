# Stateful stages: windows, watermarks and bounded state

## Windows, and what each one costs

Windows define grouping and completion/retention rules over a stream. The type and actual
aggregation/join implementation determine state cost; a window alone does not guarantee finite
physical state or eventual completion.

| Type                             | Definition                                            | State per key                                                      | Bounded by                                          |
| -------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------- |
| **Tumbling**                     | Fixed, non-overlapping intervals                      | Aggregate or raw records per open interval                         | The interval, plus grace                            |
| **Hopping / fixed-grid sliding** | Fixed size with regularly spaced starts               | Naive copies overlap; panes/incremental aggregates may share state | Size, step, algorithm and allowed lateness          |
| **Kafka Streams sliding**        | Fixed maximum timestamp difference, aligned to events | Window snapshots depend on event timestamps                        | Time difference, grace and timestamp/key population |
| **Session**                      | Activity separated by a gap of inactivity             | Accumulator or raw events for each active session                  | Gap, lateness, merge behavior and key activity      |

For fixed-grid, half-open intervals, naively materializing a 1-hour window every minute
associates each record with sixty windows. A non-integral `size/step` is not an exact count:
with size 5 ms, step 2 ms and offset zero, timestamp 10 ms belongs to three intervals
(`[6,11)`, `[8,13)`, `[10,15)`), while 11 ms belongs to two. The upper bound is `ceil(size/step)`.
Pane decomposition or algebraic/incremental aggregation can reduce storage and CPU, but does not
work uniformly for non-associative functions or joins that need raw matches. A session without a
gap may never finalize; a fixed-size accumulator can remain bounded per key while raw events or
merge metadata continue to grow. Price the actual engine representation.

Names do not establish equivalent semantics across engines. Flink 1.20 `SlidingEventTimeWindows`
uses a fixed grid and half-open intervals. Kafka 4.1 `SlidingWindows` uses event-aligned snapshots
with inclusive endpoints, not a fixed advance step. Same-key events at 10 and 15 ms can share
Kafka's `[10,15]` window for a 5 ms time difference, whereas Flink size 5 ms/step 5 ms/offset zero
assigns them to separate intervals. Grace controls late admission, not this alignment difference.
Assert memberships and endpoint behavior before replacing one API with the other.

These are semantic bounds, not guaranteed memory ceilings. Event-time cleanup needs the engine's
progress clock (for example, watermarks or stream time); a stalled input can retain windows while
faster inputs add records. Bound key/event
cardinality, payload bytes and progress skew; consider alignment/admission limits. Processing-time
TTL may cap retention but can discard valid late matches, so it is a correctness policy too.

## Choose the table enrichment contract

Inspect which reference version a record needs before choosing a lookup or temporal join:

| Intended answer                                                       | Candidate approach                                             | Decisive conditions                                                                                        |
| --------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Use reference data available when this execution processes the record | Current table or external lookup                               | Accept replay differences; specify cache freshness, missing matches and lookup failures                    |
| Use the version effective at the business event's time                | Event-time as-of join or explicit version lookup               | Define timestamp meaning and ties; retain/reconstruct required history and control progress/late admission |
| Keep past joined results consistent with subsequent input changes     | Updating table join or explicit correction/reconciliation path | Define triggering updates/deletes, retained dependencies and the sink's update/retraction protocol         |

Illustrative contract pair: a device's mode is `A` from time 10 and `B` from time 20.
An event at time 15 processed at time 25 needs `A` under an effective-at-event-time contract,
but `B` under a current-value contract. Neither answer is universally correct. Replaying after
mode `C` becomes current can change a live lookup again without changing the event timestamp.
If the task is to reproduce the original decision rather than recompute with corrected history,
retain the selected immutable version/value or pin the same reference inputs and selection
policy for both executions.

Verify the chosen engine/operator, not just the SQL or method name:

- Kafka 4.1 `KStream`–`KTable` joins with a versioned table can select the latest reference
  timestamp not exceeding the stream timestamp. Available history and join buffering/grace
  constrain that lookup. Table updates alone do not revise already-emitted stream results;
  a versioned store is not a retroactive correction mechanism.
- Flink 1.20 event-time temporal joins use a versioned table and progress from both inputs;
  processing-time lookup joins query a lookup source. Neither should be mistaken for a regular
  join that keeps prior results updated when the reference side changes. Check supported
  connector semantics, late versions and no-match behavior before promising completeness.

History in an online state store and history needed for full replay are different budgets.
A compacted latest-value topic or today's database snapshot may no longer contain versions
needed by historical events. Do not label a newer fallback value historical truth. Obtain a
suitable archive/snapshot or previously captured enrichment result; otherwise state the
unavailable-history limit and the contract decision it blocks. Restore/cutover and sink effects still need the replay
boundary below; do not run a repair against live outputs merely to test this hypothesis.

## The unbounded-state failure

The classic pipeline death is a join or table whose state grows in **unmatched events or live
keys over retention**, not merely records per second:

```text
# Illustrative failure shape, not executable API or a measured time-to-failure
streamJoin(orders, shipments) on orderId, no eviction
  → every orderId ever seen is retained, waiting for a shipment that may never come
  → state grows monotonically with the business, at roughly orders/day × days
  → throughput can look adequate while retained state exhausts heap or disk
```

Why it survives testing: a load test runs 10× traffic for one hour over a small key set. State
is a function of _distinct keys over the retention period_, and one hour of synthetic traffic
with a thousand keys does not establish the capacity needed for ninety days with forty million.

Table/latest-value joins can retain only the current value per live key and remove it on a
tombstone; a fixed-size aggregate can be bounded per key. Key count still needs a domain,
lifecycle or capacity bound; a known finite live-key domain need not use window eviction.

**Detect it before the OOM or disk exhaustion.** Useful leading signals are:

- **State store size and entry count, per store, exported as a metric.** The number must exist
  in a dashboard, not only in a heap dump. A monotonically rising entry count with flat
  throughput is a lead to investigate; workload/key-distribution changes can explain it too.
- **Entries, inserts and evictions over aligned intervals.** A stable entry/processed-record
  ratio can hide linear growth. Measure generation/cleanup and oldest retained timestamps;
  neither that ratio nor rising entries alone proves missing eviction.
- **Old Gen occupancy after collection** for an in-heap store, or local/remote checkpoint,
  changelog and disk-compaction growth for an on-disk one. Track checkpoint duration, upload
  bytes, restore time and compaction/write amplification; local bytes alone understate cost.

**Bound it from the semantic contract.** Use a matching window when time limits valid matches,
an explicit retention/eviction policy when loss is allowed, or a key-space/lifecycle bound where
the domain provides one. An authoritative latest-value table may need to retain every live key;
arbitrary TTL/window eviction would change its answer. A closed order may be evictable, while an
open one needs a declared timeout/late policy. Immediate discard can bound state but may lose
future matches or corrections; emitted output is not proof that retained state was cleaned up.

## Watermarks and late data

A watermark is a source/engine assertion or heuristic that event time has progressed to `T`.
Many engines take the minimum across active input partitions, so one idle partition can stall
all windows unless an explicit idleness policy exists. Clock skew, source timestamp quality and
partition discovery are part of this contract. It is a **decision about waiting**:

- Wait longer → higher completeness, higher latency, more open windows held in state.
- Wait less → lower latency, less state, more late events.

There is no universal percentile. Measure the lateness distribution per source/partition and
business class, then choose a completeness/latency/state budget. Selecting p99 knowingly routes
roughly the tail beyond that threshold under the measured workload; shifts, outages and replay
can change it. Measure watermark lag and idle partitions in production.

Then decide, separately, what happens to an event that arrives after its window closed:

| Policy                | What it does                                      | Choose when                                                              |
| --------------------- | ------------------------------------------------- | ------------------------------------------------------------------------ |
| **Drop**              | Discard with accounted reason/count               | An explicit loss budget permits it; alert when that budget is threatened |
| **Side output**       | Route to a separate stream for reconciliation     | Retained records and a separate reconciliation path meet the contract    |
| **Emit a correction** | Update/retract a prior result                     | Sink supports stable keys, versions and upsert/retraction semantics      |
| **Extend the grace**  | Keep the window open longer for this class of key | Lateness is systematic for a known source, not random                    |

Framework defaults vary. Inspect and accept or change the effective policy explicitly; a verified
default can satisfy the contract without custom configuration. Side output needs durable
delivery, retention, access control and a reconciliation owner when those are promised. Replay does not inherently make
all records late when event-time watermarks are reconstructed from replayed partitions; it can
do so when live and replay traffic share progress, timestamps are compressed, or old records are
injected behind an already advanced watermark. Test the actual mode.

## Replay and reprocessing

Replay requires a defined input/state/output boundary:

- Use **event time** when the answer represents when the business event occurred. Processing-time
  windows deliberately answer when this execution observed the event and generally cannot
  reproduce historical buckets. Event time is still insufficient without pinned timestamp
  extraction, watermark/idleness rules, late policy, code/config versions and deterministic
  state/sink behavior.
- **Separate recomputation from recovery.** A full historical recomputation uses isolated/reset
  state and pinned inputs. Checkpoint recovery instead restores matching state/source positions;
  blindly clearing state while resuming later offsets loses prior contributions.
- **The output must tolerate the rewrite.** Upsert keys alone do not guarantee convergence:
  stale replay may overwrite newer values, removed results need deletion, and append sinks may
  duplicate effects. Specify output generation, ordering/version guards, reconciliation and cutover.
- **Identify which downstream consumers can see replay.** Consumers of rewritten/live output
  need the corresponding repeat-safe or reconciliation protocol ([Idempotency](../idempotency/guide.md)). Isolated
  versioned output with controlled cutover can keep intermediate history away from existing
  consumers; verify routing, deletes, cutover consistency and any side effects on that path.

## Testing a windowed stage deterministically

For deterministic window logic checks, make event time an input and control timer progress.
A bounded integration smoke test may exercise real timers, but it does not replace deterministic
boundary assertions. Select the relevant cases for the actual change/guarantee and reuse adequate
evidence; a narrow explanation need not execute this entire recovery matrix.

- **Drive event time from the records.** Every test record carries an explicit timestamp; the
  test advances the watermark by feeding a record (or an explicit watermark, where the framework
  exposes one) rather than using `Thread.sleep` as proof of a logical boundary.
- **Control processing time too.** Inject `Clock` for application code and use the engine's
  test timer service/harness for framework timers; an application Clock does not replace those.
  Feeding one record may not emit a periodic watermark until that generator is advanced.
- **Test the boundary cases explicitly**, and they are the whole point of the test:
  - a tumbling boundary follows the assigner's interval convention; sliding/hopping records can
    belong to multiple windows, so assert the exact expected memberships
  - a record arriving after the watermark passed follows the stated late-data policy — assert
    the side output or the counter, not just the absence of a crash
  - a session's trigger/cleanup follow gap, watermark and allowed-lateness rules; a processing-
    time gap alone does not close an event-time session if progress stalls
  - the same versioned input replayed produces semantically equivalent versioned output; require
    byte identity only when serialization/order is itself part of the contract
- **Test state bounds, not only results.** Feed N distinct keys, advance the relevant watermark/
  timer beyond cleanup, and assert semantic state eviction. Allow documented asynchronous backend
  compaction/physical-byte reclamation. Also stall one input while another advances and verify the
  state/admission budget; a healthy-watermark run misses this failure.
- **For enrichment, vary reference history as well as events.** Test an older event after a
  newer reference version, a late reference update, a tombstone/missing historical version,
  and replay after the current value changes. Assert the declared value and whether previous
  output changes; a main-stream-only replay does not exercise this contract.
- **Test recovery and evolution when affected or claimed.** Cover the relevant crash boundaries between input, checkpoint and sink commit; restore from
  checkpoint/savepoint; rescale/repartition; upgrade state serializers; add an idle partition;
  regress a watermark; and inject a record behind it. Assert no silent loss, duplicate effect or
  orphaned state beyond the declared guarantee.

## State sizing and operational budget

Estimate logical bytes from distinct live keys/events, serialized key/value size, window/pane
multiplicity and versions retained. A representative per-live-key mean, correctly weighted across
classes/partitions, can estimate the aggregate; an unweighted average of class means or a short
repeated-key sample may misrepresent it. Check hot-key/partition limits separately. Then measure physical amplification: indexes, allocator/
object overhead, RocksDB/LSM compaction, changelog replication, checkpoints, local cache and
temporary migration overlap. Capacity must cover steady state plus recovery/rescale headroom,
and restore time must fit the recovery objective—not merely fit disk.

Protect state and replay paths as production data: encrypt where required, restrict queryable
state/checkpoints/internal topics, avoid PII in keys, define deletion/retention propagation and
audit replay/correction operations.

## Primary references

- [Flink 1.20 event-time and watermarks](https://nightlies.apache.org/flink/flink-docs-release-1.20/docs/concepts/time/)
- [Flink 1.20 state and fault tolerance](https://nightlies.apache.org/flink/flink-docs-release-1.20/docs/concepts/stateful-stream-processing/)
- [Kafka 4.1 Streams state stores](https://kafka.apache.org/41/streams/developer-guide/processor-api/#state-stores) and [table semantics](https://kafka.apache.org/41/streams/developer-guide/dsl-api/#ktable)
- [Flink 1.20 windows](https://nightlies.apache.org/flink/flink-docs-release-1.20/docs/dev/datastream/operators/windows/) — assignment, firing, allowed lateness and cleanup.
- [Kafka 4.1 window semantics](https://kafka.apache.org/41/streams/developer-guide/dsl-api/#windowing) and [Kafka 4.1.0 SlidingWindows](https://github.com/apache/kafka/blob/4.1.0/streams/src/main/java/org/apache/kafka/streams/kstream/SlidingWindows.java) — event alignment and inclusive time difference.
- [Flink 1.20.3 SlidingEventTimeWindows](https://github.com/apache/flink/blob/release-1.20.3/flink-streaming-java/src/main/java/org/apache/flink/streaming/api/windowing/assigners/SlidingEventTimeWindows.java) — exact assignment to fixed-grid intervals.
- [Flink 1.20 watermark generation](https://nightlies.apache.org/flink/flink-docs-release-1.20/docs/dev/datastream/event-time/generating_watermarks/) — idleness and alignment for skewed progress. Verify deployed engine/connector support rather than assuming these source versions match it.
- [Flink 1.20 joins](https://nightlies.apache.org/flink/flink-docs-release-1.20/docs/dev/table/sql/queries/joins/) — event-time temporal, processing-time lookup and updating join distinctions.
- [Kafka 4.1 Streams DSL joins](https://kafka.apache.org/41/streams/developer-guide/dsl-api/) — versioned `KStream`–`KTable` timestamp lookup, history/grace limits and which input triggers output.
- [Kafka 4.1 log compaction](https://kafka.apache.org/41/design/design/) — latest-value reconstruction does not imply a complete retained history of changes.
