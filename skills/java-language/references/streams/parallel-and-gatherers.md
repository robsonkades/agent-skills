# Parallelism and bounded traversal

Read before enabling parallel evaluation, using a gatherer or claiming a bound on
traversal. Identify source size, split cost, stateful stages, dependency limits and
what can be cancelled.

## Choose the execution policy

- Default to sequential. Use parallel streams ONLY IF CPU work is sufficiently large,
  the source splits cheaply, ordering and reduction laws hold, and comparison under
  representative concurrent load shows benefit. Never infer isolation from a custom
  fork/join wrapper. Check common-pool contention and other workloads.
- BAN blocking I/O in parallel streams. On Java 21–23 without preview use explicit
  bounded submission to an owned executor for required fan-out. On 24+ consider
  `Gatherers.mapConcurrent(limit, mapper)` for independent blocking mappings with
  encounter-ordered results. A simple loop may meet the contract at lower cost.
- A per-pipeline limit cannot protect a dependency shared by many requests.
  Bound total outstanding work separately. Ordered results do not ensure ordered
  effects. Speculative calls can execute after enough results exist and their
  failures may never reach the consumer. Require client deadlines and explicit
  handling for partial effects. Use the concurrency policy for structured scopes.

## Prove the bound

| Pipeline                                      | Risk to test                                                    |
| --------------------------------------------- | --------------------------------------------------------------- |
| `sorted().limit(n)`                           | May consume and retain the entire source                        |
| `filter(p).limit(n)` or `distinct().limit(n)` | Can wait forever for enough matches                             |
| `limit(n).sorted()`                           | Sorts only the prefix, changing the answer                      |
| `fold(...).limit(1)`                          | Cannot produce its single result before upstream completion     |
| `scan(...)`                                   | Returning one mutable accumulator aliases every retained prefix |
| `windowFixed(n)`                              | Last batch may be short                                         |
| `windowSliding(n)`                            | A nonempty short source produces one short window               |

For Java 24+ gatherers, use immutable intermediate states if histories must survive.
Copying every growing prefix can require quadratic storage. If only the final value is
needed, avoid retaining histories. Window lists are unmodifiable. Neither form emits a
window for empty input. A count limit cannot time out a blocked read.

Test empty, short, exact and over-window inputs. Check the first retained prefix after
completion. Compare sequential and parallel results under different partitions, ties,
duplicate keys, mapper failure and cancellation. Assert maximum observed in-flight
calls across overlapping requests. Report timing and allocation limits honestly.

[Gatherer API](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/stream/Gatherers.html)
