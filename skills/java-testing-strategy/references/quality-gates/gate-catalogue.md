# The gate catalogue

Placement below is a starting point within the required-check policy. Measure elapsed and queue
time, cold/warm runs, scope and versions before comparing cost. Classify actual reports as defects,
policy violations, false positives or invalid runs; neither runtime nor noise is a tool constant.

| Gate                     | Evidence provided                                                  | Candidate placement                                      |
| ------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------- |
| Compile                  | Syntax/type errors in compiled sources for the selected toolchain  | Local / PR                                               |
| `-Xlint:all -Werror`     | Enabled javac warnings, promoted to errors                         | Local / PR after adoption review                         |
| Format check             | Drift from configured formatting                                   | Local / PR                                               |
| Unit tests               | Violations of exercised assertions and contracts                   | Local fast subset / PR                                   |
| Error Prone              | Configured source-level bug-pattern findings                       | PR                                                       |
| NullAway                 | Nullness findings within configured analysis scope                 | PR                                                       |
| SpotBugs                 | Configured bytecode-level bug-pattern findings                     | PR / main according to risk                              |
| Architecture tests       | Violations of encoded rules over imported classes                  | PR                                                       |
| Integration tests        | Exercised schema, SQL, wiring and transaction behavior             | PR                                                       |
| Dependency vulnerability | Inventory matches against a vulnerability feed, requiring triage   | Changed dependencies on PR / scheduled inventories       |
| Contract verification    | Violations of exercised consumer expectations                      | PR (producer side)                                       |
| Performance regression   | Changes in measured metrics under the gate's comparison protocol   | Calibrated PR / main (java-performance (CI regressions)) |
| Reproducible build check | Byte differences across specified builds                           | Release                                                  |
| SBOM generation          | Inventory artifact; generation alone establishes no safety verdict | Release                                                  |

## Compiler-level gates

When compiler diagnostics cover the target defect class, use that existing mechanism before
adding a redundant analyser. Measure incremental compile/analysis cost in the actual build.

`-Xlint:all -Werror` promotes every javac warning to a build failure. Verified on JDK 25: a raw
`List` produces `warning: [rawtypes] found raw type: List`, and with `-Werror` the build stops
with `error: warnings found and -Werror specified`.

If enabling it exposes a large existing backlog, ratchet per module as each is cleaned, or
enable specific categories (`-Xlint:rawtypes,unchecked`) and add categories over time.
Do not create a baseline when the existing code already passes or the findings can be fixed safely.

**Error Prone** hooks into javac and adds several hundred bug patterns — `==` on boxed types,
format-string mismatches, misused `Optional`, ignored return values. Triage a representative sample
and measure compile cost before rollout. **NullAway** rides on it and enforces
nullability contracts, including JSpecify with appropriate version/configuration. Other checkers
also enforce nullness; annotations alone do not. Inspect supported javac/annotation versions and
configured analysis scope before adoption (`java-language`, null safety).

## Static analysis on bytecode and source

**SpotBugs** analyses bytecode for configured bug patterns, including unclosed
resources on exception paths, inconsistent synchronisation, exposure of internal
representation. Select placement from measured cost and when the risk must be caught; a check
run only on main cannot block the original merge. Review exclusion files like code.

**Checkstyle** and **PMD** overlap with formatting and with the smell catalogue. Inspect enabled
rules against the team's defect and style policies, then triage representative findings.
Keep useful defaults when they fit; tune demonstrated false positives or irrelevant rules
under the existing policy. A default rule set is not evidence of either useful detection or noise.

Enforce the agreed formatting with the project's formatter, such as Spotless configured with
google-java-format or palantir-java-format. For CI enforcement, use its check mode against the
submitted revision. With Spotless Maven, `spotless:check` reports violations; `spotless:apply`
repairs files and can succeed even when the input violated the rules. Use the repair goal for
authorized edits, review the resulting diff, then check again. Running apply followed by check
only establishes that the repaired workspace passes; it does not establish that the submitted
files passed. Keep those edits reviewable rather than letting a gate silently repair its own
input. See the [Spotless Maven check/apply contract](https://github.com/diffplug/spotless/tree/main/plugin-maven#readme).

## Test gates

Use a fast relevant subset locally when it helps feedback; required CI must independently run
the selected checks because local hooks may not execute. Choose broader unit/integration coverage
from risk and measured cost ([Test strategy](../strategy/guide.md)). For database integration checks, use the real
engine via Testcontainers or an equivalent isolated engine. They exercise selected schema/SQL behavior,
not every migration state, query or production configuration.

Inspect lifecycle bindings, not just the command's name. Maven Failsafe (reviewed at 3.5.4)
records integration-test failures during `integration-test` and defers their enforcement to
`verify`, allowing `post-integration-test` teardown first. Stopping at `mvn integration-test`
can therefore return success despite failed assertions and omit teardown. With both Failsafe
goals configured, invoke `verify` through the project's established Maven command/wrapper;
check active profiles, selected modules, test filters and skip/failure-ignore settings.
Prove that a representative failing integration test makes the final gate fail and that
configured teardown runs. A report upload or report-generation goal does not enforce results.

Two failure modes specific to test gates:

- **Flaky tests**, which convert a red build into "run it again" and destroy the signal for
  every other gate. Quarantine is a stopgap with an expiry date, not a resting place
  ([Test design](../test-design/guide.md)).
- **Coverage thresholds**, which measure execution rather than verification. Report coverage on
  the diff for the reviewer to read; if a threshold is required, pair it with meaningful
  behavioral assertions and reviewed exclusions rather than treating it as sufficient quality.

## Dependency and supply-chain gates

A CVE in a transitive dependency on a path you never call may still require investigation.
Separate feed matches from applicability and exploitability. Scan changed dependencies on PRs as
required by risk/policy and scan deployed/main inventories on a schedule for newly disclosed
issues. Triage severity, reachability, environment and fix availability with an owner, and record accepted risks with an expiry date so
"accepted" does not silently become "forgotten".

Automated dependency updates (Renovate, Dependabot) complement scanning and tests by reducing
upgrade backlog. Currency alone does not establish safety or eliminate newly disclosed vulnerabilities.

**Maven Enforcer** is worth one rule most teams miss: dependency convergence. Two versions of
the same dependency requested along different tree paths expose conflicting expectations.
Maven normally mediates to one version; convergence does not mean both versions were on the
runtime classpath, nor does satisfying it prove binary compatibility.

## Release gates

- **Reproducible build**: independently rebuild specified artifacts from recorded inputs and
  compare bytes. `project.build.outputTimestamp` controls timestamps in supporting Maven plugins;
  plugin versions, generated content, environment and archive ordering can still differ. Confirm
  the deployed artifact digest/provenance separately; two matching local builds do not identify
  what production is running.
- **SBOM** (CycloneDX, SPDX): generation supplies inventory, not a dependency-safety verdict.
  When the release contract requires that evidence, gate on its declared properties: fresh output
  for the release artifact, accepted format/schema, intended module/dependency scope and traceable
  artifact identity. Inspect generator skip/exclusion settings and compare the inventory with the
  expected packaged components; schema validity alone cannot establish complete coverage.
  For example, omitting a required runtime dependency is a gap even when the document validates;
  excluding a test-only dependency may be correct for a runtime-only inventory.
  Make failed or missing evidence fail the required release result. Check the validator's exit
  behavior: the [CycloneDX CLI](https://github.com/CycloneDX/cyclonedx-cli#validate-command) documents
  `--fail-on-errors` for nonzero validation failures; verify the installed version's contract.
  The [CycloneDX Maven generator](https://cyclonedx.github.io/cyclonedx-maven-plugin/makeAggregateBom-mojo.html)
  exposes scope and skip controls, whose effect must match the project's inventory requirement.
  These checks establish the exercised evidence contract, not vulnerability absence, exploitability
  or what was actually deployed; retain the separate scan and deployment-provenance checks.

## Ratcheting a gate onto an existing codebase

1. Run it and classify severity, correctness and repair cost. A finding count does not set scope.
2. Where staged adoption is justified, **baseline**: record current violations in a file the tool reads, fail only on new
   ones where the tool supports reliable finding identity. Diff-only analysis can miss cross-file
   defects; run the complete relevant analysis and compare findings when possible. Do not baseline
   an urgent exploitable defect merely because it predates the change.
3. Give the baseline an owner and a direction — findings removed when a file is touched
   anyway. A baseline nobody shrinks is a permanent exemption with extra steps.
4. Batch fixes by independent behavior and verification. A deterministic mechanical rewrite may
   be reviewable at scale; separate semantic repairs and preserve generated-change provenance
   rather than deciding solely by finding count (`java-language`, refactoring).

## Updating gates from observed failures

Start with the escaped change, intended contract and retained run evidence. A production incident
does not by itself show that another tool is needed; locate where prevention failed:

| Evidence                                                             | Adjustment to investigate                                                                                                                        |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Relevant check was excluded or never triggered                       | Repair selection, dependency mapping or event configuration; test that the escaped change selects it.                                            |
| Checker found the defect, but merge/release proceeded                | Repair result propagation or required-check enforcement; adding more assertions cannot fix a swallowed exit status.                              |
| Check ran successfully with the intended scope but missed the defect | Identify the missing rule, assertion, input state or environment; choose targeted detection evidence rather than automatically raising coverage. |
| Passing result described different code, artifacts or tool inputs    | Repair revision/provenance and input freshness before relying on the result.                                                                     |
| A claimed failure is not reproducible with comparable inputs         | Preserve each attempt and investigate flakiness, infrastructure and changed inputs before weakening the rule.                                    |

Choose a focused repair and its owner. Reproduce the relevant failure with a safe fixture or
historical change, then verify the repaired gate rejects it and still accepts a legitimate case.
Record unavailable reproduction conditions rather than claiming the production defect is now
prevented. Route test design, debugging and performance threshold work to their existing owners.

For subsequent changes, review invalid runs, confirmed useful findings, bypasses and queue/runtime
under comparable scope and inputs. Raw finding counts and absence of recent incidents alone do
not establish detection quality. Revisit baselines and suppressions after rule, dependency or
toolchain changes; do not silently regenerate them to absorb newly visible defects. Treat fewer
escapes or lower feedback cost as hypotheses until later evidence supports them.

This feedback procedure applies the follow-through principle in
[Google SRE postmortems](https://sre.google/sre-book/postmortem-culture/): corrective actions must
be reviewed and followed up. The gate-specific diagnosis and validation above are workflow
guidance, not a claim that one gate set guarantees incident prevention.

Primary references: [Maven dependency convergence](https://maven.apache.org/enforcer/enforcer-rules/dependencyConvergence.html),
[Maven reproducible builds](https://maven.apache.org/guides/mini/guide-reproducible-builds.html), and
[NullAway](https://github.com/uber/NullAway), [Error Prone installation](https://errorprone.info/docs/installation),
and the [JDK 25 javac manual](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javac.html).
For lifecycle enforcement, see the [Failsafe 3.5.4 introduction](https://maven.apache.org/surefire-archives/surefire-3.5.4/maven-failsafe-plugin/index.html)
and [goal bindings](https://maven.apache.org/surefire-archives/surefire-3.5.4/maven-failsafe-plugin/usage.html).
Tool compatibility and configured scope require local verification; the compiler's runtime and
the application's target release are separate constraints.
