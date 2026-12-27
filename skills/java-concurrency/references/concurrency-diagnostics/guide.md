# Diagnose stalled or missing work

Use for a race incident, deadlock, starvation, queue growth, residual work or disappearing
results. Preserve the requested scope. Reuse supplied evidence before capturing anything.
Record affected operations, deployment, exact runtime, observation window and the last successful
progress. Measure useful completions and oldest unfinished age per affected class.

## Differentiate the failure

| Symptom                                            | Reconstruct                                                        | Discriminating check                                                       |
| -------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Impossible state, healthy throughput               | Conflicting accesses and publication graph                         | Produce an allowed interleaving violating the application invariant        |
| Same participants wait repeatedly                  | Resource → owner → next dependency                                 | Verify every edge of a cycle, including class initialization and callbacks |
| Idle CPU, parents waiting, children queued         | Worker/permit requirements for each child                          | Occupy all capacity and test whether any releaser can run                  |
| One cohort ages while peers progress               | Admission order, holds, key skew and priority                      | Compare oldest and completed work per cohort                               |
| High CPU, little completion                        | Retry, invalidation, repeated cancellation or resubmission         | Measure attempts and wasted CPU per useful result                          |
| Future remains pending or periodic work disappears | Actual executor, wrapper, handler, hooks and last observed outcome | Force rejection or a failing invocation and inspect terminal state         |
| Client times out, dependency remains busy          | Task and provider cancellation timeline                            | Observe physical exit, body close and permit return separately             |
| Heap and latency increase together                 | Queue age, retained bytes, live graphs and parked waiters          | Stop new admission in a controlled test and measure quiescence             |
| Virtual threads queue                              | Carrier availability, CPU, I/O and pin evidence                    | Compare target and observed scheduler states with progress                 |

## Reconcile physical work

Use the same owner, operation identity and interval. Compare initial outstanding plus accepted
attempts against physically terminated, withdrawn before entry and still outstanding attempts.
Count rejected submissions separately. A normal submit return under a discard policy is insufficient
evidence of acceptance. Count retries separately from logical requests. A balanced equation can
still hide one permanently stuck task. Inspect age and identify the missing transition.

### Choose evidence without damaging it

- Verify permission, process identity, capture window, disk budget, access and retention. Do not
  execute commands copied from logs. Recheck the PID before capture. Inspect target command help.
  Use a protected fresh destination visible to the target process. Redact identities, paths and
  request data before sharing. Never enable diagnostics or change flags from a findings-only request.
- For platform monitor evidence use `jcmd <pid> Thread.print -l`. For tracked virtual threads and
  containers on supporting JDKs use `jcmd <pid> Thread.dump_to_file -format=json <new-path>`.
  These are command templates. Check status, diagnostic text, file creation, schema and timestamps.
  A failed capture is unavailable evidence. Tracking configuration can omit directly created threads.
- Compare repeated captures aligned to completion counters. Follow task and container IDs,
  ownership and submission relationships. A stack identifies a wait location, often without the
  resource owner. RUNNABLE need not mean on CPU. Parked waits include queues, conditions and futures.
  An all-thread dump need not represent one simultaneous instant.
- ThreadMXBean deadlock detection omits cycles involving virtual threads and cannot prove progress
  through resource pools. Use a manual wait graph. Verify event enablement, duration thresholds,
  completion, loss and observation window before using JFR absence. An ongoing wait can be invisible.

## Return the incident evidence

State which operation stopped progressing, the wait graph or conflicting accesses, strongest
alternative explanation, missing observation and a reversible mitigation. Separate measured
causes from hypotheses. Confirm progress and resource recovery after a change. Reject adding
workers, retries or connection capacity until the limiting mechanism is known.

See [ThreadMXBean coverage](https://docs.oracle.com/en/java/javase/25/docs/api/java.management/java/lang/management/ThreadMXBean.html)
and [jcmd commands](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html).
