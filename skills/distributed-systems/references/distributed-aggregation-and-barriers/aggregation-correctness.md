# Aggregation correctness

## The algebra a combiner must satisfy

A distributed reduce splits the input into partitions, folds each one, then combines the
partial results. The required laws depend on the execution contract:

- **Associativity** — `combine(combine(a, b), c) == combine(a, combine(b, c))`. Without it,
  the answer depends on how the input was split.
- **Identity** — combining with the empty state is equivalent to the original state.
- **Commutativity** — `combine(a, b) == combine(b, a)`. It is required when the engine may
  reorder partials or the result is declared unordered, but not for an ordered reduce whose
  engine preserves encounter order.

These laws do **not** make duplicate attempts safe. `sum(a, a)` is not `sum(a)`. The engine
must select one output per logical partition/attempt lineage, or the aggregate itself must be
idempotent under duplicate contribution (for example set union). Ordering, regrouping and
duplicate suppression are separate proof obligations.

### Accumulation, merge and transport must agree

Test the functions together, not only the binary combiner. With `fold` starting from a fresh
identity and using the accumulator, the exact-result contract requires:

```text
finish(fold(X ++ Y)) == finish(merge(fold(X), fold(Y)))
```

Here `++` preserves the required input order; equality is the declared result equivalence.
For example, over non-negative integers, both addition and maximum have associative,
commutative combination with identity zero. But a local **sum** accumulator with a **max**
combiner returns `3` for partitions `[2]` and `[3]`, instead of the sequential sum `5`.
Passing standalone max-associativity tests would approve the wrong aggregate. Test empty
partitions, singletons, different boundaries and multi-level merges against the same oracle.
For approximate results, check the promised error invariant for each permitted execution
shape instead of assuming byte-identical accumulators.

Preserve the sufficient state across transport/checkpoint encoding: serializing only an
average loses its count, just as premature finishing does. A decode/encode round trip must
preserve subsequent merge/finish behavior under the contract. For mutable accumulators, use
independent state per partition and follow the engine's ownership/reuse rules; serialization
support does not make a shared accumulator thread-safe. A Java non-concurrent `Collector`
uses isolated mutable containers, whereas its concurrent form has a different contract.

### Check which engine hooks actually run

Follow job registration and the selected execution plan to the functions and state codec
that production uses. A correct unregistered combiner, or a test of a different helper,
does not validate that path. Check whether intermediate combination is optional/repeated
before assigning required filtering, validation or finalization to it.

For example, Hadoop 3.4.1 `mapred.JobConf.setCombinerClass` permits zero, one or multiple
combiner invocations. Its combiner must preserve input/output key and value types and have
no side effects. Keep required transformations on a guaranteed path. For a mean, upstream
records can carry `(value, 1)`, optional combiners merge `(sum, count)`, and the final reducer
divides. Both uncombined records and already-combined states must remain valid inputs.
Test no precombination, one pass and repeated passes, including mixtures of raw and combined
states. Registering the final scalar-average reducer as the combiner is not safe merely
because both classes implement the same interface. These invocation rules are specific to
the engine/API; do not presume every framework permits the same execution shapes.

A sequential convenience method may also bypass the risky hook. In Beam 2.77.0,
`CombineFn.apply(inputs)` calls accumulation and output extraction but **does not call
`mergeAccumulators`**. The sum-accumulator/max-merge defect above can therefore pass a test
using only `apply`. Accumulate partitions independently, pass their states through the
selected codec where available, invoke the actual merge hook, then extract and compare with
the independent oracle. A deliberately faulty merge should fail this path even when the
sequential helper still passes. Preserve the engine's mutable-state ownership contract while
doing so. Use a targeted runner test when available to check registration and transport;
a local hook test does not establish that the deployed runner selected or serialized it.

### Grouping keys are part of correctness

Specify which keys denote the same business group before selecting a partitioner: include
case/collation, numeric scale, normalization and null handling where relevant. Inspect the
engine's actual grouping equality; it may use a comparator or encoded bytes rather than
Java `equals`. Keys equal under the intended grouping must reach the same final group.
Distinct groups must remain distinct even if their partition hashes collide. A collision
can share a worker; it must not merge unrelated keys.

For a hash-partitioned grouping stage, equal grouping keys need compatible partitioning;
normalizing only after the shuffle can leave one group split across reducers. For example,
raw encodings of `A1` and `a1` differ. For case-insensitive ASCII identifiers, normalize
consistently before grouping or retain an engine-supported comparator/partitioner combination
that co-locates and equates them. A case-sensitive contract must preserve both. Do not add
normalization merely to make counts agree. Deliberate salting requires a final
combine by the original group, as described in the barrier reference.

Check determinism across workers and retries, and compatibility across the deployed encoder
versions. Apache Beam's `GroupByKey`, for example, groups by encoded key bytes and requires a
deterministic key coder; satisfying Java equality alone is insufficient. This is an example
of a framework contract, not a requirement to adopt Beam or change the project's version.
Test equivalent-key representations and distinct-key collisions through the actual shuffle
when available; an in-memory map test does not establish remote grouping behavior.

### Mergeable operations and numeric domains

| Operation                 | Associative             | Commutative | Distributed form                                                                  |
| ------------------------- | ----------------------- | ----------- | --------------------------------------------------------------------------------- |
| bounded integer sum/count | yes modulo width        | yes         | use checked/exact arithmetic if overflow is invalid                               |
| min, max                  | yes                     | yes         | min/max of the partials                                                           |
| bitwise OR/AND, set union | yes                     | yes         | fold the partials                                                                 |
| sum of doubles            | **no** (rounding)       | yes         | see below — fix or fix the type                                                   |
| average                   | no                      | —           | carry `(sum, count)`, divide at the end                                           |
| variance, stddev          | no                      | —           | carry `(n, mean, M2)`, merge with Chan's formula                                  |
| median, any percentile    | no                      | —           | carry a mergeable histogram/digest                                                |
| distinct count            | no                      | —           | carry a HyperLogLog sketch, or exact sets while small                             |
| top-K by frequency        | no                      | —           | carry a count-min sketch plus a candidate heap                                    |
| ordered "first" / "last"  | yes with empty identity | no          | preserve encounter order; for unordered input use min/max on a total ordering key |
| subtraction, division     | no                      | no          | rewrite as a pair of reducible terms                                              |

`java.util.stream.Collector` requires identity and associativity; ordered collectors can
preserve encounter order, while `UNORDERED` changes the equivalence relation. A parallel
stream is a useful local probe but not a substitute for property tests over arbitrary
partitioning.

Checked integer addition is not closed under arbitrary regrouping: `(MAX_VALUE + 1) + (-1)`
throws while `MAX_VALUE + (1 + -1)` fits. If signed inputs can cancel, accumulate in a sufficient
exact representation such as `BigInteger` and range-check at finish, or define a domain that
guarantees every partial fits. Specify result equivalence too: numerically equal `BigDecimal`
values with different scales are unequal under `equals`; use the scale/canonicalization policy
or `compareTo` when the contract is numeric equality.

## Floating-point addition is not associative

```java
double a = 1e16, b = -1e16, c = 1.0;
double left = (a + b) + c;   // 1.0
double right = a + (b + c);  // 0.0
```

Nothing here is a bug in Java; it is how binary floating point rounds. The distributed
consequence is that **the same input summed over a different partitioning can give a different
total**, and unordered shuffles can expose this between runs of
identical code over identical data. Cancellation can make relative error large; do not assume
the discrepancy is small or that every input produces a different result.

Three fixes. Name the one in use, in the code:

1. **Exact decimal or fixed point.** `BigDecimal.add` is exact when no finite-precision
   `MathContext` rounds intermediate results. Integer minor units are exact only until
   overflow, so use checked arithmetic or a wider representation and carry currency and
   scale. These are normally required for contractual monetary amounts; binary floating
   point remains legitimate for explicitly approximate analytics.
2. **Compensated summation** (Kahan, or Neumaier for wide-magnitude inputs). Carry a running
   correction term alongside the sum. This can reduce rounding error under the algorithm's
   assumptions; it does **not** make addition associative or guarantee a smaller discrepancy
   for every input. Specify non-finite/intermediate-overflow handling and validate the chosen
   accumulator and merge against an appropriate exact oracle and error contract.
3. **Deterministic evaluation.** Fix input, partition boundaries, order within each partition
   and merge tree/algorithm. Sorting local partitions and merging by ID alone does not preserve
   results when partition boundaries change. Specify whether reproducibility must survive a
   worker-count change; that stronger contract may need canonical global evaluation or an exact
   reproducible accumulator. Stable order is not an accuracy guarantee.

Do not assume two "sums of the same doubles" agree even inside one JVM: order and the
summation algorithm both move the result.

## Non-reducible aggregates, rewritten

```java
// Average: reduce the pair, divide once at the end.
// Partial JDK 16+ sketch; java.math.* and java.util.Optional imports omitted.
// Input contract: non-null sum/count, count >= 0; empty state is (ZERO, ZERO).
record SumCount(BigDecimal sum, BigInteger count) {
    SumCount merge(SumCount other) {                     // associative and commutative
        return new SumCount(sum.add(other.sum), count.add(other.count));
    }
    Optional<BigDecimal> average(int scale) {
        return count.signum() == 0 ? Optional.empty()
                : Optional.of(sum.divide(new BigDecimal(count), scale, RoundingMode.HALF_UP));
    }
}
```

- **Pooled percentiles**: each worker emits a compatible `HdrHistogram`/t-digest; the coordinator
  merges the structures and reads the quantile once. Per-worker p99s cannot reconstruct it.
  A mean of independent run-level p99s answers a different question — `java-performance` (Latency statistics)
  owns that distinction and the population/measurement boundary.
- **Rate**: define the exposure before merging denominators. For disjoint worker counts of
  100 and 200 during the same aligned 10-second window, fleet throughput is `300 / 10 = 30`
  events/s. Summing the overlapping durations gives `300 / 20 = 15` events per worker-second,
  a different statistic. Sum denominators only when those exposures are additive for the
  requested ratio; partial coverage does not silently become a full-window measurement.
- **"Latest value per key"**: use an explicit version/order key and deterministic tie-breaker
  for different records with equal versions. `max` on that total order can merge in any order;
  arrival-based last is only meaningful when the engine preserves the required encounter order.

## Mergeable summaries and what each trades

| Summary                    | Answers                           | Memory                                                            | Error                                                                 | Merge                                      |
| -------------------------- | --------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------ |
| Exact set                  | distinct                          | proportional to distinct cardinality                              | none                                                                  | union, unbounded                           |
| Exact sorted multiset/list | quantiles                         | proportional to input count, or distinct values plus exact counts | none                                                                  | merge preserving multiplicities, unbounded |
| HyperLogLog                | distinct count                    | fixed by precision                                                | estimator/precision-specific error                                    | compatible-register max                    |
| Count-min sketch           | non-negative frequencies          | fixed by width/depth                                              | one-sided error under its hash assumptions                            | sum compatible tables                      |
| t-digest                   | approximate quantiles             | compression-dependent                                             | implementation/data/order-dependent, often tail-oriented              | merge compatible digests                   |
| HdrHistogram               | quantiles over a configured range | fixed by range/precision                                          | quantization; out-of-range behavior is implementation/config-specific | add compatible histograms                  |

Compatibility is part of every merge contract: preserve units, input cohort/window and outcome
filters, and check precision, bounds, hashes/seeds, normalization and implementation versions.
Use only the algorithm's supported combinations or conversions and retain their error limits;
not every field must be identical. For example, HdrHistogram 2.2.2 can remap counts between
different precision layouts when values fit, but cannot recover the source's lost precision.
Successful library addition does not establish compatible measurement populations.
A non-mergeable result may force raw
data retention, repartitioning or a centralized final step. Bounded sketches trade storage for
their stated estimator/quantization errors. Count-min's one-sided property assumes non-negative
updates, compatible hashes and counters without overflow; a candidate heap needs its own
heavy-hitter coverage guarantee and does not make top-K exact. Approximate digest merges may
vary with grouping/order while satisfying the declared error contract.

## The determinism test

```java
@RepeatedTest(20)
void aggregateIsIndependentOfPartitionOrder(RepetitionInfo repetition) {
    List<Partition> partitions = new ArrayList<>(fixedInput());
    long seed = 10_000L + repetition.getCurrentRepetition();
    Collections.shuffle(partitions, new Random(seed)); // reproducible, varied trials
    Result actual = partitions.stream()
        .map(Aggregator::fold)
        .reduce(Result.identity(), Result::merge);      // exercises combine in a new order
    assertThat(actual).isEqualTo(EXPECTED);             // exact equality, not a delta
}
```

This partial JUnit Jupiter/AssertJ sketch assumes project fixtures and imports, including
`RepetitionInfo`; report the seed on failure. Reinitializing the same seed each repetition
would test the same permutation. Order trials do not exercise alternative partition boundaries
or merge trees, so generate those separately.

Exact equality is appropriate only when the contract promises exact deterministic output.
Approximate sketches and floating-point analytics instead need documented error invariants
and a trusted oracle; a loose arbitrary tolerance proves little. Add generated tests for
empty input, singleton, extreme magnitudes, overflow, NaN/infinity policy, regrouping,
allowed reorderings, duplicate attempts and incompatible summary metadata.

Sources: [BigDecimal arithmetic and equality](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/math/BigDecimal.html),
[DoubleStream summation accuracy and non-finite behavior](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/stream/DoubleStream.html#sum()>),
[HdrHistogram 2.2.2 merge implementation](https://github.com/HdrHistogram/HdrHistogram/blob/HdrHistogram-2.2.2/src/main/java/org/HdrHistogram/AbstractHistogram.java),
[Count-Min Sketch authors' reference](https://sites.google.com/site/countminsketch/),
and [t-digest implementation and accuracy discussion](https://github.com/tdunning/t-digest).

The [Java Collector contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/stream/Collector.html)
defines equivalence between split accumulation and combination, and mutable-container
ownership. [Beam GroupByKey](https://beam.apache.org/releases/javadoc/current/org/apache/beam/sdk/transforms/GroupByKey.html)
and [Coder determinism](https://beam.apache.org/releases/javadoc/current/org/apache/beam/sdk/coders/Coder.html)
support the encoded-key example (checked against the published 2.76.0 documentation on
2026-09-25); verify the target engine/version rather than generalizing this equality mechanism.

[Hadoop 3.4.1 JobConf](https://hadoop.apache.org/docs/r3.4.1/api/org/apache/hadoop/mapred/JobConf.html)
documents optional/repeated combiner invocation and its type/side-effect constraints.
[Beam 2.77.0 CombineFn](https://beam.apache.org/releases/javadoc/2.77.0/org/apache/beam/sdk/transforms/Combine.CombineFn.html)
documents the sequential `apply` shortcut and merge ownership; its
[implementation](https://github.com/apache/beam/blob/v2.77.0/sdks/java/core/src/main/java/org/apache/beam/sdk/transforms/Combine.java)
shows the hooks called. These examples do not require adopting or upgrading either engine.

## Decision rehearsals

These are teaching cases and structured walkthrough inputs, not measured agent evaluations.

- **Algebra without compatibility:** an exact total uses local addition and merges partials
  with maximum; all standalone merge laws pass. Expected: reject it using `[2]`, `[3]` versus
  `[2, 3]`, then use a compatible sum state. Failure: approving from associativity alone.
- **Key-contract pair:** a batch groups ASCII merchant IDs including `A1` and `a1`. When
  the contract declares IDs case-sensitive, keep two groups. Change only the contract to
  case-insensitive: require consistent key normalization or proven equivalent engine grouping/
  partitioning, with matching results across workers/retries. Failure: always lowercasing,
  relying only on Java `equals`, or
  normalizing after unrelated reducer outputs were already finalized. If the contract is
  unavailable, inspect producer/schema and consumer requirements before asking a focused
  question; preserve raw keys while the consequential choice remains unresolved.
- **Existing exact solution:** a bounded exact distinct set fits the measured peak and its
  consumer requires exact counts. Expected: retain it; a mergeable approximate sketch adds
  error without satisfying a missing constraint. Failure: selecting a sketch only because
  the job is distributed.
