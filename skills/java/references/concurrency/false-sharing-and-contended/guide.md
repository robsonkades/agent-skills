# Test a false-sharing hypothesis

Use only when independent mutable locations have different writers and throughput or tail
latency regresses with concurrency. Record the actual JDK, collector, CPU topology, workload,
writer placement and suspect fields. Start with a competing explanation.

| Observation                           | Next discriminating check                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Writers update the same logical value | Measure true contention, CAS retries or serialization first                                      |
| Independent fields appear adjacent    | Verify actual runtime offsets and placement under the deployed headers and flags                 |
| Adjacent slots lose scaling           | Keep work and ownership fixed, vary stride or isolate storage                                    |
| Generic cache misses increase         | Check bandwidth, locality, working-set growth and migration before attributing coherence traffic |
| Improvement with padding              | Compare footprint, allocation and GC at production cardinality                                   |

## Require a causal comparison

1. Trace real readers and writers. Separate writes to a reference slot from writes to its
   referent. Distinct objects can move. Field declaration order cannot establish physical
   adjacency. Array index separation requires actual element scale and cache-line size.
2. Compare adjacent and separated layouts with identical synchronization, input, operation
   count and writer mapping. Preserve a shared benchmark payload. Per-thread copies can remove
   the effect being tested. Retain per-role throughput and observable results.
3. Scale from one writer to realistic concurrency. Control or record SMT, socket placement,
   CPU quota and migrations. If authorized counters exist, check their CPU-specific meaning and
   sampling coverage. Do not require privileged measurements for an unsupported hypothesis.
4. Prefer fewer shared writes, bounded local accumulation, batching or ownership changes.
   Use LongAdder only with compatible observation semantics. For exact totals, establish
   quiescence or an exact coordinated snapshot.
5. Treat `jdk.internal.vm.annotation.Contended` as a last-resort experiment. Verify the target
   build honors the annotation for that field kind, grouping, module access, restriction flags
   and runtime layout. Do not assume annotation presence, manual padding, static-field placement
   or a copied VM option establishes isolation. Never change exports or flags without authority.

## Acceptance

Calculate extra bytes per object times peak instances and extra allocation per second. Verify
the revised layout and equivalent correctness on the target runtime. Reject a win that disappears
under representative co-tenancy or creates a worse memory or latency regression. Hand detailed
benchmark work to the performance guide `references/performance.md` and layout-specific investigation to the runtime and platform guide `references/platform.md`.
When the evidence cannot distinguish logical contention from placement, label the mechanism
unverified and give the smallest controlled comparison.
