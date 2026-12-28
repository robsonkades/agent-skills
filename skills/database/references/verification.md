# Verify one decision at a time

Return a concise record per decision. Omit change fields when withholding a fix.
For NO CHANGE identify when to reopen. For REJECTED name the violated constraint.
For a new design replace the incident cause with the requirement and testable assumptions.

1. **Decision** — INSUFFICIENT EVIDENCE, NO CHANGE, REJECTED, PROPOSED or VERIFIED.
2. **Baseline** — target, workload, window, evidence source, units and collection limits.
3. **Cause** — quote the decisive operator and counters or wait/trace evidence. Separate
   observation from inference. Name the finding that would reverse the decision.
4. **Change** — exact SQL/DDL or configuration diff, prerequisites, preserved invariants,
   expected path and predicted signal. Mark unexecuted proposals.
5. **Cost** — reads, write latency, storage, log volume, locks and rollout impact.
   Quantify or identify unknowns, how to measure them and which decisions they block.
6. **Verification** — supply the exact comparison query or replay procedure. Record
   candidate, baseline, units, sample size, threshold and outcome for applicable
   correctness and cost guardrails. Mark missing observations pending. Derive acceptance
   and rollback triggers from the workload budget.
7. **Recovery and limits** — state the safe reversal or forward repair, checks actually
   run and what remains untested.

## Decide whether VERIFIED is earned

Require evidence for every applicable row. If any required result is missing, withhold
VERIFIED. A cheaper estimate or changed plan cannot qualify.

| Claim                      | Required proof                                                                                                                                                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Performance                | Equivalent results and comparable measured improvement. Match data, parameters, concurrency, offered rate, cache and consumption. Repeat common and tail cases. Compare p95/p99, useful throughput, errors, causal counters and affected costs. |
| Correctness repair         | Show the old failure, corrected result and preserved control. A changed wrong result must match the specified contract.                                                                                                                         |
| Schema rollout or backfill | Reconcile keys and values at a common boundary. Exercise restart, concurrent writers, mixed versions and reversal or forward repair. Record the last safe rollback point.                                                                       |
| Operational change         | Reproduce the failure safely, verify the required postcondition and recovery under the relevant engine and load.                                                                                                                                |

Require passing guardrails in every case. A correctness-only rollout with unchanged
performance can pass. Do not infer production readiness from a rehearsal alone.
