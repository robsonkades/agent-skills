# Evaluate transition and retirement gates

Evaluate the supplied migration against its approved contracts. Do not design a replacement,
route traffic, transfer permissions or delete resources during a governance review.

| Gate            | Evidence required before clearing                                                                            | Counterexample to exercise in isolation             |
| --------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Coexistence     | Supported readers and writers, owner per cohort, effective routing and compatibility                         | Old reader encounters a new record after rollback   |
| Write authority | Inventory of jobs, direct and inherited permissions, accepted work and atomic exclusion or a completed drain | Paused old writer resumes after handoff             |
| Reconciliation  | Comparable watermark, required keys, values, deletes and invariants                                          | Stale backfill overwrites a newer live change       |
| Cutover         | Agreed thresholds, tested recovery within objectives and named stop authority                                | Shadow path repeats an external effect              |
| Retirement      | Disuse evidence covering periodic callers, contract support window, authorized retention and tested restore  | Unobserved month-end batch still needs the old path |

For each applicable gate identify the exact artifact, configuration, effective state,
last safe recovery target, acceptance signal and execution evidence. Report any unresolved
gate explicitly. Missing evidence for a mandatory transition blocks its clearance.

- Recheck after new writes. A flag reversal does not repair changed data. A backup alone
  cannot prove that acknowledged later work survives recovery.
- Verify the old writer is denied and the intended new operation succeeds. Shared
  credentials or a passing source-import rule cannot establish exclusive write authority.
- Distinguish declared constraints, enforcement on new writes and validated historical
  data. Counts alone cannot show semantic equivalence.
- A temporary path that violates an existing standard requires a scoped expiring waiver.
  Supported coexistence within policy needs only its contract, owner and review trigger.
  An expiry date cannot authorize destructive retirement.

Return the blocked checkpoint, exposed consumers or data, exact failed or missing check,
and the proof needed before the next transition. Avoid reopening unrelated design choices.
