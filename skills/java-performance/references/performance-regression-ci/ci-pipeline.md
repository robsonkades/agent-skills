# Constructing the regression pipeline

## Separate measurement, comparison, and promotion

Use three independently testable components:

1. **Measurement** builds a pinned artifact and emits raw result plus fingerprint.
2. **Comparison** consumes two compatible evidence sets and emits a structured decision.
3. **Promotion** runs only in a trusted context and publishes an immutable baseline.

Separation alone does not establish trust. An authoritative comparator, compatibility policy,
benchmark inventory and enforcement logic must come from a trusted immutable revision and run
outside the candidate's writable environment. PR-owned scripts or background processes can
alter later steps in the same runner. Treat candidate artifacts as hostile data; checksums
establish integrity relative to a manifest, not that measurements are genuine.

## Result bundle contract

Store one immutable bundle per trial:

```text
manifest.json              # schema, commit, digest, epoch, tool/runtime/environment
jmh-result.json            # unmodified JMH output
independent-units.jsonl    # retained fork/session/block-level observations
stdout.txt
stderr.txt
diagnostics/               # JVM/OS evidence required by failure policy
decision.json              # comparator output, not input to later recomputation
```

The manifest identifies the workload/benchmark, measurement population, parameters, metric,
unit, direction, artifact/dataset digests, runner pool, host/CPU/cgroup identity, timestamp
and workflow run/attempt. Include the
applicable harness fields: for JMH, benchmark FQCN, mode, threads, forks, warm-up/measurement,
JMH/JDK identities and JVM arguments; for system trials, their load profile, boundaries,
outcome accounting and deployment/trial identities. Canonicalize and hash the declared
manifest fields. Do not compare merely because JSON benchmark names match.

## Bind evidence to the decision target

Before issuing an authoritative decision, resolve its expected candidate from trusted CI
context. Declare whether the experiment measures the PR head, a test merge, or a release
artifact. Reconcile the repository, actual measured checkout/artifact digest and producing
run/attempt with that target; record the evaluator/policy revision separately. A candidate's
self-reported manifest, PR number, branch name or latest artifact name cannot establish this
binding. A valid checksum does not make an old measurement apply to a different candidate.

GitHub event identities need particular care:

- For an open, mergeable `pull_request`, `GITHUB_SHA` identifies the test merge by default;
  `github.event.pull_request.head.sha` identifies the PR head. Follow the actual checkout.
- A downstream `workflow_run` uses a default-branch `GITHUB_SHA`; resolve the triggering
  measurement run and its artifact rather than treating the evaluator's SHA as the candidate.
- A rerun retains the original event's `GITHUB_SHA` and `GITHUB_REF`. A recent attempt of an
  old run does not establish coverage of a newer PR revision.

Retain both the measured identity and the commit receiving the check. If policy reports a
test-merge result on a PR head, verify that head's relationship to the measured merge and its
base inputs instead of requiring the two SHAs to be equal. Publish only for that validated
target. Evidence for another revision remains historical evidence; an unestablished binding
is invalid for the requested decision, not proof of a performance regression or a reason to
recalibrate the statistical rule. Reuse across identities requires an explicit, evidenced
equivalence policy.

## Comparator contract

The comparator should:

1. validate schema, checksums, finite decision inputs, and expected entries (diagnostic-only
   fields such as unsupported JMH `scoreError` may be non-finite if explicitly handled);
2. enforce the target binding and compatibility/epoch policy;
3. normalize direction so positive means worse;
4. analyze independent blocks/units under the predeclared method;
5. apply MPIR, absolute guardrails, and multiplicity policy;
6. emit every benchmark result and an aggregate decision;
7. return a stable process status.

Partial decision-object illustration; actual entries, digests and calibrated method details
must be supplied. Here log-ratio inference has been back-transformed to positive-worse
relative changes: `mpir`, `effect` and both `interval` bounds share that reported scale.

```json
{
  "schemaVersion": 1,
  "status": "inconclusive",
  "reason": "interval_crosses_mpir",
  "baselineDigest": "sha256:...",
  "currentDigest": "sha256:...",
  "method": "paired-log-ratio-bootstrap-by-session",
  "effectScale": "signed-relative-change",
  "mpir": 0.05,
  "effect": 0.043,
  "interval": [0.011, 0.071],
  "multiplicity": "holm-critical-family",
  "entries": []
}
```

Use separate statuses for `pass`, `regression`, `invalid`, and `inconclusive`. A new optional
benchmark can be `unbaselined`; disappearance of a required benchmark is invalid. Invalid
decision inputs, duplicate keys, incompatible units, empty input, or unknown schema must not
be silently skipped.

### Aggregate decisions without hiding a critical result

Choose the suite contract before seeing its deltas:

- **Every critical benchmark must pass:** require valid passing evidence for every required
  entry under the declared joint decision policy. A confirmed critical regression blocks;
  remaining invalid/inconclusive entries prevent a complete pass. Define status precedence
  when both occur and retain every reason, rather than erasing the regression or the missing
  evidence to fit one status. Diagnostic-only entries remain reporting results.
- **A composite objective may trade components:** specify its population, compatible units,
  normalization, weights and margin in trusted versioned policy. Analyze that composite using
  the experimental blocks and dependence structure; averaging point estimates or interval
  endpoints is not a substitute for its uncertainty calculation. Required per-component
  guardrails still apply. Do not drop a missing positive-weight component and renormalize the
  survivors, or change weights after seeing a regression.

Arithmetic illustration, not calibration evidence: two latency ratios of `1.30` and `0.70`
have mean `1.00` and geometric mean about `0.954`, while the first operation is 30% slower.
Neither summary rules out that critical regression. Conversely, a declared total-duration
objective for one execution of each operation can remain unchanged if both baseline durations
are equal; it need not fail solely because one component slowed when no component budget was
required. Use the uncertainty rule for the actual objective, not these point values alone.

An aggregate of normalized ratios is not automatically production cost or tail latency.
[SPEC CPU 2017](https://www.spec.org/cpu2017/Docs/overview.html) defines geometric
aggregation for its own overall score; that choice does not establish a per-benchmark guarantee
or a universal CI acceptance rule. Validate one slow critical entry plus unrelated speedups,
missing components, and changed weights in addition to all-pass fixtures.

## JMH configuration is an experimental input

Do not copy a universal annotation block. Choose forks, warm-up, measurement time, threads,
heap, collector, and parameters through benchmark validation and gate calibration. Record
the effective command line even when annotations supply defaults.

For a controlled microbenchmark profile, a command may look like:

```bash
java -jar target/benchmarks.jar \
  -f 4 -wi 5 -i 8 \
  -rff results/jmh-result.json -rf json \
  'com.example.CriticalPath.*'
```

Those numbers are examples, not recommended defaults. A target-like profile may deliberately
retain production heap/collector ergonomics. Different JDKs or flags may be a predeclared
part of the release treatment: measure the whole bundle without attributing the result to
application code alone. Use a factorial design when separating effects is required; apply
the compatibility/epoch policy to unplanned differences and invalid controls.

JMH's aggregate `score`, `scoreError`, and `scoreUnit` are useful report fields. They are not
a substitute for retaining the observations and block identities required by the declared
comparison.

## Safe Bash status capture

GitHub documents explicit `shell: bash` as `bash --noprofile --norc -eo pipefail {0}`. A
failing comparator in `compare | tee report` therefore exits at the pipeline before the next
line can read `PIPESTATUS`. Capture deliberately:

```bash
set +e
python3 scripts/compare_benchmarks.py \
  --baseline results/baseline \
  --current results/current \
  2>&1 | tee results/comparison.txt
pipeline_status=("${PIPESTATUS[@]}")
compare_status=${pipeline_status[0]}
log_status=${pipeline_status[1]}
set -e

printf 'exit_code=%s\n' "$compare_status" >> "$GITHUB_OUTPUT"
printf 'log_exit_code=%s\n' "$log_status" >> "$GITHUB_OUTPUT"
exit 0
```

The step exits zero only to allow unconditional report/artifact steps to run; a later policy
step interprets both codes and artifact availability. Logging/upload failure must not silently
become a valid pass when retained evidence is required. Capture `PIPESTATUS` immediately—any subsequent command
overwrites it. If the comparator may be killed before producing a decision, the policy step
must map missing output to `invalid`, not pass.

An alternative is to avoid the pipe: redirect comparator output to a file, capture `$?`
inside a `set +e` region, then display the file. Prefer the simplest pattern that the
repository tests on its actual shell.

## Workflow sketch

This is an **untrusted diagnostic screen**, not an authoritative merge gate: the candidate
controls the scripts in this checkout. Its apparent green result must not satisfy the trusted
required check or promote a baseline. Pin action SHAs and permissions under repository policy;
the self-hosted label below must resolve to a disposable isolated runner, not a persistent host.
Use the project's declared Java baseline; 25 below is only an example.

```yaml
name: performance-screen

on:
  pull_request:

permissions:
  contents: read

jobs:
  measure:
    runs-on: [self-hosted, perf-screen]
    steps:
      - uses: actions/checkout@<pinned-sha>
        with:
          persist-credentials: false
      - uses: actions/setup-java@<pinned-sha>
        with:
          distribution: temurin
          java-version: '25'
      - name: Restore dependency cache only
        uses: actions/cache/restore@<pinned-sha>
        with:
          path: ~/.m2/repository
          key: m2-${{ runner.os }}-${{ hashFiles('**/pom.xml') }}
      - name: Build and measure untrusted candidate
        run: ./scripts/run-performance-trial.sh results/current
        shell: bash
      - name: Obtain read-only trusted baseline
        run: ./scripts/fetch-verified-baseline.sh results/baseline
        shell: bash
      - name: Compare and preserve status
        id: compare
        run: |
          set +e
          ./scripts/compare-performance.sh results/baseline results/current \
            2>&1 | tee results/comparison.txt
          pipeline_status=("${PIPESTATUS[@]}")
          status=${pipeline_status[0]}
          log_status=${pipeline_status[1]}
          set -e
          printf 'exit_code=%s\n' "$status" >> "$GITHUB_OUTPUT"
          printf 'log_exit_code=%s\n' "$log_status" >> "$GITHUB_OUTPUT"
        shell: bash
      - name: Upload evidence
        if: always()
        uses: actions/upload-artifact@<pinned-sha>
        with:
          name: performance-evidence-${{ github.run_id }}-${{ github.run_attempt }}
          path: results/
      - name: Enforce policy
        if: always()
        env:
          STATUS: ${{ steps.compare.outputs.exit_code }}
          LOG_STATUS: ${{ steps.compare.outputs.log_exit_code }}
        run: ./scripts/enforce-performance-status.sh "$STATUS" "$LOG_STATUS"
        shell: bash
```

The promotion workflow is separate and triggered from trusted trunk/scheduled/manual policy.
It rebuilds or verifies the artifact, rejects incompatible/invalid evidence, and publishes a
content-addressed baseline plus provenance.
Authoritative evaluation also needs a clean isolated environment and trusted evaluator code;
never execute candidate-provided scripts during privileged artifact processing. A digest-verified
candidate is still executable untrusted code. Confirm benchmark/harness changes under the
established trust policy rather than accepting candidate-reported values as attested measurements.
The shown `pull_request` workflow uses the default `opened`, `synchronize` and `reopened`
activity types, so `github.ref == 'refs/heads/main'` cannot enable promotion there. A workflow
explicitly subscribing to `closed` can receive the destination branch ref after a merge;
check `github.event.pull_request.merged` when handling that case. That ref alone does not
establish promotion authority or validate the measured artifact: retain the trusted promotion
and evidence-binding requirements above.

## Trust boundary

Performance jobs execute repository code and benchmark payloads. For fork/untrusted PRs:

- expose no secrets or write-capable repository token;
- do not run untrusted code on persistent self-hosted infrastructure unless it is ephemeral,
  isolated, and rebuilt between jobs;
- use restore-only dependency caches and treat restored content as untrusted executable
  input;
- never let the PR upload/replace the trusted baseline;
- do not use `pull_request_target` to check out and execute the PR in privileged context;
- verify baseline digest/provenance after download;
- pin third-party actions according to policy.

GitHub-hosted ephemeral runners may be safer for untrusted code but noisier for small-effect
measurement. That favors an unprivileged screen followed by controlled confirmation of an
already-built, verified change—not weakening the trust boundary of a dedicated runner.

## Artifact and baseline transport

CI dependency caches are not a baseline registry: eviction, fallback keys, branch scope, and
unsigned restored contents make them unsuitable as the source of truth. Use an artifact or
object registry with immutable names/digests, retention policy, access control, and
provenance. Keep dependency caching separate.

Downloading “the latest artifact named baseline” is ambiguous when workflow runs, attempts,
branches, and expiry coexist. Resolve an explicit promoted manifest or commit and verify its
digest. Bootstrap is a calibration state, not a pass: collect history until the policy has
enough evidence.

## End-to-end validation matrix

Select cases that establish the behavior being changed or claimed. An existing adequate gate
or narrow shell/statistics review may reuse its evidence; local checks cannot establish real
workflow permission, cancellation or artifact-service behavior.

| Scenario                                                  | Expected result                                             |
| --------------------------------------------------------- | ----------------------------------------------------------- |
| Compatible no-change trials                               | Calibrated pass/inconclusive distribution                   |
| Injected effect below MPIR                                | Usually pass or inconclusive per declared error rate        |
| Injected effect exactly at MPIR                           | Calibrated boundary decision rates; often inconclusive      |
| Injected effect at declared above-MPIR alternative        | Target detection power under confirmation rule              |
| Missing/malformed/empty baseline                          | Invalid; no promotion                                       |
| Unit, mode, JDK, or epoch mismatch                        | Invalid or explicit recalibration path                      |
| Comparator exits 1 through `tee`                          | Report uploaded; policy blocks                              |
| Comparator crashes/exits 2                                | Report uploaded; policy fails closed or routes by policy    |
| Comparator passes but tee/upload fails                    | Preserve failure status; required evidence loss cannot pass |
| Evidence remains inconclusive                             | No fabricated pass; bounded escalation/retry                |
| Required benchmark disappears                             | Invalid unless removal approval is supplied                 |
| Runner cancellation/timeout/OOM                           | Outcome retained with diagnostics                           |
| Untrusted PR attempts baseline write                      | Denied                                                      |
| PR rewrites comparator/enforcer or forges its JSON result | Diagnostic output cannot satisfy authoritative check        |
| Authentic old-run bundle is submitted for a new target    | Invalid for new target; preserve the original evidence      |
| Measured merge maps to reporting head under policy        | Continue comparison; unequal SHAs alone are not invalid     |
| Gradual series of sub-MPIR changes                        | Champion/guardrail trend detects budget exhaustion          |

Before claiming deployed enforcement behavior, validate the real trigger and permissions
under an authorized isolated CI procedure. Exercise relevant cancellation and artifact-upload
paths: “always” does not make a step immune to every job termination mode. If that execution
is unavailable or outside scope, report the remaining gap without launching a workflow.

## Operational review

- Track gate duration, queue wait, cost, invalid/inconclusive rate, false alerts, confirmed
  regressions, and time to diagnosis.
- Quarantine a demonstrably invalid benchmark with an owner and policy-defined return/review condition; do not silently
  remove it from the family.
- Reassess calibration after runner/JDK/harness/data changes; repeat it when assumptions or
  operating characteristics no longer match. Challenge the gate with known injected regressions
  under its declared monitoring policy.
- Preserve raw evidence long enough to investigate drift; summaries alone cannot repair a
  flawed model.
- Make overrides explicit, authorized under existing policy, and linked to the accepted
  performance budget or follow-up work, including any required expiry or reassessment condition.

## Authoritative references

- [GitHub Actions workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) — shell invocation and step semantics.
- [GitHub Actions secure-use reference](https://docs.github.com/en/actions/reference/security/secure-use) — untrusted checkout, action pinning, and self-hosted runner risks.
- [GitHub Actions dependency caching](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching) — cache scope and poisoning considerations.
- [GitHub Actions artifacts](https://docs.github.com/en/actions/tutorials/store-and-share-data) — artifact retention and transport primitives.
- [GitHub Actions events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) — `pull_request` and `workflow_run` commit identities.
- [GitHub Actions reruns](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) — original event SHA/ref retained across attempts.
- [GitHub check runs](https://docs.github.com/en/rest/checks/runs#create-a-check-run) — a check is created for a specific commit.
- [OpenJDK JMH](https://github.com/openjdk/jmh) — authoritative harness source and samples.
