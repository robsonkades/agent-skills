# Build a gate that can fail

Start from an authorized predicate. Inspect the repository's existing toolchain, pinned
versions, test discovery and failure propagation. Reuse the smallest check that observes
the actual property. Preserve current compiler targets and dependency policy.

## Bind the evidence

Record the standard ID, protected subjects and exclusions, predicate, threshold source,
execution command, required inputs, expected output, tier, action point and owner.
Choose the earliest reliable site.

| Property                      | Gate                                                               | Missing evidence to exercise                     |
| ----------------------------- | ------------------------------------------------------------------ | ------------------------------------------------ |
| Forbidden dependency or cycle | Build graph or production bytecode in PR                           | Drop one required module                         |
| Schema and wire contract      | Compare released artifacts and execute supported peer pairs        | Omit a required reader version                   |
| Dependency or license policy  | Check the resolved shipped inventory on change and on feed refresh | Remove inventory, license metadata or feed       |
| Recovery or latency           | Representative scheduled or pre-release check                      | Remove required samples or disable the probe     |
| Runtime behavior              | Monitor eligible events over the agreed window                     | Simulate absent or stale telemetry               |
| Waiver lifetime               | Validate protected records on change and daily                     | Expire one record without changing the candidate |

1. Bind the result to the evaluated revision or artifact, rule configuration, graph,
   environment, observation window and evidence source. Invalidate cached results after
   material changes, including a changed external feed.
2. Compare expected versus examined subjects. Require proof the intended tests ran.
   A successful enclosing job, an empty report or zero matching classes cannot pass.
3. Exercise a compliant fixture, a compiling violation and unavailable evidence. Restore
   the valid fixture and rerun. Require the intended assertion or classification.
   A dependency-resolution error cannot stand in for a detected violation.
4. Observe the actual response. For HARD BLOCK require a failing required check at the
   decision point. For WARN verify delivery and assigned action. For ADVISORY expose the
   evidence. Confirm suppressed findings remain visible with their exact waiver.
5. For a noisy gate test the measurement first. Record sampling, false positives,
   missed violations and runtime cost. NEVER change the baseline, repeat until green
   or quietly downgrade severity to bypass a failure.

## CI integration

For implementation return a runnable command and the exact job change. Adapt this
shell step to an existing CI job using trusted tooling and fresh, job-local inputs.
The example evaluates hard gates using the bundled waiver format. The scanner must
export **all** findings before suppressions. It must fail on collection errors.

```sh
set -eu
: "${GOVERNANCE_SKILL:?}" "${POLICY:?}" "${REPORT:?}" "${CANDIDATE:?}"
node "$GOVERNANCE_SKILL/scripts/check-waivers.mjs" "$POLICY" "$REPORT" --revision="$CANDIDATE"
```

- Run after the collector in an isolated job. Remove any success fallback, swallowed
  pipeline status or allow-failure setting on the blocking path. Ensure failed
  prerequisites cannot yield a successful required result.
- Bind the required result to the candidate being merged or released, including a merge
  queue candidate when used. Exercise an in-scope change that previously skipped the job.
  Make out-of-scope decisions explicit and report their reason.
- Schedule the policy-only invocation daily with current UTC time. Route a nonzero result
  to the owner and recheck active waivers before release, even for unchanged commits.
- For a native gate without waivers, propagate its failure directly. Do not translate
  build failures into synthetic findings. Keep blocking status distinct from report upload.
- If implementation is outside scope, supply a targeted patch or command proposal and
  expected signals. Label it unexecuted until a real run confirms detection and response.
