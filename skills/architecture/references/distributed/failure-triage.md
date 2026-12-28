# Isolate the failing boundary

## Preconditions

Fix the operation, cohort, first anomalous interval, expected outcome, incident authority
and remaining recovery time. Compare with a healthy cohort under equivalent load. Inspect the
actual route, deployed clients, proxies, queues, dependencies and rollout. Trace a local-looking
method through proxies and callbacks. Count actual sends, including hidden fan-out and retries.

## Forbidden inferences

- **NEVER** sort cross-host log timestamps into a causal history. Correlate intent, attempt,
  parent, shard, revision, commit and acknowledgement evidence. Mark gaps and clock uncertainty.
- **BAN** inferring success from missing errors or absence from a stale read. Check intake
  against completed, durably pending, rejected and unexplained work over the same population.
- Do not multiply availability percentages across shared dependencies. Identify common DNS,
  credential, zone, deployment, storage and control-plane failures. Model joint failures or
  report bounds. A target percentage supplies no observed probability.

## Decide what happened

| Observation                                                 | Discriminating check                                                                   | Next decision                                                         |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Client timed out                                            | Correlate every attempt with authoritative effect history                              | Recover the original result, retry safely or retain uncertainty       |
| Job ran twice                                               | Compare intent IDs, lease epochs and accepted writes                                   | Separate redelivery, overlapping owners and duplicate logging         |
| Read regressed                                              | Compare commit token, replica position, snapshot and cache generation                  | Distinguish visibility lag from a lost acknowledged write             |
| Callers fail while health stays green                       | Compare routes, pool wait, queue age, service time and held work                       | Locate a slow or one-way path before evicting endpoints               |
| No output and no errors                                     | Compare source progress, input eligibility, heartbeats, backlog and last useful effect | Separate idle input, a stalled consumer and missing telemetry         |
| More traffic, fewer completions                             | Compare logical arrivals, attempts, admissions, drain rate and per-owner saturation    | Cut amplification at the earliest safe point                          |
| Local singleton or transaction is claimed to span processes | Trace a second replica and interrupt the remote call after commit                      | Identify the resource that actually enforces exclusivity or atomicity |

## Resolve uncertainty

For each effect keep a durable intent and append attempt evidence. Confirmed commit resolves
that effect even if acknowledgement failed. Permit a new unsafe attempt **ONLY IF** every
earlier attempt is proven unable to apply, including delayed work. A later pre-dispatch
rejection cannot clear an earlier unknown. A partial result may contain both committed and
unresolved effects. Escalate unresolved work before evidence expires.

## Verify containment and recovery

1. Preserve evidence and select an authorized reversible intervention with an abort threshold.
   Check spare capacity before moving traffic. Bound new work before adding consumers.
2. Compare caller outcome, authoritative effects and queue age before and after. Check traffic
   shifted to other tenants, replicas and origins. Revert if the guardrail fails.
3. Measure outage to first correct service and to complete backlog recovery separately.
   Keep the original recovery clock through retries. Compare the last recoverable commit
   with acknowledged history and the allowed data-loss window.
4. Report affected population, evidence window, hypotheses eliminated, remaining ambiguity,
   intervention owner and rollback trigger. If discrimination fails, state the next probe.
