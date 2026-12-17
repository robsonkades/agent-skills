# Modernization roadmap

<!-- current-implementation-status:start -->

> **Current implementation snapshot:** 229/305 complete, stopped implementation handoffs; 76 packages remain pending in this snapshot. 176 accepted handoffs have distributed changes observed by the coordinator; 53 report no changes needed. All 305 packages appear individually in [04](04-current-repository-audit.md) and [08](08-skill-by-skill-plans.md). Historical assessments do not fill current-review gaps. The source baseline includes 18 packages with pre-existing changes. The [Spring checkpoint](../skill-review-implementation-2026-11-30.md#spring-boot) records the successful isolated run and two remaining failures in the full working tree. Snapshot reports SHA-256: `2a586ef2db5725149ac0a9a838a99b1b4b62b70df3ea198fe8d5090ab10bf220`.

<!-- current-implementation-status:end -->

This roadmap implements the evidence and gaps in [the repository audit](04-current-repository-audit.md) and [gap analysis](05-gap-analysis.md), using [the target architecture](06-target-architecture.md) and [evaluation framework](09-evaluation-framework.md). It covers all 305 catalog skills through their individual plans in [08](08-skill-by-skill-plans.md). The original 2026-11-21 investigation did not modify skills; subsequent checkpoints record their own scope. Proposed benefits remain hypotheses until measured.

The repository already has a useful package architecture, domain expertise, structural tests, adapter projections and isolated CLI tests. Modernization should use those existing boundaries and strengthen missing ones when the proposed change requires them. A package that needs no supported correction can remain unchanged; an assessment and relevant regression case are useful outcomes without a rewrite.

## Current execution scope — 2026-11-30

The user subsequently authorized supported edits and explicitly superseded the original prompt's no-modification restriction. The current assignment covers **every catalog skill**, including adequate, small and experimental packages, in all ten dimensions. Fresh findings precede local implementation; adequate decisions remain intact. The [implementation record](../skill-review-implementation-2026-11-30.md) tracks the current round. The earlier research-only scope and its 33 follow-ups remain historical evidence, not a current prohibition or a substitute for fresh inspection.

Use one `skill-reviewer` per assigned package with bounded concurrency and exclusive write ownership. Every current assessment inspects the complete package, including preserved assignment-time changes and supporting files; unchanged historical bytes do not themselves prove a fresh review. Keep `skill-engineering` and the review method frozen during the batch. Reviewers report local checks, committed/assignment/final versions, source limits and `writesStopped: true`. The coordinator handles shared corrections, the ten documents, coverage, registry regeneration and final repository verification after all writers stop.

F05 remains an incomplete evaluation workstream, not a prerequisite for implementing a technically supported correction. Behavioral, activation and token-efficiency claims still require corresponding runtime evidence. The smaller future pilot controls experimental cost; it does not replace complete catalog assessment or imply that its cases have been executed. Commit, publication, real-agent installation and paid model evaluation remain outside this round's authorization.

Current integration order is: finish package-owned corrections and checks; close all writing processes; reconcile coordinator actions and version contracts; regenerate the index; execute final `npm run verify`; then reconcile the current documentation snapshot against all 305 accepted handoffs and actual global results. Shared local integration already corrected reference/dependency classification, test discovery, suggests documentation and CI smoke opt-in, with 51 local tests passed. This is not final catalog verification. The detailed changes and acceptance are in [05](05-gap-analysis.md#current-implementation-reconciliation).

## Prioritization and decision rules

The checkpoints below are historical prerequisite work, including the 584-test checkpoint; they do not report the final verification of this implementation round. Phase estimates and the original gap matrix remain the planning baseline rather than claims that the whole roadmap has been delivered. Current status is the snapshot above and the package-specific dispositions in [08](08-skill-by-skill-plans.md).

### Implementation checkpoint — 2026-11-21

**G04 completed: honest audit reporting.** [The generator](../../scripts/build-audit-reports.mjs) now emits source observations and explicit unmeasured evaluation status. Synthetic quality scores, inferred before/after gains, expert classifications and invented technical-review conclusions were removed. The legacy `SKILL-SCORES.md` path is retained so regeneration overwrites old scorecards; the JSON summary no longer contains synthetic score fields.

The report identifies its generation time and resolved HEAD baseline, counts staged and unstaged differences together, separates binary changes and untracked files from tracked text line counts, and limits inventory to existing Git-visible regular source files. It does not claim that those files are the validated installation payload. Missing taxonomy entries remain visible as uncategorized.

Validation for this checkpoint:

- Four new [integration tests](../../scripts/build-audit-reports.test.mjs) passed. The same suite failed against an isolated copy of the previous generator for the relevant reporting, inventory and taxonomy contracts; dependency setup was preserved.
- An isolated local checkout of the catalog produced reports for **305 skills and 1,609 source files**, including **47 uncategorized skills**, with evaluation status `not-measured`. Generated reports stayed outside the working repository.
- `npm run verify` passed: build, seven-package boundaries, lint, formatting, registry/version checks and **397 tests**, with zero failures or skips. Execution was on Windows with Node v25.6.1; other runtime/platform combinations were not executed here.
- No skill contents, registry entries, real agent configuration or shared Git state were changed. Temporary fixture commits established test baselines only inside disposable repositories. Subsequent checkpoint documentation received focused formatting checks.

This completed one implementation ticket, not the broader modernization or a behavioral benchmark. G01/F01 was the next foundation at this checkpoint; its subsequent result is recorded below.

### G01 implementation checkpoint — 2026-11-21

**G01/F01 completed: full catalog validation.** [The catalog command](../../scripts/validate-catalog.mjs), exposed as `npm run catalog:check`, checks every immediate package directory using the existing strict loader, package validator and registered adapters. It preserves loader diagnostics, reports warnings without promoting them to errors, continues after individual package failures, and rejects empty catalogs and linked package entries. A minimal composition-root context avoids user configuration loading and agent detection.

[The shared gate](../../scripts/catalog-validation.mjs) also runs before registry generation or freshness checking. Existing dependency, suggestion, routing and description-agreement checks remain additional requirements. Both direct registry-script execution and the existing local/CI registry step therefore receive the full validator; a duplicate catalog step is unnecessary. Invalid packages cannot cause the registry to be overwritten.

Validation for this checkpoint:

- The real catalog passed with **305 packages, zero errors and zero warnings**; registry freshness remained unchanged.
- Sixteen new [catalog integration tests](../../scripts/validate-catalog.test.mjs) and all ten existing registry tests passed. Coverage includes both adapters, strict loader and document findings together, incomplete packages, warning-only results, isolated configuration, workflow nonexecution, traversal declarations, linked resources/package roots and aggregate exit-code precedence. Windows junction cases executed rather than being skipped.
- An isolated regression fixture containing an unknown manifest key and missing entrypoint name was accepted by the HEAD registry builder, which overwrote a sentinel index. The new builder reported both rules, exited with validation status 3 and preserved the sentinel. Both comparisons used the same fixture and built package dependencies; only temporary import URLs were adjusted.
- `npm run verify` passed: build, seven-package boundary checks, lint, formatting, full catalog/registry checks, version checks and **413 tests across 70 suites**, with zero failures or skips. This run used Windows, Node v25.6.1 and npm 11.9.0; other platform/runtime combinations remain unexecuted.
- SHA-256 comparison confirmed all **1,609 original skill files** unchanged. No registry entry, real agent configuration or shared Git state was changed. The ten planning documents still contain 305 unique assessments and plans, twenty reference analyses and twenty patterns. Subsequent checkpoint documentation received focused formatting and link checks.

This closes the structural validation gap; it does not demonstrate agent activation, task accuracy or token-efficiency gains. G02/F02 was the next planned foundation at this checkpoint; its result follows.

### G02 implementation checkpoint — 2026-11-29

**G02/F02 completed: version immutability against an independent baseline.** [The version checker](../../scripts/check-version-bumps.mjs) accepts `--base-ref <ref>` or `--base-registry <file>` and identifies the resolved commit or file hash. Local default behavior remains the committed HEAD registry for uncommitted edits. Missing or unusable baselines now fail instead of returning a successful skip.

In GitHub Actions the checker automatically uses the PR's base SHA, the branch push's `before` SHA, or a preceding release for tag pushes and manual runs. Release selection starts at `HEAD^` along first-parent history, excluding all tags on the candidate and tags belonging only to merged side branches. CI now runs the version check explicitly; release verification reaches it through `npm run verify`. Both relevant checkout steps fetch full history and tags. [The contributor policy](../../CONTRIBUTING.md#version-check-baselines) documents selection, explicit overrides, shallow clones, unavailable history, initial branches/releases and the snapshot's coverage limits.

Validation for this checkpoint:

- Twenty new [integration tests](../../scripts/check-version-bumps.test.mjs) passed in disposable Git repositories with isolated agent roots, Git configuration, hooks and signing. A same-version mutation with its regenerated index already committed returned success with the previous checker and now fails against the independent base. Properly bumped and newly added versions pass.
- Fixtures also cover explicit registry files without Git, multi-commit pushes, annotated/lightweight release tags, tag aliases, merged side branches, manual workflows, missing/zero/self-referential SHAs, missing and malformed committed registries, duplicate/hashless baselines and a real shallow clone. The Windows junction fixture ran and returned security status 5; invalid package-loader diagnostics retained validation status 3.
- `npm run verify` passed: build, seven-package boundaries, lint, formatting, full catalog/registry checks, version checks and **433 tests across 70 suites**, with zero failures or skips. The real catalog still contains **305 packages, zero errors and zero warnings**. Execution used Windows, Node v25.6.1 and npm 11.9.0.
- Separate real-catalog checks passed against HEAD (**305 matching version pairs**) and `v1.13.0` at `0f7ace6f78fe6a6967c6f73c12b3245150702bfc` (**172 matching version pairs; 133 pairs absent from that older snapshot**). An absent pair is counted separately, not described as a verified historical publication.
- Both workflow YAML files parsed and their history/gate wiring was checked locally. Hosted GitHub Actions, Linux/macOS and other Node releases were not executed here. The source diff is empty for `skills/` and `registry/`, including all **1,609 tracked skill files**; no registry regeneration, shared-repository commit, publication or real agent configuration change occurred. Subsequent edits to checkpoint documents received focused formatting and link checks.

This checkpoint establishes deterministic version-policy behavior, not improved agent task outcomes or token efficiency. G03/F03 was the next planned foundation; its subsequent result follows.

### G03 implementation checkpoint — 2026-11-29

**G03/F03 completed in its diagnostics scope: installed metadata preservation.** The [Claude](../../packages/adapter-claude/src/index.ts) and [Codex](../../packages/adapter-codex/src/index.ts) adapters now report source fields their existing projections would discard. Known descriptive omissions and regenerated presentation produce warnings; unsupported frontmatter and authored Codex sidecar capabilities produce errors before installation. Projection layouts, verified paths and the presentation-only override contract remain unchanged.

The [capability matrix](../agent-capability-matrix.md) records exact fields, diagnostics, official sources, identified client versions and evidence limits. Codex sidecar checks also reject malformed YAML, duplicate keys, unsupported tags, excessive aliases and case variants of its generated metadata filename. Diagnostics use the existing adapter validator, `IssueCollector`, `ASK_INVALID_PACKAGE` and validation exit code 3. General path safety and writes remain in their existing owners.

Validation for this checkpoint:

- Twenty-two new tests passed: ten Codex adapter tests, five Claude adapter tests and seven isolated CLI installation tests. They inspect actual installed metadata, body preservation, commands, icons, warnings, rejected controls and unchanged payloads/receipts after a rejected multi-agent `--force` reinstall. Existing catalog assertions also require the additional diagnostics.
- `npm run verify` passed with **455 tests across 73 suites**, zero failures or skips, including build, seven-package boundaries, lint, formatting, catalog/registry and version checks. The catalog still has **305 packages, zero errors and zero warnings**. Its entrypoints contain only name/description fields, and no package ships `agents/openai.yaml`; no existing catalog policy loss is claimed.
- A temporary fixture installed through the CLI was discovered by **Codex 0.172.0** through app-server `skills/list`, exposing its frontmatter summary and generated interface display name, summary and default prompt. **Claude Code 2.1.261** was identified through version/help only. No model request, policy-enforcement trial or skill execution was issued.
- The native Codex probe also listed skills from the real Windows user `.agents/skills` despite temporary home/configuration variables. It was stopped after listing. This limits the result to positive fixture discovery; it is not evidence of hermetic native discovery. Repository tests do not launch native clients. Future actor runs require a separately verified isolation boundary.
- All **1,609 tracked skill files** and the registry remain unchanged, with no new files in either tree. No real-agent installation, shared-repository commit or publication occurred. Subsequent edits only updated checkpoints and received focused formatting/link checks. Other platforms, versions, native enforcement and task-effectiveness measurements remain unverified.

F05 / G05 and G11 was the next planned foundation. Its partial implementation is recorded below. New native capabilities and minimum-version enforcement remain separate work.

### F05 partial implementation checkpoint — 2026-11-29

**Preparation and offline artifact assessment are implemented; F05/G05 and G11 remain open.** The [evaluation workflow](../../evals/README.md) supplies strict versioned case, grading, run, observation and result schemas, `evals:check`, fresh input preparation and artifact assessment. This maintenance tooling stays outside the seven runtime packages and reuses core path safety and the configuration-free production package validator.

Two historical `capacity-planning` requests, IDs 201 and 202, are preserved as regression inputs with original hashes and a separate output contract. No prior answers or grades were imported. Criteria use pinned Kubernetes 1.30 documentation; objective checks cover metric scope and replica arithmetic, while explanations require semantic review. These known cases are not holdouts.

Preparation copies only declared actor inputs and validated package files, keeps criteria outside the actor directory and records source versions, input/criterion hashes and implementation identity. Assessment detects snapshot changes, retains raw imports and retries in separate temporary directories, preserves null telemetry and distinguishes unavailable execution, invalid evidence, artifact failure and pending review. Imported evidence is always labelled unverified. `artifact-pass` is not a behavioral pass.

Validation for this checkpoint:

- Twenty-six new tests passed, including valid alternatives, deliberately wrong metrics, deceptive success prose, missing fields, token budgets, changed inputs, undeclared answers, attempted grader-file copying, unsafe paths, junctions, hardlinks and oversized artifacts. Hostile fixture scripts remained data; CLI tests had isolated homes and no native agents on `PATH`.
- `npm run verify` passed with **481 tests across 73 suites**, zero failures or skips. The real catalog still has **305 packages, zero errors and zero warnings**. All **1,609 tracked skill files** and the registry remain unchanged; no new files appeared in either tree.
- Real CLI smoke checks prepared `no-skill` and `current` inputs under temporary roots. The current source was `capacity-planning` 1.3.6. Empty artifacts yielded exit 1 and `not-executed`, rather than a task pass, in both conditions. These were tool checks, not actor executions.
- Docker client 29.9.3-rd was present, but version/image queries could not connect to the default daemon's Windows pipe. No daemon was started or image pulled. The G03 native-read isolation caveat therefore remains unresolved. No model or native client was launched in this checkpoint.

At that initial checkpoint, native execution, tested isolation, independent capture and reviewed semantic grading remained next. The continuation below supersedes that next-work list; it does not establish skill effectiveness.

### F05 execution checkpoint — 2026-11-29

The [maintenance workflow](../../evals/README.md) now includes an offline Docker process executor, strict runtime configuration, temporary installation through `AtomicInstaller`, independent process capture, and attributed semantic-review records. Only the CLI composition root constructs the installer; native filesystem conventions still come from adapters. Runtime code, schemas and tests remain outside the catalog. No skill or registry edits were made.

Before starting an actor, the executor checks the effective Docker configuration and actual Linux cgroups, readonly mounts, unprivileged UID, seccomp, network isolation and denied file access. It uses an immutable local image ID, bounded tmpfs/output/process budgets, a separate supervisor UID, and owned-container cleanup. No credentials, parent workspace or host fallback are supplied. Target-only calibration explicitly records omitted dependencies; offline-client execution refuses an incomplete dependency closure.

Semantic review binds an attributed decision to exact assessment, rubric and artifact hashes, with quoted evidence. It creates a separate result and recomputes objective checks. A reviewer cannot waive incorrect numbers or promote absent/invalid execution. Quote validation does not authenticate the reviewer or automatically establish semantic correctness.

The installed Rancher Desktop was started without changing settings. Docker client **29.9.3-rd** reached Linux Engine **29.9.2**; the official Node 22.21.1 image was pulled and its immutable ID/digest recorded. A real current-target probe installed `capacity-planning` **1.3.6** in a temporary root and passed **28 of 29 checks**, including entrypoint readability under the actor UID. Reads of criteria, external canaries and Windows home paths were denied; input/supervisor writes were denied. The required swap bound failed: `memory.swap.max=max`. The actor was not started, cleanup succeeded, and assessment returned `not-executed`. The full six-scenario runtime calibration has not passed; no native client or model was run. This result supersedes the earlier unavailable-daemon observation without implying a complete runtime qualification.

`npm run verify` passed with **499 tests in 73 suites**, zero failures or skips; the catalog still reports 305 packages with zero errors/warnings. The 18 added deterministic tests cover process deadlines/output, temporary installation, rejected configuration/mounts, transport and cleanup failures, hostile artifact paths, missing dependencies and semantic-review integrity. They do not replace the pending container lifecycle/export calibration or native behavioral trials. Retained evidence is listed in [the continuity log](../skill-modernization-context.md); subsequent checkpoint-only edits received focused formatting/link checks.

That execution checkpoint left dependency closure and native integration pending. The continuation below supersedes the dependency limitation; the runtime qualification is still incomplete.

### F05 dependency checkpoint — 2026-11-29

Preparation now freezes the target and every transitive required dependency through the production resolver, with exact versions, source hashes and dependency-first order. `--dependency-dir` selects an explicit local catalog; the default is this repository's `skills/`. The target source overrides its catalog counterpart. Optional dependency edges and suggestions are explicitly excluded by policy; no remote or user-configured registry is consulted.

The executor and assessor verify the captured graph independently of live sources: package identities, declared files, hashes, ranges, membership and order must agree. The executor checks compatibility for every package, then calls `AtomicInstaller` for each frozen package in order. It records all receipts and provenance. Legacy v1 records remain assessable, but execution requires a new preparation with the additive `packageClosure` field; calibration does not bypass incomplete snapshots.

A real `capacity-planning` preparation captured **nine packages and 44 actor files**. All nine were installed into the isolated temporary root. The new Docker probe passed **36 of 37 checks**, including reads and hashes of every installed entrypoint. The remaining failure is still `memory.swap.max=max`; the actor was not started, owned-container cleanup succeeded, and assessment returned `not-executed`. No runtime setting or catalog package was changed.

`npm run verify` passed with **516 tests in 73 suites**, zero failures or skips; the catalog remains at 305 packages with zero errors/warnings. The 17 added tests cover transitive/shared dependencies, changed source versions, removal of the live catalog before installation, optional-policy exclusions, missing/incompatible packages, cycles, links, size bounds, self-consistent but incomplete/altered snapshots, legacy records and CLI error codes. Retained evidence is recorded in [the continuity log](../skill-modernization-context.md); final checkpoint edits received focused formatting/link checks.

**Next at that checkpoint was F05/G05 with G11:** qualify a runtime that enforces the required cgroup limits and finish the explicit calibration; integrate a pinned native client/model with permitted provider/tool policy; interpret events/activation/usage and enforce turn/token budgets; calibrate semantic judgments before the smallest useful behavioral pilot. Subsequent checkpoints and the current execution scope supersede this historical next-step list. Those infrastructure checks did not establish measured skill improvement.

### F05 native telemetry checkpoint — 2026-11-29

The Codex adapter now contains a pure interpreter for an explicitly selected **0.172.0
app-server v2 duplex journal**. The composition root registers the supported adapter,
format and exact version without changing the installation port. An offline `evals trace`
command retains original input and a normalized summary; the optional executor integration
stores the journal and its hash, and assessment reinterprets it before trusting reported
usage consistency. Producer trust remains `unverified-import`.

The projection correlates one fresh ephemeral thread, requested model, request/response
IDs, turn/item lifecycle and command/MCP/file-change completion status. Cumulative token
updates replace earlier totals; cache hits are not counted twice. Missing usage stays null;
failed tools are retained even if the assistant claims success. Unknown protocol coverage
is disclosed, and delegated/unsupported execution items prevent a complete coverage claim.
Token-limit checks are retrospective. API turn counts do not measure internal model steps
and do not enforce `maxTurns`; skill activation remains unknown.

All 11 payloads in the synthetic fixture were validated against the locally generated
0.172.0 schemas; [fixture provenance](../../packages/adapter-codex/test/fixtures/README.md)
retains their hashes. `npm run verify` passed with **538 tests in 73 suites**, zero failures
or skips, including 22 new native-projection/integration tests; catalog validation still
reports 305 packages with zero errors/warnings. An isolated offline CLI smoke preserved
the synthetic journal, expected token totals and the failed command's exit code, retaining
`unverified-import`. Evidence is recorded in [the continuity log](../skill-modernization-context.md);
final checkpoint edits received focused formatting/link checks.

The only available Docker context still reports no swap-limit support. No runtime setting
was changed, no actor/model ran, and no new behavioral evidence was produced. The trusted
client bridge was still unimplemented at this checkpoint. The continuation below supersedes
that implementation gap; qualified runtime/client calibration, strict token/model-turn limits,
activation evidence and semantic calibration still precede a pilot.

### F05 native bridge checkpoint — 2026-11-29

An opt-in `nativeBridge: true` now selects the registered, self-contained Codex 0.172.0
protocol controller. The executor checks exact stdio/version-command wiring and mounts the
compiled controller read-only. After OS and version probes, the supervisor drives
initialization, a fresh ephemeral thread and one API turn over pipes to the unprivileged
client. It checks the reported home/model/policy, denies all server requests rather than
forwarding approvals/credentials/tools to the host, and preserves both a duplex journal
and original incoming bytes. Retained data, lines, time and shutdown are bounded.

The bridge terminates at the frozen threshold when cumulative token reports reach it.
This can overshoot between reports and is not a provider-spend cap. The single API turn
does not bound internal model/tool iterations; `maxTurns` remains unenforced. Failed or
truncated attempts retain stop reasons, evidence and cleanup. Capture still does not
authenticate native claims, and discovery/activation remains unknown.

Synthetic subprocess tests cover the protocol, UTF-8 fragmentation, denial paths, token
cutoff, malformed output, overflow, deadlines, early/nonzero exits and shutdown stalls.
The successful 14-message exchange was validated against 12 schemas generated by the pinned
binary. A real probe of the updated supervisor installed the same nine frozen packages
and passed 36 of 37 checks, again failing only `memory.swap.max=max`. It started neither
the client version command nor the actor, cleaned up its container and assessed `not-executed`.
`npm run verify` passed with **559 tests in 73 suites**, zero failures or skips, including
21 new bridge/controller/transport integration tests. Catalog validation remains at 305
packages with zero errors/warnings. Retained evidence is in [the continuity log](../skill-modernization-context.md);
final checkpoint edits received focused formatting/link checks.

F05/G05 and G11 remain open: qualify a runtime that enforces all required cgroups, configure
a pinned client/model image with an explicit provider/tool policy, exercise the bridge and
full calibration there, implement remaining spend/model-turn limits and activation evidence,
and calibrate semantic judgments before the smallest useful behavioral pilot. No model
trial, native compatibility certification or skill improvement is claimed.

### F05 runtime qualification checkpoint — 2026-11-30

The local swap blocker was reproduced and then resolved for the active runtime session:
after container creation exposed the delegated memory controller, restarting the idle
Docker service refreshed its capability report. Fresh containers enforced zero swap.
No settings or gates were weakened, and automatic service restart is not part of the
harness. Fresh WSL/Rancher startups still need the existing probes.

A pinned Linux Codex 0.172.0 image exposed a second defect: Docker created the parent of
the nested readonly skill mount as root, preventing native SQLite state creation. The
executor now gives the adapter-derived parent actor-owned temporary storage. New probes
and calibration assertions check state writes and denied skill-root/entrypoint writes;
an adversarial regression also rejects added writable overlays.

The expanded six-scenario calibration passed for both adapter layouts, with 49/49 checks
for the nine-package condition and confirmed cleanup of every container. Real Codex
startup accepted initialization and an ephemeral thread/turn, then timed out without a
provider/model result. Its incomplete journal is a maintained replay fixture. Separate
readonly discovery returned zero skills for the empty condition and exactly the nine
frozen packages for the current condition. No Claude client or model trial was executed.

`npm run verify` passed with **561 tests in 73 suites**, no failures or skips. The two
new regressions cover state ownership/hostile overlays and replay of incomplete native
startup. The catalog remains at 305 packages with zero errors/warnings; skills and registry
are unchanged. The real timeout reassessment remains `invalid` with `unverified-import`.

See [the runtime qualification record](../../evals/runtime-qualification.md) for image
provenance, diagnostics and limits. F05/G05 and G11 stay open for provider/model policy,
native tool qualification, remaining spend/model-turn limits, selection/execution evidence
and semantic calibration. The next step is no longer rebuilding the bridge or repeating
the old swap diagnosis as if it were unchanged.

### F05 native sandbox preflight checkpoint — 2026-11-30

A standalone native `command/exec`, without a model thread, failed before starting its
Node command: bundled bubblewrap could not create a namespace in the current pinned
image/runtime. The precise host/runtime/profile restriction is not yet isolated; no
security profile, capability or host configuration was changed.

The supervisor now requires a separate bounded native sandbox qualification before any
task dispatch through `nativeBridge`. The adapter requests a fixed command that must
round-trip workspace files and observe denied writes outside the native policy, with a
fresh challenge, 1.5-second command deadline, 4 KiB output cap and five-second session
deadline. There is no model or task prompt in this preflight. Raw captures are kept
separately; missing or failed qualification cannot validate a native task capture.

Real empty/current runs passed their 31/49 outer checks, then stopped at namespace
creation with no thread/turn, null actor, unknown tokens and confirmed cleanup. Their
assessments stayed `not-executed` / `unverified-import`. A retained real response fixture
and hostile synthetic regressions cover failure classification and prevent false success.
This is environment diagnosis and preflight enforcement, not native tool compatibility
or skill efficacy. F05/G05 and G11 remain open; see [the qualification record](../../evals/runtime-qualification.md).

`npm run verify` passed **571 tests in 73 suites**, with no failures or skips, including
ten added regressions. The catalog still has 305 packages and no skill/registry changes;
107 local links in the nine updated documents resolve.

### F05 standalone qualification checkpoint — 2026-11-30

Read-only daemon-profile inspection and an isolated `unshare` probe identified seccomp's
namespace restriction as a sufficient blocker. A controlled legacy-Landlock comparison
also failed before its command: the pinned client refuses that backend for the required
filesystem policy. The matching upstream guard and retained evidence are documented in
[runtime qualification](../../evals/runtime-qualification.md#namespace-diagnosis-and-standalone-qualification).
Host settings and container protections remain as before; no fallback was adopted.

`evals qualify RUN_DIR RUNTIME_FILE` now runs native qualification alone, with a dedicated
runtime purpose and null model. It stops before task dispatch even on success, produces a
separate versioned report with evidence hashes, and never creates a task observation. A
previous passing report cannot bypass preflight on later tasks. The CLI was exercised in
empty/current conditions against the native image (both unavailable) and an explicit
synthetic peer (both qualified, no actor/thread/turn). Cleanup was confirmed for all four.
The positive control verifies the harness path only. Native compatibility, provider/model
policy, strict remaining budgets and semantic calibration still keep F05/G05 and G11 open.

`npm run verify` passed **578 tests in 73 suites**, with no failures or skips. Seven new
regressions cover the separate qualification lifecycle and observed legacy refusal. Both
maintained cases passed `evals:check`; skills and registry remain unchanged.

### F05 explicit namespace profile checkpoint — 2026-11-30

Controlled syscall additions isolated the native launch requirements. The new explicit
`nested-userns-v1` runtime profile pins Moby's baseline, permits a specific namespace
`clone`, `unshare(CLONE_NEWUSER)` and three mount operations, and verifies the entire
effective policy before start. It is amd64-only and expands kernel syscall exposure.
There is no daemon change, outer `SYS_ADMIN`, unconfined mode or automatic fallback.

The actual CLI qualified Codex 0.172.0 in empty/current conditions with all 31/49 outer
checks. Default-profile controls still returned unavailable. A child-namespace adversary
passed 29/38 checks, including denied remounts, namespace joining and host-data access.
The six process scenarios also passed for both adapter layouts; cleanup was confirmed.
The [runtime record](../../evals/runtime-qualification.md#explicit-nested-namespace-profile)
links the hashes, real passing replay and limits. No model/thread/turn or task observation
was produced by qualification. F05/G05 and G11 remain open for provider/model tasks,
remaining budgets and semantic calibration; no skill efficacy is claimed.

`npm run verify` passed **584 tests in 73 suites**, with no failures or skips, including
six new policy/qualification regressions. Both maintained cases passed `evals:check`;
skills, registry and real agent configuration remain unchanged.

### Priority classes

Use these classes before calculating any ranking:

| Class | Admission criterion                                                                                                                     | Current application                                                                                                                             |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| P0    | Reproduced security escape, destructive behavior, broken required installation, or a demonstrated release blocker with immediate impact | No newly reproduced P0 incident is established by this investigation. Promote a finding only with a concrete reproducer and affected scope.     |
| P1    | A demonstrated gap in a repository-wide reliability contract, or foundational work required to evaluate consequential skills            | Complete catalog validation, CI immutability baseline, metadata-loss diagnostics, honest audit evidence and a maintained evaluation pilot.      |
| P2    | Important bounded standardization, maintainability or compatibility improvement without an immediate verified failure                   | Semantic routing refinements after coverage gates, domain provenance, composition clarity and documented version constraints.                   |
| P3    | Optional capability whose benefit or operating cost is uncertain                                                                        | Broader autonomous delegation, sophisticated semantic linting, automatic skill rewriting and advanced statistical/observability infrastructure. |

Within a class, record explicit estimates for severity `S`, expected quality benefit `Q`, repository breadth `B`, reusability `U` and maintenance benefit `M`, each from 1 to 5. Define 1 as local/low consequence, 3 as a family or recurring task, and 5 as a repository-wide or consequential contract. For severity, 5 requires demonstrated harmful behavior; a potential defect without a reproducer is not automatically 5. Record implementation effort `E` as a range of engineer-days and technical risk `R` from 0 (known seam) to 3 (new execution/trust model).

```text
ranking index = (3S + 3Q + 2B + 2U + M) / (E × (1 + 0.25R))
```

This is a planning aid, not a quality measurement. Compute a range using low/high effort estimates; overlapping ranges are ties requiring judgment. Dependencies are hard ordering constraints rather than extra numerical points. An enabling ticket may precede a higher-scoring dependent ticket. Revisit scores after the pilot, recording why estimates changed. Do not manufacture precise scores for all 305 skills from word counts or reference counts.

Quick wins are bounded changes that can be reviewed independently, not necessarily the most important work. Foundations create contracts that many later changes rely on. Keep those two labels separate:

| Initiative                                                   | Type            | Priority                                                            | Gap/evidence          | Accountable role         | Dependency                                           |
| ------------------------------------------------------------ | --------------- | ------------------------------------------------------------------- | --------------------- | ------------------------ | ---------------------------------------------------- |
| Stop interpreting heuristic audit scores as measured quality | Quick win       | P1                                                                  | G04; I09              | Evaluation owner         | None                                                 |
| Document actual version-constraint and smoke-test behavior   | Quick win       | P2                                                                  | G12, G13; I06, I10    | Package maintainer       | Source evidence review                               |
| Full catalog validation through existing services            | Foundation      | P1                                                                  | G01; I02, I03         | Core/CLI maintainer      | Agree diagnostic policy                              |
| CI version check against a real base registry                | Foundation      | P1                                                                  | G02; I10              | Release maintainer       | Define baseline fetch/failure policy                 |
| Diagnose unsupported behavioral metadata before projection   | Foundation      | P1                                                                  | G03; I06              | Adapter maintainers      | Verified client capability matrix                    |
| Durable cases, isolated actor execution and evidence records | Foundation      | P1                                                                  | G05, G11; I07, I08    | Evaluation owner         | Schema, fixture and isolation design                 |
| Check resource availability and routing                      | Foundation      | P1 for G06 coverage; P2 for G10 composition refinements             | G06, G10; I04, I05    | Catalog maintainer       | Full catalog validation                              |
| Measure metadata/context and script/example coverage         | Instrumentation | P1 for G07 and high-risk runnable G08 assets; P2 for other examples | G07, G08; I02, I05    | Evaluation/domain owners | Reproducible runner                                  |
| Curate domain-source provenance and bounded skill edits      | Family work     | P2, promoted by specific risk                                       | G09; individual plans | Domain reviewers         | Source evidence and checks appropriate to the change |

The evidence IDs refer to infrastructure findings consolidated in the audit; the gap IDs are the stable implementation traceability keys. No initiative may silently change the public `ASK_*` codes, exit-code meanings, schema compatibility or verified agent path conventions.

## Phase 1 — Discovery and baseline

**Objective:** establish the actual catalog and distinguish packaged instruction content from local historical artifacts. The inventory and static assessments in this investigation fulfill the research portion; maintaining the baseline remains future work.

| Planning field      | Definition                                                                                                                                                                                                                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables        | Catalog census, per-skill file/resource/dependency inventory, static assessments, validation inventory, package hashes, historical-evidence register and baseline limitations.                                                                                                               |
| Prerequisites       | Read access to the repository and its history; applicable project rules; explicit exclusion of real agent configuration.                                                                                                                                                                     |
| Tasks               | Enumerate every physical and tracked entrypoint; classify snapshots/templates/fixtures; parse manifest shipment; map required/optional/suggested relationships; record versions and hashes; inventory tests, scripts and existing review evidence; preserve pre-existing changes.            |
| Dependencies        | None. The resulting baseline feeds every subsequent phase.                                                                                                                                                                                                                                   |
| Estimated effort    | Original planning estimate: 1–2 engineer-days to turn the research census into a maintained, repeatable inventory. The authorized implementation round now uses a captured package baseline, ledger and reproducible documentation renderer; remaining maintenance work needs re-estimation. |
| Risks               | Ignored local artifacts mistaken for shipped skills; generated files counted as maintained tests; historical scores mistaken for measurements; incomplete tool output mistaken for a complete read.                                                                                          |
| Acceptance criteria | Exactly one assessment and plan for each discovered catalog skill; explicit accounting for every noncatalog entrypoint class; manifest inclusion reproduces the shipped file set; every claimed metric names its measurement method.                                                         |
| Validation          | Compare independent directory, Git and registry lists; inspect missing/extra sets; inspect package inclusion; preserve initial/final skill hashes; review evidence provenance and limitations.                                                                                               |

The baseline physical inventory found 8,864 files under `skills/`: 1,609 tracked and shipped files plus 7,255 ignored artifacts, with 305 top-level entrypoints and no nested skill entrypoints. Baseline manifests excluded every ignored artifact. These counts describe that snapshot and must be reconciled after content changes. The loader does not automatically exclude `.tmp` or `target`; narrow declarations are the relevant protection. Historical snapshots elsewhere are not additional catalog skills.

## Phase 2 — External benchmarking

**Objective:** derive candidate patterns from implementation evidence, with enough disciplinary variety to avoid standardizing around one vendor's demonstration style.

| Planning field      | Definition                                                                                                                                                                                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables        | The source-based reference analysis, pinned inspected paths/revisions where available, pattern catalog, alternatives and transferability limits.                                                                                                            |
| Prerequisites       | Baseline scope, common assessment dimensions and primary-source access.                                                                                                                                                                                     |
| Tasks               | Inspect entrypoints and supporting implementation; record tool/runtime assumptions, workflow boundaries and available tests; distinguish source presence from behavior; compare simple and complex skills; identify counterexamples and unsupported claims. |
| Dependencies        | Phase 1 provides the local needs against which each external pattern is assessed.                                                                                                                                                                           |
| Estimated effort    | Research delivered here; reserve 1–2 engineer-days per quarterly refresh for a selected changed-source sample rather than rereading every upstream repository.                                                                                              |
| Risks               | Copying vendor-specific runtime assumptions, treating popularity as quality, promoting a README promise to implementation evidence, or assuming an upstream test proves local effectiveness.                                                                |
| Acceptance criteria | At least 15–20 qualified examples when available; each names inspected implementation files, relevant patterns and limits; every recommended pattern has a reason applicable to a local gap.                                                                |
| Validation          | Spot-check citations against source; independently challenge high-impact transfers; require source/version provenance for compatibility claims.                                                                                                             |

This phase is architectural benchmarking. It does not claim that local or external skills achieved a measured task-success advantage. Runtime benchmarking belongs in Phase 6.

## Phase 3 — Target architecture and standards

**Objective:** agree a minimal contract for simple skills and optional modules for genuinely complex skills.

| Planning field      | Definition                                                                                                                                                                                                                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables        | Required/optional file rules, metadata ownership, portable entrypoint template, resource-routing conventions, evaluation schema, compatibility matrix and review checklist.                                                                                                                                          |
| Prerequisites       | Pattern evidence and confirmed gaps; maintainers for package infrastructure, catalog and evaluation.                                                                                                                                                                                                                 |
| Tasks               | Separate packaging from activation and execution; specify trigger/boundary/output expectations; define resource-loading conditions; distinguish dependency installation from skill invocation; assign external orchestration responsibilities; specify capability-loss diagnostics; define evidence classifications. |
| Dependencies        | Phases 1–2; the architecture in document 06 is the proposal for review.                                                                                                                                                                                                                                              |
| Estimated effort    | 2–4 engineer-days to review and adopt standards, including one simple and one complex dry-run design.                                                                                                                                                                                                                |
| Risks               | Mandatory empty directories, a universal long workflow, duplicated shared policy, client-specific metadata entering neutral contracts, or rubrics that reject valid alternatives.                                                                                                                                    |
| Acceptance criteria | A small adequate skill needs only its entrypoint/manifest plus justified resources; complex examples have explicit ownership and loading rules; every proposed mandatory gate has a detectable failure; known client differences have a documented treatment.                                                        |
| Validation          | Apply standards on paper to a short advisory skill, a routing hub and a script/fixture-bearing skill; inspect generated adapter plans; calibrate graders on a known failure and a valid alternative.                                                                                                                 |

Do not use package installation dependencies to imply automatic subagent execution. Keep multi-skill scheduling, concurrency limits, permission enforcement, artifact isolation, retry budgets and final integration gates outside ordinary skill instructions. A skill may describe a handoff and expected result without owning the runtime scheduler.

## Phase 4 — Foundation improvements

**Objective:** make the repository reject known structural/integration failures and produce trustworthy evaluation records. Implemented checks support the current content review; unfinished evaluation mechanisms remain prerequisites only for the claims or operations that need them.

| Planning field      | Definition                                                                                                                                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables        | Catalog validator, CI baseline contract, projection-loss diagnostics, local resource checks, honest audit reporting and a minimal evaluation runner/record format.                                                                                                     |
| Prerequisites       | Adopted Phase 3 contracts and small adversarial fixtures.                                                                                                                                                                                                              |
| Tasks               | Implement the tickets below through existing services; preserve IssueCollector aggregation; reuse path safety; separate deterministic and agent-run checks; curate historical cases; add isolated execution/config roots and raw trace capture where supported.        |
| Dependencies        | Phase 3. Evaluation runner work can proceed alongside catalog/CI work with independent file ownership.                                                                                                                                                                 |
| Estimated effort    | 10–18 engineer-days across package, release and evaluation owners; uncertain runtime integration may add 3–5 days after a timeboxed spike.                                                                                                                             |
| Risks               | A second validator disagreeing with the first, new automation touching real configuration, false-positive lint blocking good skills, or test output contaminating actor inputs.                                                                                        |
| Acceptance criteria | Malformed fixtures fail for the intended reason; valid alternatives pass; all catalog packages receive diagnostics; same-version byte changes fail against the selected historical registry; actor runs cannot read grader answers under the declared isolation model. |
| Validation          | Focused unit/fixture tests, isolated installed-tree tests, command-output inspection, then coordinator-owned `npm run verify`; report unimplemented or procedural isolation explicitly.                                                                                |

Implementation tickets:

| Ticket         | Scope and concrete result                                                                                                                                                                                         | Owner            | Depends on             | Effort    |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------------------- | --------- |
| F01 / G01      | Call existing package validation for every catalog package with loader issues and both adapters; add fixtures for missing identity, unknown fields and missing resources.                                         | Core/CLI         | Phase 3                | 2–3 days  |
| F02 / G02      | Add explicit version-check baseline input; fetch the relevant base registry in CI; test a committed same-version hash change, valid bump and unavailable baseline.                                                | Release          | Phase 3                | 1–2 days  |
| F03 / G03      | Define supported metadata matrix and diagnose loss before projection; add tests for unsupported fields and installed output; enable new capabilities only with vendor evidence.                                   | Adapters         | Capability research    | 2–4 days  |
| F04 / G04      | Remove efficacy interpretations from regex/reference-count/change-size scores; retain useful inventory reporting with provenance.                                                                                 | Evaluation       | None                   | 0.5–1 day |
| F05 / G05, G11 | Version case schema; separate actor input, grader criteria and outputs; record exact skill/model/tool conditions, artifacts and unavailable telemetry; import selected historical requests without prior answers. | Evaluation       | Phase 3                | 4–7 days  |
| F06 / G06      | Validate local linked files/anchors and shipped availability; distinguish external URLs, examples and actual routes; begin ambiguous semantic checks as warnings.                                                 | Catalog          | F01                    | 1–2 days  |
| F07 / G12, G13 | Align smoke behavior and version-constraint claims with implementation; add actual packed-artifact coverage if retained as a release claim.                                                                       | Release/adapters | F02, F03 as applicable | 1–3 days  |

Ticket estimates overlap with phase totals and must not be summed twice. F01–F04 have the scoped implementation checkpoints above; retain their tests rather than treating them as unstarted work. F03 covers diagnostics, not every upstream metadata capability. The original F02 defect was checking a commit against its own regenerated index; the implemented independent baseline addresses that defect. F05's remaining model-task and calibration work does not block unrelated source-backed skill corrections or resource checks.

## Phase 5 — Skill-by-skill modernization

**Objective:** implement specific supported corrections while preserving each skill's domain expertise and role.

| Planning field      | Definition                                                                                                                                                                                                                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables        | Reviewed changes for selected skills, preserved capabilities, version updates where bytes change, case/fixture updates and evidence-backed disposition for every catalog plan.                                                                                                               |
| Prerequisites       | Recorded per-skill baseline and acceptance criteria; applicable structural/technical checks. A qualified runner is required for model experiments, not for every content edit.                                                                                                               |
| Tasks               | Review every package in all ten dimensions; verify consequential claims; edit only supported defects; route substantial conditional detail; retain critical guards; validate scripts/examples; design relevant scenario pairs; execute available checks and record no-change decisions.      |
| Dependencies        | Use completed F01/F02/F03/F04 contracts. Require F05/F06 only where execution or resource behavior depends on them; record unavailable behavioral comparisons explicitly. Phase 6 feedback may revise decisions without postponing unrelated reviews.                                        |
| Estimated effort    | Pilot of 10–12 skills: 8–18 engineer-days for content/fixture work, plus Phase 6 evaluation effort. Re-estimate the rest after observing actual correction classes.                                                                                                                          |
| Risks               | A blanket style rewrite erasing expertise, excessive splitting, dependency inflation, inconsistent shared policy, simultaneous registry writes or a test tailored to the edited wording.                                                                                                     |
| Acceptance criteria | Every edited skill meets its individual contract; every new consequential rule has a checkable scenario; versions match content changes; useful examples and caveats are preserved; all untouched skills retain baseline hashes.                                                             |
| Validation          | One skill per specialist assignment, narrow checks during development, coordinator integration after writers stop, projection checks when relevant and fresh agent scenarios when the required runtime is available. Separate executed checks from walkthroughs and pending behavioral runs. |

The provisional **runtime evaluation** pilot list is [G05](05-gap-analysis.md#g05--maintained-evaluation-pilot): `skill-engineering`, `java-serialization-hardening`, `coding-agent-discipline`, `java-performance`, `gc-log-analysis`, `thread-sizing-and-virtual-threads`, `architecture-fitness-functions`, `collaborative-feature-definition`, `spring-boot-web` and `java-legacy-code-testing`. Selection covers structure, discovery, consequential decisions and executable artifacts; it does not assert that every candidate needs a rewrite or limit the catalog-wide review. Review `skill-engineering` alone after all other reviewers stop using it. Confirm fixtures and individual plans before freezing the runtime list; record substitutions centrally in G05 rather than maintaining competing lists.

For remaining skills, classify work after review:

| Work class   | Expected work                                                                  | Initial planning range        |
| ------------ | ------------------------------------------------------------------------------ | ----------------------------- |
| Preserve     | Adequate content; add or register a relevant regression case only when useful  | 0.25–0.5 day                  |
| Focused      | One trigger, boundary, source, routing or verification correction              | 0.5–1 day                     |
| Substantial  | Multiple coupled workflow/reference changes or executable fixture improvements | 1–3 days                      |
| Experimental | New tool integration or substantial orchestration behavior                     | 3–5 days, preceded by a spike |

Do not multiply 305 by the most expensive class. Inventory does not determine how many changes are justified. Create a capacity forecast only after the pilot estimates the class distribution; report low/high ranges, reviewer availability and model/tool execution cost separately.

For larger follow-on changes, prioritize waves by demonstrated need: shared authoring/routing foundations; high-consequence operational/tool skills; version-sensitive Java/JVM/Spring families; distributed/database architecture; remaining design and communication skills. This risk ordering is separate from the current complete review queue. Include small adequate skills when evaluating new standards to detect unnecessary overhead. Respect dependencies and assign one writer per package. The coordinator alone regenerates `registry/skills.yaml` and runs final verification after all writers stop.

## Phase 6 — Validation and runtime benchmarking

**Objective:** determine whether changes improve observable behavior and whether they create regressions or additional cost.

| Planning field      | Definition                                                                                                                                                                                                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables        | Per-case results, paired baseline/revision comparison, no-skill comparison where causal value is the question, activation confusion matrix, recovery/security outcomes, measured token/time fields when available and failure triage.                                                  |
| Prerequisites       | Frozen expectations, clean snapshots, actor/grader separation, recorded model/runtime/tool versions and representative cases.                                                                                                                                                          |
| Tasks               | Execute positive/negative activation cases separately from explicit-load execution; randomize condition order; repeat a meaningful subset; include held-out tasks; compare artifacts and traces; verify graders; investigate failures without changing frozen scoring retrospectively. |
| Dependencies        | F05 and pilot candidates from Phase 5. This phase iterates with content work, but confirmatory runs use fresh cases/sessions.                                                                                                                                                          |
| Estimated effort    | 5–9 engineer-days for the pilot setup, grading and investigation, plus separately budgeted model/runtime cost and waiting time.                                                                                                                                                        |
| Risks               | Ceiling effects, correlated assertions mistaken for independent tasks, grading bias, unavailable telemetry, fixture leakage, stochastic differences mistaken for gains or unsupported platform generalization.                                                                         |
| Acceptance criteria | No new failure on mandatory safety/correctness cases; task-specific pass requirements met; estimates include denominators and uncertainty; output correctness is checked independently of headings; unavailable metrics stay unavailable; claims are limited to observed conditions.   |
| Validation          | Paired case review, sampled blinded grading, grader calibration, isolated filesystem/tool-state checks, raw artifacts and cross-platform package tests. Actual client behavior requires versioned client runs; adapter tests alone do not establish it.                                |

Use existing historical results as a source of regression tasks, not a clean unseen baseline. Their documented limitations include one trial per condition, condition-visible grading, no activation/no-skill comparison and missing token telemetry. Correct invalid historical criteria for fresh runs while preserving the original records. If both versions pass, report no observed difference; do not choose new cases solely because the revision wins.

## Phase 7 — Continuous improvement

**Objective:** prevent drift without converting every contribution into a research project.

| Planning field      | Definition                                                                                                                                                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deliverables        | Contribution policy, ownership map, review cadence, evidence retention policy, compatibility watchlist and regression dashboard with traceable data.                                                                                               |
| Prerequisites       | Pilot results and adopted gates with known false-positive behavior.                                                                                                                                                                                |
| Tasks               | Run deterministic checks per PR; select behavioral cases by touched rules/resources; run broader suites on a schedule; refresh volatile primary sources; review client changes; retire unsupported rules and unused resources; revisit exceptions. |
| Dependencies        | Phases 4–6; expand only when maintenance capacity exists.                                                                                                                                                                                          |
| Estimated effort    | 2–3 engineer-days initial policy/setup; then 1–2 owner-days per month plus a 1–2 day quarterly external refresh and actual incident work.                                                                                                          |
| Risks               | Stale golden answers, unowned exceptions, expensive suites nobody runs, metric gaming and pressure to label all skills uniformly.                                                                                                                  |
| Acceptance criteria | Every maintained case has an owner and last applicable runtime/source version; each reported score links to evidence; expired exceptions are reviewed; deterministic failures cannot be waived by an aggregate score.                              |
| Validation          | Quarterly sample of changed and unchanged skills, review of false activations/failures, evidence-retention checks and periodic reproduction on a clean environment.                                                                                |

## Release and stop conditions

The original foundation-plus-pilot planning envelope was roughly 27–52 engineer-days across standards, foundations, pilot content, evaluation and maintenance setup, with overlapping workstreams and uncertain runtime integration called out separately. This is a historical effort estimate, not elapsed duration or a delivery promise. Re-estimate broader experiments after measured pilot cost is available. The current implementation milestone requires a fresh evidenced disposition for all 305 skills, supported corrections or justified retention, preservation of assignment-time work, valid versions and stopped writers. The coordinator then regenerates the registry, runs final verification and updates the documentation to its exact evidence. It does not require a claim that the behavioral pilot has finished.

A wave can ship when its deterministic checks and all applicable mandatory behavioral lanes pass, artifacts preserve the baseline conditions, and no unsupported improvement claim remains. A missing runtime leaves a required lane pending and blocks that release lane; it must not be called validated. Optional exploratory lanes may remain pending with explicit limits. A new destructive or security failure blocks the affected wave regardless of aggregate success. A formatting-only improvement does not justify another broad behavioral campaign; a changed activation boundary or tool action does.

Preserve user changes and real agent configuration throughout. Never weaken a valid test to obtain a pass, never silently replace a failed run, and never treat the existence of a long plan as evidence that the skills now perform better.
