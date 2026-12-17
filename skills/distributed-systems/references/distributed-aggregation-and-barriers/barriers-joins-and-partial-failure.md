# Barriers, joins and partial failure

## What a barrier costs

A barrier is a point every participant must reach before any may pass. Its cost is not the
average task duration; it waits for the **latest required arrival**, so the stage inherits the
whole right tail of the task-duration distribution. [Scatter-gather](../scatter-gather/guide.md) owns this arithmetic
for a fan-out inside one request; the batch version differs only in scale and in the fact
that a batch stage usually has far more participants.

Distinguish a coordinator's completion gate from a barrier called inside running tasks.
With four participants and two task slots, if each task waits for all four while retaining
its slot, the first two block the queued pair. If tasks finish and release their slots before
the coordinator checks completion, two waves can complete. For a blocking barrier, prove
that every required arrival remains schedulable under slot, placement and resource limits;
suspending a thread helps only if it releases the resource preventing progress.

Inspect the engine's scheduling contract. For example, Spark 3.5.7 checks
[concurrent capacity for barrier stages](https://spark.apache.org/docs/3.5.7/configuration.html#barrier-execution-mode).
Repeated barriers also need consistent round identity and participation across branches;
Spark's [barrier API](https://github.com/apache/spark/blob/v3.5.7/core/src/main/scala/org/apache/spark/BarrierTaskContext.scala)
requires matching calls from every task. Increasing a timeout cannot repair missing execution
capacity or mismatched rounds. Preserve the required completeness gate when changing the design.

Two consequences that decide job design:

- **Adding workers stops helping once one task dominates.** Splitting 10,000 tasks across
  200 workers instead of 100 can reduce queue waves, but need not halve task duration or stage
  time. The longest task and total work divided by usable parallel capacity are lower bounds
  under ideal scheduling; startup, exchange, retries and contention add costs. Measure queued
  versus running time and actual completions before selecting partitioning or capacity changes.
- **Barrier tails compose.** A pipeline of five barriered stages pays a maximum-of-tasks at
  each stage, though their costs add rather than literally multiply. For each barrier, ask
  what correctness property would break if the next stage consumed committed results
  incrementally.

For a stage-completion gate, define identity by job/stage epoch and the expected logical
participant set. Count one committed arrival per participant; reject unexpected IDs as well as
old-epoch/duplicate arrivals.
An arrival must refer to the selected output durably published and readable by the next stage,
not merely to a worker that reported finishing. Bind the release decision to that epoch's
persisted participant set and selected outputs in the commit protocol; concurrent membership
changes must not race the completeness check. A failed worker must trigger a bounded retry,
abort or explicitly partial release policy; silence is not completion. Membership changes
require an explicit new epoch or engine protocol, preserving or reconciling coverage of the
required input snapshot. Removing a failed worker does not remove its logical work from the
complete-result contract. Test a late completion from an old attempt after recovery.

## Straggler mitigation, in order of cost

1. **Partition by cost, not by count.** Equal task counts assume equal task costs; when key
   sizes span orders of magnitude that assumption manufactures a straggler on every run.
   Size partitions by bytes, row counts or a previous run's duration per key. This attacks
   deterministic data skew, but not host faults, transient contention or input-dependent
   algorithmic cost.
2. **Split the heavy key.** A single key too large for one task needs a two-phase reduce:
   salt the key into `k` sub-keys, aggregate each, then combine. Arbitrary salting/reordering
   requires an associative and commutative combiner; an order-sensitive aggregate instead
   needs order-preserving splits and combination. The read-side cost of
   salting and the rest of the skew repertoire are [Hot partitions](../hot-partitions-and-rebalancing/guide.md).
3. **Speculative re-execution.** Start a duplicate of a task running far beyond the
   distribution, preserving the input snapshot and required result equivalence. Atomically
   select one output by logical task identity, not by completion timing alone. External effects
   must be absent or independently retry-safe ([Idempotency](../idempotency/guide.md)): an enforced idempotency,
   fencing or transaction protocol must cover each effect across concurrent attempts and late
   arrivals. Selecting one aggregate output does not provide that protection. Cancelling the
   losing attempt does not prove it stopped or released downstream resources; retain ownership
   and account for residual work until the resource contract confirms release. Cap speculative
   load — correlated storage/network slowness may make every copy slow and worsen the bottleneck.
4. **Exclude a host when evidence points to it.** Repeated slow tasks on one host are a lead,
   not proof: locality or partition placement may repeatedly assign it the expensive input.
   Compare equivalent partition attempts across hosts and different work on the suspect host,
   accounting for input cost, locality and concurrent load. Correlate task waits, spill/GC and
   host resource evidence. If slowness follows the input, repair its partitioning or algorithm;
   if comparable work is healthy elsewhere, investigate the host. Verify remaining capacity
   and input coverage before exclusion. Spark's [task and executor metrics](https://spark.apache.org/docs/3.5.7/web-ui.html#stage-detail)
   expose useful comparison data; raw per-host straggler counts alone do not identify the cause.

## The two join shapes

|                     | Broadcast (replicated) join                                                                                             | Shuffle (repartition) join                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Mechanism           | Replicate the build side; each worker probes it with its slice of the other side                                        | Align both sides by join key; exchange inputs whose existing distribution is unsuitable           |
| Selecting condition | Join type/build side is supported; expanded build state fits alongside each worker's working set                        | Suitable when broadcast is unsupported or more costly; inspect distribution and sort requirements |
| Network cost        | replicated build bytes across receivers; serialization and topology matter                                              | bytes in required exchanges, including spill/retry effects; not invariably both full inputs       |
| Synchronisation     | build side must be available before probing unless the engine implements a streaming variant                            | repartition/exchange boundary; pipelining is engine-specific                                      |
| Fails when          | The "small" side grows — a lookup table that was 40 MB last year and is 4 GB now, producing OOM on every worker at once | The join key is skewed                                                                            |

These are physical execution choices, not replacements for the logical join contract. For a
bag equijoin, two left rows and three right rows for one key produce six matches; a lookup
retaining only one build row silently loses results unless uniqueness is guaranteed. State
the null-equality and inner/outer/semi/anti semantics before choosing a build side. Replicating
the preserved side of an outer join and emitting unmatched rows independently can duplicate
them or declare a row unmatched even though another worker found a match. Use an engine-supported
plan and inspect its build side, exchanges, memory and spill; a broadcast hint is not a guarantee.

**Skew is the shuffle join's characteristic failure.** If 40% of rows carry one key, one
logical partition receives that key's matching rows; output cardinality can be much worse
than input skew for many-to-many joins. Detect heavy hitters, null-key policy, bytes and
estimated join expansion before the join, then confirm with per-task shuffle read/write,
spill, memory and duration. Sampling can miss rare heavy keys.

If one side is skewed and small enough per-key, a hybrid works: broadcast-join the few hot
keys and shuffle-join the rest.

## Checkpointing

Checkpoint so a failure costs the work since the last checkpoint rather than the whole job.
Three rules that are cheap to get right and expensive to get wrong:

- **Use a storage-specific commit primitive.** Same-filesystem atomic rename is one option;
  many object stores implement rename as copy/delete. Immutable attempt files plus an atomic
  manifest/pointer, a transactional sink, or the engine's output committer avoids exposing a
  torn checkpoint. Atomic visibility alone does not choose among concurrent coordinators:
  publish against the expected manifest version and valid job/stage epoch using a conditional
  write, transaction or the engine's ownership protocol. Epoch/ownership validation and
  publication must share one serialized decision; checking authority and then writing
  separately leaves a race. An ETag precondition checks object state, not writer authority:
  bind the epoch to the conditional state or use a sink-enforced ownership protocol. A conflict
  requires reconciliation; an obsolete writer must not fetch the latest token and rebase its
  old checkpoint onto it. Keep generation identity monotonic across recovery.
- **Derive the interval from expected cost.** Balance checkpoint duration and interference
  against failure rate and replay work, then measure recovery. High checkpoint cost relative
  to useful work can destroy progress, but no single MTBF inequality proves non-completion.
- **Record what the checkpoint covers** — which partitions, which input offset or watermark.
  A checkpoint that cannot say what is already included is a checkpoint you cannot resume
  from without recomputing to be safe.
  Bind that coverage to the input snapshot/version, logical partition mapping and aggregate
  definition, including filters, units and key/state encoding versions. A deployment may
  change those semantics even when old state still deserializes. Resume only under a proven
  compatible contract or an explicit state migration; otherwise recompute from a suitable
  input snapshot. An unchanged file path is not evidence that the source contents are unchanged.
  This is a recovery invariant, not a claim that every engine checks all of this metadata.

## Partial failure: 10,000 tasks, 3 failures

```text
Fail the whole job when:
- the output is only meaningful complete — a financial close, a regulatory submission, an
  input to a downstream job that cannot express incompleteness
- the job is short enough that a full rerun is cheaper than the machinery of resumption
Retry the failed tasks when:
- outputs are staged per logical partition with one selected contribution (or equivalent
  aggregate deduplication), AND external effects are absent or independently retry-safe;
  effect idempotency alone does not prevent duplicate aggregate contributions
- error classification and bounded retry policy justify it; a few failures may be deterministic
  poison data, while thousands can share a recoverable infrastructure cause
- partition outputs commit individually, so a retried task replaces its own output only
Emit a partial result when:
- the consumer's contract can carry an explicit completeness record naming the missing
  partitions, in the output itself and not only in a log
- the consumer accepts an answer over the explicitly incomplete input population
Never:
- emit a partial result that looks complete. A total over 9,997 of 10,000 partitions, with
  no marker, is indistinguishable from a real drop in the business and will be treated as
  one. The per-request form of this contract is Scatter-gather.
```

Keep coverage separate from approximation error. Completing 9,997 of 10,000 partitions says
nothing about the missing record count or value mass without their sizes/content; missing
heavy keys can dominate the answer. A sketch's error guarantee concerns the input it received,
not the omitted population. Do not extrapolate a partial total or percentile to the whole job
without an explicit sampling/estimation model and its assumptions.

### Publishing a partial result and its replacement

Define the consumer's update contract before publishing progress. A cumulative partial total
of `80`, followed by a complete total of `100` for the same logical result, means the consumer
should now expose `100`, not add them to get `180`. Selecting one task attempt per partition
does not prevent this second kind of double-counting. Keep a stable result identity tied to
the input snapshot and aggregate definition, plus an authoritative publication revision.
A new coordinator epoch changes authority; it does not make overlapping input disjoint.

For snapshot updates, the sink or consumer must replace the previous version, or select the
latest valid version from an append-only history. Publish value, coverage and completeness
as one version; replay must not add it again, and a delayed partial revision must not replace
a newer complete one. Use the sink's serialized version/ownership protocol rather than arrival
order. An append-only transport can carry snapshots if their consumers implement this contract.

**Changed constraint:** if `80` and `100` are instead additive states over two disjoint logical
contributions, merging to `180` is correct. Retain their identities and coverage, and make
duplicate suppression and application one durable decision. Do not treat overlapping snapshots
as disjoint merely because delivery IDs or attempt epochs differ. A consumer that only adds
events needs genuine contribution deltas or a supported correction protocol; otherwise publish
only the final result to that consumer. Arbitrary finalized values have no generic subtraction
or retraction operation: subtracting two p99s does not produce a mergeable missing contribution.

## Testing a batch job with an injected failure

```java
@Test
void oneFailedTaskLeavesTheJobResumableAndTheOutputMarked() {
    var runner = new JobRunner(sink, checkpoints);
    runner.failTask(4_217, new IOException("injected"));      // deterministic injection

    JobResult first = runner.run(input);
    assertThat(first.status()).isEqualTo(PARTIAL);
    assertThat(first.missingPartitions()).containsExactly(4_217);   // the completeness record

    runner.clearInjectedFailures();
    JobResult resumed = runner.resumeFrom(checkpoints.latest());
    assertThat(resumed.status()).isEqualTo(COMPLETE);
    assertThat(resumed.total()).isEqualTo(EXPECTED_TOTAL);    // exact: no double-counting
}
```

This is a partial JUnit/AssertJ sketch with application-specific runner/checkpoint fixtures;
it assumes the job contract permits partial results. Three assertions carry the test: the partial run is **labelled** partial, the missing work
is **named**, and the resumed total equals the clean-run total **exactly**. The last one is
what catches a task whose retry double-counted, which no status field would reveal. Add a
second case that fails the same task on every attempt and assert the job stops with the
failure surfaced rather than looping forever.

If partial and resumed results are published, test their downstream interpretation too.
Deliver a cumulative `80` snapshot, its `100` complete replacement, then replay both in reverse
order; the exposed result must remain `100` and complete. Under a disjoint-contribution contract,
deliver and replay contributions `80` and `100`; the total must remain `180`. Include a crash
between deduplication bookkeeping and applying the contribution to expose a non-atomic consumer.

Add cut points before output flush, after durable attempt output but before manifest commit,
and after commit response loss. Run concurrent duplicate attempts and assert that only one
logical partition contribution becomes visible. Also corrupt/truncate a checkpoint and prove
the reader rejects it rather than accepting a plausible partial state.

Race a resumed coordinator's new checkpoint against a delayed old coordinator's publication;
assert that the obsolete publication cannot replace the current result. Check the exact expected
participant set too: duplicate, unknown, old-epoch or unreadable-output arrivals must not make
a missing participant disappear. Recover the coordinator with one required partition absent;
verify that its removal/reassignment cannot silently turn partial coverage into complete coverage.

Also resume a checkpoint after changing a grouping-key normalization rule, aggregate filter
or source version. Require rejection, a validated migration or a clean recomputation; never
silently combine old and new meanings. A useful review case is a job with 80% of partitions
committed under a case-sensitive grouping rule, then resumed with a case-insensitive rule.
The remaining 20% cannot simply use the new rule and produce one complete result. If unchanged
snapshot and equivalent key/state semantics are demonstrated instead, reuse remains valid;
do not require a full rerun solely because a binary version changed. These cases exercise
compatibility separately from stale-writer fencing.

## Sources

- [Spark 3.5.7 logical join semantics](https://spark.apache.org/docs/3.5.7/sql-ref-syntax-qry-select-join.html)
- [Spark 3.5.3 broadcast build-side eligibility](https://github.com/apache/spark/blob/v3.5.3/sql/catalyst/src/main/scala/org/apache/spark/sql/catalyst/optimizer/joins.scala)
- [Spark 3.5.3 existing distribution checks before exchange](https://github.com/apache/spark/blob/v3.5.3/sql/core/src/main/scala/org/apache/spark/sql/execution/exchange/EnsureRequirements.scala)
- [Spark 3.5.7 join hints and adaptive plan behavior](https://spark.apache.org/docs/3.5.7/sql-performance-tuning.html)
- [S3 conditional-write preconditions](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html)
- [Kafka 3.9 KTable](https://kafka.apache.org/39/javadoc/org/apache/kafka/streams/kstream/KTable.html)
  and [KStream](https://kafka.apache.org/39/javadoc/org/apache/kafka/streams/kstream/KStream.html)
  illustrate update records versus independent events. The resumed-batch publication rule uses
  this distinction; it does not require Kafka or imply automatic revision/epoch enforcement.
