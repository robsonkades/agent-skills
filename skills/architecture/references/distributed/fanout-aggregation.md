# Bound fan-out and validate completeness

## Choose the success predicate first

Name the required keys, partitions, owner epochs, freshness, authorization and result precision.
Distinguish all required answers, first equivalent success, a protocol quorum and an explicitly
partial result. **BAN** declaring completeness by response count alone. Two replicas of one
shard can mask a missing shard. Define how clients see missing coverage and whether they can act.

## Control dispatch

1. Bound fan-out width, queued tasks, payload bytes, concurrency per destination and total
   descendants across nested calls. Include retries, hedges and any shared pool limits.
   Reserve time and memory for validation, merge, cancellation and serialization.
2. Admit work incrementally against the shared remaining deadline. Stop when the predicate
   is satisfied or impossible, unless remaining partial data has declared value. Do not wait
   for an unbounded executor shutdown on the caller path.
3. Hedge **ONLY IF** effects tolerate concurrent attempts and spare capacity exists. Charge
   extra requests to an aggregate budget. Cancel losers and continue accounting for their
   actual work until released. Disable hedging under saturation.
4. Bind barriers to a persisted round, participant set and attempt identity. Ensure every
   required participant can run despite slots occupied by waiters. On expiry abort, retry
   safely or publish a marked partial revision. Reject delayed results from earlier rounds.

## Make the merge falsifiable

| Failure                               | Required rule                                                                                                                     |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Duplicate attempt or reassigned shard | Select one valid output per logical input and epoch. Verify disjoint ranges and full coverage.                                    |
| Incompatible versions or watermarks   | Use a coherent cut where required. Reject or mark independent observations.                                                       |
| Uneven partition sizes                | Merge sufficient state, such as sums and counts for means. Never average shard averages blindly.                                  |
| Unordered reduction                   | Verify identity and associativity, plus commutativity if order can change. Define numeric error tolerance and duplicate handling. |
| Truncated local candidates            | Prove global ranking or error bounds. A sum across shards can make a locally discarded candidate win globally.                    |
| Partial result later replaced         | Persist revision and completeness. Define replacement and consumer deduplication before publication.                              |

## Verify

Compare with a single-source oracle over the combined fixture. Vary partition boundaries,
merge trees, order, empty inputs, duplicate attempts and a failing straggler. Exhaust the
deadline during admission and during merge. Verify the caller sees the correct coverage,
no stale result overwrites a later round, and surviving work drains within its bound.
