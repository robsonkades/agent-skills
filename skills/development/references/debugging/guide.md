# Debugging

## Isolate the failure

1. Establish the expected behavior from a contract, accepted example or known-good case.
   Record observed behavior, input, revision, environment, frequency and impact. Confirm
   the failing check actually exercises the target. For production, apply the production
   evidence gate first.
2. Reproduce safely on the affected candidate with the smallest faithful input. Preserve
   the failing assertion or observation. Compare with a passing neighbor or baseline.
   If reproduction is unsafe or unavailable, trace discriminating evidence to the first
   violated invariant and identify what it rules out.
3. State a falsifiable cause, a competing explanation and a prediction that separates
   them. Change one variable or add bounded observation. If the prediction fails, discard
   or revise the hypothesis. Keep evidence gathering separate from the proposed fix.
4. Propose a corrective change ONLY IF reproduction or isolation supports the causal
   path. Identify the faulty decision and how it produces the symptom. Otherwise report
   uncertainty and the next discriminating check. Diagnosis alone stops here.

## Choose a probe

- **Regression** — Confirm comparable good and bad inputs. Bisect only with a reliable
  discriminator and a safe isolated checkout. Skip unbuildable points. A first bad change
  locates a boundary, it does not explain the mechanism.
- **Intermittent** — Bound repetitions in advance. Preserve seeds, ordering, timing,
  failures and total trials. Use a controlled schedule or trace if available. A green retry
  cannot erase the failure.
- **Check failure** — Distinguish a product defect from setup, wrong selection, stale
  artifacts and a faulty expectation. Change a test expectation only against independent
  evidence of the intended contract.

## Prove the correction

When authorized, change the smallest cause. FORBIDDEN are shotgun edits, swallowing errors,
arbitrary sleeps, disabling checks or widening limits to hide a symptom. Temporary authorized
containment must be labeled separately with its risk and removal condition.

Run the original discriminator again under comparable conditions, then a neighboring case
that must stay unchanged. Prefer a regression test that fails on the old behavior and passes
on the new. If a prior failure was never observed, say so. Report evidence, mechanism,
observed result and residual uncertainty separately. Never claim a confirmed cause from
recovery alone.
