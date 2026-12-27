# Reach and characterize legacy behavior

1. Identify the caller and the change that needs protection. Trace the observable
   value, exception, mutation, resource acquisition, persisted state or emitted
   message affected. Start at the closest reachable entrypoint that retains those
   effects. **NEVER** expose a private method for a test.
2. Pin a representative result under controlled inputs before restructuring. Mark
   what was observed separately from what was required. Preserve existing failures.
   For large output, scrub only irrelevant variation. Confirm a meaningful difference
   still fails. Never approve an unexplained snapshot.
3. If blocked, name the blocking line and where a test can supply a controlled
   dependency. Try an existing constructor, provider or supported configuration.
   ONLY IF a production change is authorized and necessary, add the smallest seam.
   Preserve callers, initialization order, dispatch, failure timing, time zone and
   resource ownership. A per-call connection needs a per-call acquisition path.
4. Exercise the real decision through that seam. Use distinct responses to expose
   the wrong lookup. Check the retained production selection separately when safe.
   If pre-change execution was impossible, explain the preservation argument and
   remaining gap. Never infer before/after equivalence from one post-change run.
5. Verify a relevant fault is detected. Restore global state and close resources
   on every path. Separate any later behavior correction from the seam change.

## Bundled example only

When explicitly validating the example, copy the entire fixture to a disposable
directory. Use a POSIX shell, `sed`, `grep`, `mktemp` and JDK 21+. From that copy,
inspect [Before.java](../../scripts/renewal-service/Before.java) and
[After.java](../../scripts/renewal-service/After.java), then run
`sh verify.sh`. The original constructor must fail before the date read. The new
path must preserve that failure and exercise the fixed clock. Require all four
negative controls to fail at their named assertions. No database is involved.
