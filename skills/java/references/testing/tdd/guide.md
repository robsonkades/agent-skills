# Test-first execution

Apply when test-first work is requested. For a tests-only request, leave production
unchanged and report any exposed defect.

1. **Select one behavior.** Write down the requirement, boundary, distinguishing
   example and existing behavior to preserve. Use the project's focused selector.
2. **Observe red.** Add the smallest test reaching the real entrypoint. Run it before
   implementing the behavior. Record the failing case and reason. A missing API
   can establish a compile failure. Rerun after adding the declaration to observe
   the behavioral failure. Repair unrelated setup, discovery or fixture errors first.
3. **Resolve surprises.** If already green, check the selected cases, the path and
   the assertion. Reuse adequate coverage. If the expectation conflicts with the
   contract, correct it from independent evidence. Never weaken it to obtain green.
4. **Reach green.** Make the smallest authorized change satisfying the contract.
   Rerun the same selector with the same boundary and inputs, then the affected
   tests. A pass under a different profile may exercise a different path.
5. **Refactor while green.** Rerun after each meaningful change. Repeat for the next
   distinct boundary or failure. Check the remaining scenario list before finishing.

Report the observed red reason, green result and post-refactor checks. Label a
test-after check, characterization or mutation by its actual method. **NEVER**
reconstruct a test-first history from a passing run.
