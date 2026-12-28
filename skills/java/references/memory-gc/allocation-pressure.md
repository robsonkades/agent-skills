# Separate churn, survival and footprint

## Measure a comparable rate

1. Identify the workload unit, offered and completed work, failures, payload sizes,
   concurrency, background work and lifecycle. For a one-shot job measure from launch
   through completion. For long-running services separate startup, steady state,
   drain and burst. A warmed operation can omit a new startup allocation.
2. Use cumulative byte counter deltas within one process and a positive elapsed
   interval. Record reset, missing thread and sampling limits. For per-thread data,
   join by stable recorded thread identity. Do not sum cumulative snapshots or
   attribute an entire carrier's bytes to one virtual thread.
3. Compute bytes/s and, for a stable population, bytes per completion. During backlog
   growth, retries or drain, allocations and completions can describe different work.
   Match cohorts through completion before claiming a per-request regression.
4. Compare allocation pressure with observed young capacity, age distribution,
   reclamation, GC CPU and request stalls. Include direct-to-old and large allocations
   missed by Eden proxies. A higher rate with proportional useful work and adequate
   headroom can require no change.

## Find who allocated

Check version, settings, loss and stack coverage first. For an existing recording
use supported offline commands. Bound printed output to an appropriate recording
slice and protect class and thread identifiers.

```bash
jfr summary "$jfr_file"
jfr metadata --events jdk.ObjectAllocationSample "$jfr_file"
jfr print --events jdk.ObjectAllocationSample --stack-depth 64 "$jfr_file"
jfr print --events jdk.ThreadAllocationStatistics "$jfr_file"
```

On JDK 21+ check `jfr help view` before using `jfr view allocation-by-site "$jfr_file"`.
Live `JFR.view` is a separate capability. A larger display depth cannot reconstruct
truncated frames. When critical callers are missing, plan one bounded repeat with
appropriate recording depth.

| Evidence                                   | Permitted interpretation                                                                                                                           |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `jdk.ObjectAllocationSample.weight`        | Estimated bytes represented by a sample. Group by class and application site. Sample counts and individual object size answer different questions. |
| `jdk.ObjectAllocationInNewTLAB`            | Refill-triggering object and new TLAB size. Attribute the trigger separately from subsequent TLAB use.                                             |
| `jdk.ObjectAllocationOutsideTLAB`          | Individual outside-TLAB allocation when enabled. Check actual size before inferring a humongous object.                                            |
| `jdk.ThreadAllocationStatistics.allocated` | Approximate cumulative bytes for the recorded thread. Missing short-lived threads can bias a sum.                                                  |
| Surviving allocation samples               | Candidates for investigation. Require owner evidence before a retention claim.                                                                     |

Check the deployed JFC. Allocation samples can be throttled and legacy events disabled.
Never sum incompatible weights, TLAB sizes and individual object events. Count disjoint
samples once when caller and callee appear in one stack. Preserve unattributed weight.
Compare estimated absolute bytes per site with independent counters. A smaller percentage
can result from growth elsewhere. Account for async work on executors. Delegate general
profiler setup, CPU attribution and benchmark design to the performance guide `references/performance.md`.

## Discriminate the mechanism

- **Frequent collections, stable floor.** Compare measured rates, Eden targets, time
  between collections and stop share. Verify the hot path ran. When refill overhead
  is specifically suspected, check bounded `gc+tlab=debug` output for refill and waste
  alongside actual cost. Never prescribe a TLAB size from a refill count.
- **Survivor pressure.** On a supported collector add `gc+age=trace` under the capture
  budget. Compare age bytes, desired survivor size, chosen threshold, object lifetime,
  old pressure and later reclaim. A lowered threshold can be healthy. Call promotion
  premature only when short-lived promoted work causes measurable downstream cost.
  Check requests held longer during queueing or dependency delays.
- **Large allocation.** Measure the aligned shallow size of the individual allocation
  on the target build, including header, array length field and padding. Distinguish a
  single large array from a graph with the same total. Apply the actual collector's
  region rule. Inspect chunk count and overlap during resizing or copying.
- **Layout change.** Verify effective reference compression, compact headers, alignment,
  collector and parser support. Compare representative size distributions and counts
  holding graph sharing constant. A retained graph includes dependencies. Histogram
  sizes are shallow. A layout delta alone cannot establish a leak or speedup. Use
  the performance guide `references/performance.md` to assess the measured trade-off
  for the deployed runtime and container limits.

## Test one site

Name the source location, estimated contribution, mechanism and behavior that must
survive. For repeated resizing, test a cardinality-based initial capacity including
sparse use. For a large temporary buffer test bounded streaming with equivalent
encoding, ordering, cancellation and backpressure. For repeated transformations prove
that reusing a result preserves side effects and identity requirements.

Before reuse, account for peak simultaneously retained buffers, reset cost, data
isolation, reentrancy, exception and cancellation paths. A per-task virtual thread
can have no cross-task reuse while retaining one buffer per active task. Carrier
count is an invalid bound. For a shared pool define ownership, exhaustion and return
policy. Moving bytes off heap requires a release contract and total memory budget.

Re-run the same workload and compare site and total bytes per unit, retained bytes,
native peak, throughput, errors and the original GC or latency outcome. Reject a change
that moves the allocation or violates a guardrail. Retain a measured improvement only
for the tested lifecycle.

Check [JFR command support](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jfr.html)
and [profile settings](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/jdk.jfr/share/conf/jfr/profile.jfc).
