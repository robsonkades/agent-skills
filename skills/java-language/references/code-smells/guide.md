# Diagnose Java-specific design failures

Read for a structural review or interchangeable argument types. Use the smallest
reproducing call and inspect history only when claiming recurring change pressure.
Exclude generated, formatting and bulk-migration churn.

| Signal                  | Prove before recommending a change                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| Same-typed arguments    | A harmful transposition compiles. Show distinct real roles or a unit mismatch.                        |
| Mutable data carrier    | A caller bypasses an invariant or changes a resident key.                                             |
| Long chain or middleman | The caller depends on an unstable representation or a forwarding layer adds no contract.              |
| Repeated dispatch       | A variant can be missed or rules drift across consumers. An exhaustive switch may already protect it. |
| Duplicate code          | One business decision must stay synchronized across copies.                                           |
| Shared scratch field    | Reentry, overlapping use or an exception exposes stale state.                                         |
| Dead symbol             | No supported direct, generated, reflective or serialized consumer requires it.                        |

BAN findings based solely on length, parameter count, principle names or a record
having no methods. State the affected line, concrete consequence, counter-evidence,
smallest correction and a test that could disprove the claim. Keep the requested
mode. Continue authorized fixes without requesting a second approval.

## Verify type confusion

For a proposed typed-identifier fix to a transposition, MUST inspect the
[runner](../../scripts/primitive-obsession/verify.sh) and its
[before](../../scripts/primitive-obsession/Before.java),
[after](../../scripts/primitive-obsession/After.java) and
[invalid call](../../scripts/primitive-obsession/AfterTransposed.java).
With a POSIX shell and JDK 21+ run `sh scripts/primitive-obsession/verify.sh` from
the skill root. It compiles the controls, executes both and requires exactly the
intended compilation failure. Never include the negative source in a normal build.

Check the transfer output, currency rejection and rejected customer/account mismatch.
Different compiler diagnostic keys require inspection, not a pass. Report unavailable
tools. Verify the actual application with distinct source and destination accounts.
Two parameters of the same `AccountId` type can still be swapped.
