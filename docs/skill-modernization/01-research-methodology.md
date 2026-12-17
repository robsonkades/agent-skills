# Research methodology and evidence baseline

<!-- current-implementation-status:start -->

> **Current implementation snapshot:** 229/305 complete, stopped implementation handoffs; 76 packages remain pending in this snapshot. 176 accepted handoffs have distributed changes observed by the coordinator; 53 report no changes needed. All 305 packages appear individually in [04](04-current-repository-audit.md) and [08](08-skill-by-skill-plans.md). Historical assessments do not fill current-review gaps. The source baseline includes 18 packages with pre-existing changes. The [Spring checkpoint](../skill-review-implementation-2026-11-30.md#spring-boot) records the successful isolated run and two remaining failures in the full working tree. Snapshot reports SHA-256: `2a586ef2db5725149ac0a9a838a99b1b4b62b70df3ea198fe8d5090ab10bf220`.

<!-- current-implementation-status:end -->

Original investigation date: 2026-11-21. Source baseline: `082d2f461c536014331a85182157c68f6d4b68e9`. That investigation covered research, static assessment and implementation planning without modifying skills. Its measurements remain historical baseline evidence. The pre-existing deletion of `dir.json` is unrelated and preserved.

Current scope, 2026-11-30: **review all 305 skills and implement supported improvements**. The user subsequently authorized editing and explicitly superseded the original prompt's prohibition on modification. The [implementation record](../skill-review-implementation-2026-11-30.md) and current coordinator assignment govern this round; the earlier [research-only scope record](../skill-review-authorization-2026-11-30.md) is historical. Preserve assignment-time work and specialization, assess all ten dimensions, and connect each correction or justified retention to evidence and acceptance. A missing behavioral benchmark does not block an independently supported technical correction. Real agent configuration, publication, paid model calls and unrelated runtime-harness expansion remain outside this round.

## Reading order and deliverable contract

Earlier research resumption: the 305 original assessments and plans were checked against that directory inventory. Thirty-three packages received source follow-ups, including all 17 then differing from the audited HEAD; 272 assessments retained their original verified source baseline. That stage monitored 1,613 nonignored skill files. Its full audit and plans are preserved in [history](history/research-before-implementation-2026-11-30/04-current-repository-audit.md). These are historical coverage and provenance facts, not 305 fresh reviews in this implementation round.

The implementation assignment independently captured 305 packages, 1,614 file records and 18 packages with pre-existing changes. A fresh current assessment requires a stopped, complete implementation handoff with all ten evidenced dimensions and the assignment inventory covered. [04](04-current-repository-audit.md) records inspected files, revisions, primary sources, actual checks and limitations. [08](08-skill-by-skill-plans.md) records specific findings, dispositions, acceptance and separate unexecuted actor/evaluator cases. Pending records remain pending, including packages whose older assessment was adequate.

Start with [the executive summary](10-executive-summary.md), then the [gap analysis](05-gap-analysis.md) and [roadmap](07-modernization-roadmap.md). Detailed evidence lives in [external reference analysis](02-reference-skills-analysis.md) and [the complete repository audit](04-current-repository-audit.md). The [pattern catalog](03-engineering-pattern-catalog.md), [target architecture](06-target-architecture.md), [individual plans](08-skill-by-skill-plans.md) and [evaluation framework](09-evaluation-framework.md) turn those observations into proposed work.

These documents retain the engineering plan and identify subsequent implementation checkpoints separately. Proposed thresholds, effort ranges and priorities are planning judgments. A checkpoint reports only its named changes and executed checks; neither its presence nor a passing structural or technical test certifies agent performance. Current review progress is tracked in [the implementation record](../skill-review-implementation-2026-11-30.md). The 51 shared integration tests are local checks for this round; the earlier 584-test prerequisite checkpoint is historical. Registry generation and final repository verification remain the coordinator's responsibility after all package writers stop.

## Questions and sampling

The local catalog is a census, not a sample: enumerate every `skills/<name>/skill.yaml` and `SKILL.md`, then inspect all supporting files. Reviewers enumerate hidden and ignored skill-local artifacts separately. Historical snapshots outside the catalog are evidence about earlier work, not additional independently maintained skills. The installed skill list supplied by the assistant environment is not the repository inventory.

External selection is purposive: twenty implementations span security review, document generation, spreadsheets, presentations, browser testing, MCP tooling, skill authoring, CI diagnosis, threat modeling, notebooks, native application performance, game testing, React architecture, debugging, test design and delegated development. Select for inspectable workflows, resources and consequential decisions. Popularity is a discovery signal only. This sample does not estimate ecosystem-wide prevalence, superiority or adoption.

The requested starting points are covered: skills.sh for discovery, Cloudflare security audit, official Claude and Codex guidance, the Agent Skills specification, and additional primary-source repositories. Some OpenAI examples are explicitly historical because the inspected repository is deprecated. Current replacements are included where useful; maintenance status is part of the comparison.

## Evidence classes

| Label                         | What it establishes                                                                      | What it does not establish                                                      |
| ----------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Source observation            | A named file contains a rule, implementation, fixture or limitation at a pinned revision | That an agent obeys it, that tests pass, or that a claim is universally correct |
| Executed structural check     | A specified command passed or failed in the recorded environment                         | Agent activation, end-to-end task correctness or comparative value              |
| Historical reported execution | Existing artifacts record a previous run under their documented conditions               | Independent reproduction in this investigation                                  |
| Proposed acceptance criterion | A falsifiable target for future implementation                                           | An achieved result                                                              |
| Inference / expected benefit  | A reasoned implication of evidence with an explicit limitation                           | Measured effect size or causal proof                                            |
| Unverified                    | A consequential claim lacks sufficient accessible evidence                               | Failure, absence or incorrectness by itself                                     |

Source presence and execution are recorded separately. A teaching case is not a behavioral run. A working test helper is not proof that CI discovers it. A successful installation is not proof that behavioral metadata survives projection. A byte count is not token telemetry. No composite quality score is assigned to the current skills.

## Reproducible discovery procedure

1. Record `git status --short`, `git rev-parse HEAD`, Node and npm versions. Hash nonignored source files before investigation; compare hashes afterward.
2. Enumerate repository-controlled entrypoints with `git ls-files`; enumerate normal resources with `rg --files --hidden`, excluding `.git`, dependencies and generated `dist`. Parse manifests with the repository's YAML dependency for descriptive inventory, without treating that as the production validator.
3. Enumerate `skills/` physically with hidden/ignored files included. Classify tracked resources, local historical artifacts, generated/binary outputs and external snapshot trees separately. Inspect text and source; identify binary artifacts and their provenance without pretending to perform binary/domain analysis.
4. Read `AGENTS.md`, `ARCHITECTURE.md`, `DESIGN.md`, package documents, review workflow and complete review prompt. Trace validation, dependency resolution, adapter projection, file inclusion, installation, tests and CI to implementation.
5. Delegate exactly one skill per `skill-reviewer` assignment, with bounded concurrency and reusable reviewer sessions. Coordinators assign disjoint names and collect evidence. Both the original census and the current investigation are read-only for distributed skill content. The latest user restriction overrides implementation steps in the generic review workflow. Preserve unrelated work and keep `skill-engineering` stable as the review reference.
6. For each skill, record the entire file set, metadata/version, ten-dimension assessment, specific recommendations, effort/priority/dependencies and prospective cases. A finding needs a file or section and a consequence. Adequate skills may receive a preserve-and-evaluate plan.
7. Inspect external `SKILL.md` plus supporting implementation, scripts, references, templates, agent definitions and test machinery when present. Record commit-pinned links and inspection paths. Read upstream code as evidence; do not execute downloaded scripts.
8. Synthesize gaps and patterns only after evidence exists. Cross-reference reference IDs `R01–R20`, pattern IDs `PATT-01–PATT-20`, infrastructure observations `I01–I10`, and gap IDs `G01–G13`.
9. Check document coverage and links and format only owned changed files. After every reviewer stops writing, the coordinator checks versions and descriptions, regenerates the index for skill-content changes, runs `npm run verify` and reconciles all changes against the recorded baseline. Documentation-only work does not require index regeneration. Report failed, unavailable and unexecuted checks explicitly.

For each proposed correction, retain its source location and evidence, affected capability, priority, effort, dependencies, acceptance criterion and remaining uncertainty. Keep implementation unperformed. Compare source hashes to the resumption snapshot and attribute pre-existing differences separately. Reuse the original individual assessments only where their recorded source baseline still applies; current reviews supersede affected conclusions without converting historical checks into fresh results. The runtime pilot does not limit catalog assessment coverage or justify delaying the requested plan.

## Assessment rubric for the local census

Each individual assessment addresses these dimensions. This is qualitative static review, not a numerical behavioral benchmark.

| Dimension        | Review question and evidence sought                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Architecture     | Does each file have a coherent responsibility; are scripts/assets proportionate and dependencies justified?                         |
| Instructions     | Are scope, selection, conditional decisions, prerequisites, outputs and limitations explicit?                                       |
| Domain expertise | Are consequential mechanisms and version boundaries coherent; what claims require fresh primary-source or executable confirmation?  |
| Context          | Is the common decision path compact; are conditional references routed without hiding critical guards?                              |
| Workflow         | Can the agent investigate, decide, act when authorized, verify and recover without inventing missing evidence?                      |
| Compatibility    | Do intended clients support the required tools, paths, metadata and orchestration; does installed projection preserve the contract? |
| Testability      | Are success/failure observations and realistic positive/negative cases available; does any executable test actually run?            |
| Maintainability  | Can knowledge, versions and resources change locally without hidden coupling or duplicated policy?                                  |
| Security         | Are untrusted evidence, secrets, external side effects, destructive operations and script capabilities handled in context?          |
| Documentation    | Are purpose, triggers, limitations, examples and resource routes discoverable and accurate?                                         |

Static domain review is not an exhaustive certification of every Java, JVM, database, framework or distributed-systems claim. Reviewers flag unsupported or version-sensitive conclusions; absence of a reported defect means no supported defect was identified within this inspection, not proof of correctness. No requirement to rewrite sound content follows from this audit.

## Measured source baseline

The initial nonignored census contains **305 packages and 1,609 files**, with **3,640,591 UTF-8 bytes across SKILL.md entrypoints**. The median entrypoint is **11,887 bytes**. Manifest descriptions total **233,458 JavaScript string characters**; this is a reproducible text-size proxy, not a token count or observed client payload. There are **753 direct required dependency declarations**, counted as manifest dependency-list entries, not runtime invocations. No nonignored catalog `agents/` resources were found; adapter-generated client metadata is a separate mechanism.

The largest initial entrypoint is `collaborative-feature-definition` at 29,324 bytes. Length alone is not a defect. These measurements select routing/activation pilot candidates; they do not establish optimal limits. Twelve packages contain files under script or test-like paths, including test assets; this heuristic does not imply twelve runnable suites or measured coverage.

Local environment: Node `v25.6.1`, npm `11.9.0`, Windows PowerShell. CI's Node/platform matrix remains a separate validation condition. Full physical and historical inventory boundaries are recorded in document 04.

## Bias controls and limitations

Reviewers share a filesystem and rubric; they are independent assignments, not blinded experimental raters. Coordinator review and coverage reconciliation reduce omissions, but do not measure inter-rater agreement. Existing strengths and counterexamples are retained to limit standardization bias. Hypothesized context savings require paired executions; moving text into references can increase tool calls or conceal necessary information.

External source changes are bounded by pinned revisions and access date, but current documentation can drift. Vendor documentation about discovery paths is not sufficient to change this repository's binary-verified path contract. Runtime versions and capability probes must precede compatibility changes. Live automatic activation, token usage, production effects and before/after skill efficacy are **not measured by this investigation**.

Historical local runs are reported with their actual sample and limitations in documents 04 and 09. The audit generator's heuristic before/after quality scores are not adopted as benchmark evidence. Final check results and any unavailable checks belong in the executive summary; a failed global check cannot be relabeled as a passing modernization benchmark.
