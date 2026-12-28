# Diagnose G1 before touching its policy

## Identify the event that consumed the budget

Confirm G1, the effective region size and heap commitment, pause target, inherited
young sizing and container constraints. Separate startup, burst, recovery and
steady load. Record counts and elapsed distributions for each pause population.
Compare violating requests to unaffected controls. A pause goal is a policy input,
never a deadline or the remainder of two subtracted percentiles.

For each incident record lifetime, GC ID, uptime, type, cause, failure suffix,
before/after/committed heap, region transitions, elapsed phase costs and subsequent
recovery. Use the common tagged log. Add only required selectors after checking
support and volume on the actual build.

| Question                    | Additional selector                | Discriminator                                                                  |
| --------------------------- | ---------------------------------- | ------------------------------------------------------------------------------ |
| What consumed wall time?    | `gc+phases=debug`                  | Dominant elapsed phase and worker imbalance, compared with normal events       |
| Were references expensive?  | `gc+ref=debug`                     | Reference categories, counts where available and phase duration                |
| Did objects age out early?  | `gc+age=trace`                     | Age distribution, survivor pressure and observed downstream cost               |
| Are large objects relevant? | `gc+humongous=debug`               | Individual sizes, occupied regions, candidates and actual reclaim              |
| Was marking late?           | `gc+ergo+ihop=debug,gc+ihop=debug` | Trigger source, old occupancy, pending request, threshold and prediction state |
| Why this collection set?    | `gc+ergo+cset=debug,gc+ergo=debug` | Bounds, groups, selected old work and remaining candidates                     |
| Is card work growing?       | `gc+remset=debug`                  | Scanned/dirty cards, coverage and corresponding merge or scan time             |

Read phase names as emitted on the build. Do not add worker sums or nested subphases
to a parent wall time. If wall time rises without matching worker activity, check
throttling, scheduling, page faults and logging I/O before changing policy.

## Map the phase to the next test

- **Object Copy.** Compare bytes moved, live fraction, survivor pressure and old growth
  per pause. Distinguish more surviving objects from slower copying. Check lifetime,
  queue depth and the actual selected young size before testing an adaptive goal.
- **Merge Heap Roots or Scan Heap Roots.** Compare pending dirty cards, scanned ranges,
  cross-region fan-in and time per card. Check changing cache or graph mutation. An
  increasing counter without matching elapsed cost cannot justify a region change.
- **External roots.** Match thread, loader and JNI root populations to scan time.
  Investigate the growing population or worker delay. A smaller young set may leave
  the dominant cost unchanged.
- **Reference Processing or Weak Processing.** Separate Java reference work from weak
  handles and tables. Compare discovered counts by kind where available, queue backlog,
  soft-cache policy, cleaner activity, unloading and phase duration. Trace the owner
  before altering reference policy. Moving cleanup work can prolong native retention.
- **Mixed only.** Compare selected old groups, live bytes, predicted versus actual
  phase costs, candidate pruning and bytes reclaimed across the sequence. Smaller sets
  can increase frequency and postpone reclaim. Count targets cannot guarantee a
  particular pause count or bound group cost.

## Test large-object pressure

Use the target's `GC.heap_info` or startup `Heap Region Size`. On OpenJDK 25,
[the allocation predicate](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/gc/g1/g1CollectedHeap.hpp)
is strictly `aligned_object_bytes > region_bytes / 2`. At a 2 MiB region,
1,048,576 aligned bytes is ordinary and 1,048,584 is humongous. A payload of exactly
1 MiB can cross the threshold after header and alignment. Verify the actual build
at equality. Never use retained graph size for this test.

Compute contiguous regions needed as `ceil(aligned_bytes / region_bytes)`. Compare
occupancy, allocation bursts, tail waste, marking progress and eager reclaim across
complete cycles. A region row is neither an allocation count nor proof of retention.
An eligible candidate may survive. Aggregate free bytes cannot establish contiguous
fit. Correlate allocation sites before testing chunking. Changing region size affects
collection granularity, copying and scan coverage. Require a separate matched trial.

## Reconstruct failure and recovery

1. Read the actual cause. Distinguish explicit GC or heap inspection from a compaction
   following allocation pressure. Check `Pause Full` completion. A preceding failure
   does not guarantee Full GC.
2. For `Evacuation Failure: Allocation` or historical `To-space exhausted` compare
   destination demand, live bytes, promotion burst, reserve, available regions and
   expansion attempts. A reserve is a policy margin, never a guaranteed free partition.
3. For `Pinned`, investigate aligned native critical sections and their duration.
   Confirm the caller before shortening any critical section. A native frame alone
   proves no pin. For combined reasons pursue both branches.
4. Match concurrent-start cause to trigger and predictor data. Compare old pressure
   through the first meaningful mixed reclaim against actual free-space trajectory.
   A humongous request can initiate a cycle. Distinguish abort, undo, mark-stack
   restart, successful marking with few eligible candidates and mixed exhaustion.
   Remark alone cannot measure the reclaimed live set.
5. Check whether adaptive IHOP prediction was active. A static initial threshold
   can cease governing after learning. If marking finishes with little reclaim,
   test retention and candidate eligibility before considering earlier marking.

## Bound the experiment

**BAN** manual young sizing and workload flag bundles. If measured stop cost changes
with selected young work and capacity permits, compare one justified pause-target
change. Predict frequency, survival, throughput and total stopped share. If fixed
work already exceeds the budget, report infeasibility. For late marking test CPU
and free-space constraints before touching IHOP. Preserve adaptive policy unless
the measured predictor failure specifically warrants an exception.

Require recovery through the next comparable burst and mixed sequence. Compare
application tails, CPU, reclaimed bytes, post-cycle floor, allocation failures and
Full GC count with the control. Roll back an apparent pause win that defers exhaustion.

See [Oracle G1 tuning](https://docs.oracle.com/en/java/javase/25/gctuning/garbage-first-garbage-collector-tuning.html)
and [evacuation failure reporting](https://docs.oracle.com/en/java/javase/25/gctuning/garbage-first-g1-garbage-collector1.html).
