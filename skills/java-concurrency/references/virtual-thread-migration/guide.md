# Migrate an executor without losing its guarantees

Use before replacing a platform pool, enabling virtual threads or widening an existing rollout.
Pick one actual workload. Trace every executor hop including client callbacks, delayed scheduling
and futures. Record which paths would remain unchanged.

## Refuse a blind replacement

Map each existing property to a replacement **before** removing enforcement. Require evidence
that an old property was unnecessary before intentionally dropping it.

| Existing behavior                                         | Replacement obligation                                                                |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Worker/queue cap indirectly protects a provider           | Shared provider gate plus finite admission and retained-byte budget                   |
| Single worker owns mutable state or ordered effects       | Keep a bounded serial owner or prove equivalent effect order                          |
| Thread-bound session, native affinity or per-thread cache | Rebuild at the correct boundary, bound reuse or retain platform execution             |
| Worker hooks, thread names, tracing and context           | Stable low-cardinality operation identity, explicit propagation and observed failures |
| Non-daemon threads keep a batch alive                     | Main or service owner waits, drains, handles failure and confirms completion          |
| Timed wait, interrupt, rollback or shutdown               | Recheck provider abort, handle ownership, residual work and caller return point       |
| CPU-heavy substage                                        | Bound actual CPU execution independently of virtual request count                     |

Use targeted searches such as `rg -n 'newFixedThreadPool|newSingleThread|ThreadLocal|supplyAsync|thenApplyAsync|currentThread|synchronized|native '`.
Follow construction through configuration to real use. A factory or flag alone cannot prove which
thread executes a nested operation. Test both immediately completed and deferred sources.

## Handle silent regressions

- A lock can prevent simultaneous writes while still allowing reordered ledger effects. Verify
  submission, execution, completion and commit order separately during overlap with old workers.
- Do not wrap a returned Future in a per-request executor that closes before the method returns
  unless synchronous completion is intended. Time the caller and actual body exit separately.
- Interrupting a default socket read on a virtual thread can close the socket. Recheck shared
  transport ownership, body cancellation and connection reuse with the deployed client.
- Virtual threads may have empty names. Avoid request identity based on names, platform-only
  monitoring or counting all threads as active requests. Measure retained context at peak wait.
- A broad framework switch may change several executors. Pass the affected beans and limits
  to `spring-boot`. Preserve capacity before enabling the switch.

## Release with a reversal plan

Define stop thresholds from existing latency, useful throughput, errors, resource use and recovery
requirements. Compare one candidate against the old path at equal demand and downstream limits.
Force saturation, timeout, cancellation, callback failure, shutdown and mixed-version rollback.
Check that transitioning owners neither duplicate effects nor double the safe admission budget.
If evidence is missing, leave widening unverified and retain a reversible path.

Return the before/after property map, unsupported blockers, measured difference, stop criteria,
who drains old work and how to restore the previous selection. Never widen solely because the
scheduler created more threads.
