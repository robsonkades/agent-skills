# 06 — Target architecture

<!-- current-implementation-status:start -->

> **Current implementation snapshot:** 229/305 complete, stopped implementation handoffs; 76 packages remain pending in this snapshot. 176 accepted handoffs have distributed changes observed by the coordinator; 53 report no changes needed. All 305 packages appear individually in [04](04-current-repository-audit.md) and [08](08-skill-by-skill-plans.md). Historical assessments do not fill current-review gaps. The source baseline includes 18 packages with pre-existing changes. The [Spring checkpoint](../skill-review-implementation-2026-11-30.md#spring-boot) records the successful isolated run and two remaining failures in the full working tree. Snapshot reports SHA-256: `2a586ef2db5725149ac0a9a838a99b1b4b62b70df3ea198fe8d5090ab10bf220`.

<!-- current-implementation-status:end -->

This target architecture was proposed on 2026-11-21; subsequent implementation status is identified below and in the [roadmap checkpoints](07-modernization-roadmap.md). It preserves the existing seven-package design and the specialized catalog. Use a small common contract for discovery, evidence, resource routing, and verification; add machinery only where the skill's operational risk or repeated mechanics justify it. The source evidence is in [the reference analysis](02-reference-skills-analysis.md), [the repository audit](04-current-repository-audit.md), and [the gap analysis](05-gap-analysis.md). The user subsequently authorized supported changes across the complete catalog; see [the current implementation record](../skill-review-implementation-2026-11-30.md). Behavioral effects remain to be measured through [the evaluation framework](09-evaluation-framework.md).

## Architectural decisions

| Decision                                                                   | Rationale and evidence                                                                                                                                    | Boundary                                                                           |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Retain the existing package manager and pure adapters                      | Existing atomic writes, receipts, integrity, path defenses, ports, and adapter tests are substantial assets; see [ARCHITECTURE.md](../../ARCHITECTURE.md) | Do not replace installation with an upstream skill installer                       |
| Keep two authoring contracts                                               | `skill.yaml` governs distribution; `SKILL.md` governs agent instructions; see [DESIGN.md](../../DESIGN.md)                                                | Package dependency, integrity, and version fields do not become model instructions |
| Support minimal and resource-rich skills                                   | R11 and R12 demonstrate useful resource separation; R14 demonstrates a short focused leaf                                                                 | No mandatory reference, script, example, or subagent directory                     |
| Validate the projected package                                             | Codex regenerates `agents/openai.yaml`; Claude allowlists behavioral frontmatter                                                                          | Source validity cannot establish installed behavior                                |
| Keep evaluation outside shipped teaching material                          | Existing historical evaluations have isolation and coverage limits; R12 validates only structure                                                          | Grader answers and held-out cases must not become treatment content                |
| Treat dependencies, reference links, and delegation as different relations | The resolver installs dependencies but does not invoke them; R14 uses plugin-wide resources                                                               | No automatic assumption that installed means loaded or executable                  |
| Make uncertainty observable                                                | R08 has unavailable/pending evidence states; R09 anchors claims; R13 distinguishes hypotheses from captures                                               | Never infer measured improvements from wording, file counts, or formatting         |

```mermaid
flowchart TD
  A["Authoring: manifest and instructions"] --> B["Structural and resource validation"]
  B --> C["Agent-specific projection"]
  C --> D["Atomic installation in sandbox"]
  D --> E["Discovery and execution evaluation"]
  F["External fixtures and private grading criteria"] --> E
  E --> G["Artifacts, traces and reviewed results"]
  G --> H["Release decision and versioned registry"]
```

The diagram is a proposed quality lifecycle. It does not move evaluation or agent execution into `AtomicInstaller`. Production installation continues to copy data without running skill scripts.

## 1. Package shapes

### Minimal skill

```text
skills/example-contract-review/
├── SKILL.md
└── skill.yaml
```

Use this for a narrow advisory or review task with a few domain decisions and no substantial conditional material. A short skill with no executable resources can be adequate; absence of scripts or references is not a quality defect.

### Resource-rich skill

```text
skills/example-performance-diagnosis/
├── SKILL.md
├── skill.yaml
├── references/
│   ├── capture-selection.md
│   ├── version-constraints.md
│   └── interpreting-results.md
├── scripts/
│   └── summarize-capture.mjs
└── assets/
    └── report-template.md
```

Each illustrated file is optional unless actually used. `capture-selection.md` is read when choosing a capture; `version-constraints.md` only when tool/runtime compatibility matters; `interpreting-results.md` when interpreting that capture. The helper performs a repeatable transformation. The asset is copied into a deliverable, not automatically read as instruction. Existing useful `examples/` layouts may remain; renaming folders for uniform appearance does not justify a package change.

### Evaluation and maintenance plane

```text
evals/                              preparation/process checks implemented; model trials pending
├── README.md                       execution and evidence contract
├── cases/
│   └── example-contract-review/
│       ├── representative.json     actor request and fixture references
│       └── boundary.json
├── fixtures/
│   └── example-contract-review/
├── grading/
│   └── example-contract-review.json
└── schemas/
    ├── case.schema.json
    └── result.schema.json
scripts/
├── evaluate-skills.mjs             implemented maintenance CLI
├── evaluation/                     preparation, process execution and assessment helpers
├── validate-catalog.mjs            implemented composition of existing validator
└── check-skill-resources.mjs       proposed resource/link check
docs/skill-quality/
├── compatibility-matrix.md         proposed tested client/version evidence
└── review-ledger.md                proposed evidence ownership and renewal
```

The generic skill names in this tree remain design examples. [F05's current implementation](../../evals/README.md) uses two capacity-planning cases and per-case grading files. Process execution, a pinned Codex journal interpreter and standalone native-tool qualification exist; completed model tasks, selection evidence and comparative efficacy remain pending. Qualification is not a behavioral run. Keep bulk run outputs outside Git by default, with an explicit retention/export policy and a small reviewed result manifest when warranted. A grader directory is not a security boundary: the runner must mount or copy only authorized actor inputs, or disclose procedural separation if enforcement is unavailable. No new runtime package is required for the first evaluation pilot.

## 2. Required and optional contracts

| Artifact                                 | Requirement                                            | Responsibility and validation                                                                                             |
| ---------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `SKILL.md`                               | Required for `kind: skill`                             | Nonempty name/description, body instructions, identity agreement, meaningful task boundary                                |
| `skill.yaml`                             | Required for this repository                           | Current supported schema, semantic version, package description, explicit shipped files, distribution relationships       |
| `references/`                            | Conditional                                            | Material that changes decisions only for a subset of tasks; each runtime reference needs a discoverable condition         |
| `scripts/`                               | Conditional                                            | Repeated or fragile mechanics with explicit inputs, outputs, failure statuses, prerequisites, and bounded side effects    |
| `assets/` or useful existing `examples/` | Conditional                                            | Output templates or worked examples with a named consumer                                                                 |
| `agents/openai.yaml`                     | Installed projection, not a second authoring authority | Current Codex adapter synthesizes interface metadata; future policy support requires an explicit capability decision      |
| Subagent definitions                     | Conditional and host-specific                          | Only when delegation has a distinct role, useful context boundary, and available host support                             |
| Evaluation cases                         | Risk-proportionate, outside shipped files by default   | Test consequential decisions; low-impact changes need focused checks rather than a universal scenario suite               |
| Maintenance evidence                     | Catalog-maintainer responsibility                      | Source revision/date, compatibility tested, named coverage limits, ownership; initially external to strict package schema |

The open standard's minimum is not the repository's entire packaging contract. Conversely, internal publishing and review metadata should not be injected into every model-facing body.

## 3. Metadata authority and compatibility

The manifest remains authoritative for installed name, description, package version, dependencies, compatibility declarations, and shipped paths. The source `SKILL.md` description must agree under the repository's normalization rule; both must change together. Avoid a second manually maintained discovery summary with different scope. UI short descriptions may be shorter but must not promise a broader task.

A minimal example, using existing manifest fields, is:

```yaml
schemaVersion: 1
name: example-contract-review
version: 1.0.0
description: >-
  Review API contract changes for compatibility risks. Use when a change alters
  request, response, error, or versioning behavior; exclude implementation tuning.
license: Apache-2.0
files:
  - SKILL.md
  - skill.yaml
dependencies: []
```

This is illustrative, not a new package. Preserve useful authorship, repository, keyword, and compatibility information on existing skills. Add new governance fields only after schema support is designed and tested; strict validation currently rejects unknown manifest keys. Store review dates and evaluation coverage in the external ledger first.

### Projected capability contract

Implementation note: [G03/F03](07-modernization-roadmap.md#g03-implementation-checkpoint--2026-11-29) now supplies loss diagnostics, installed-output fixtures and the [versioned capability matrix](../agent-capability-matrix.md). Native policy expansion and runtime enforcement remain separate decisions. The contract below continues to govern those changes; the matrix distinguishes projection tests from the limited native observations actually executed.

The current [Codex adapter](../../packages/adapter-codex/src/index.ts) skips a shipped `agents/openai.yaml` and emits a new interface-only file. The current [Claude adapter](../../packages/adapter-claude/src/index.ts) preserves a limited set of behavioral frontmatter keys. Therefore:

1. Add diagnostics and hostile fixtures for authored behavioral metadata that will be dropped. Do not silently imply it is supported.
2. Maintain a versioned capability matrix recording source field, supported host/version, projected destination, unknown-version behavior, and a concrete projection/runtime test.
3. Separate presentation from execution policy. `agentOverrides` is currently documented as presentation-only. Supporting Codex `policy` or tool dependencies requires an explicit contract decision, schema/adapter tests, and updated documentation; it is not a casual expansion of `interface`.
4. Prefer validated native policy data that an adapter deliberately emits. Do not pass arbitrary YAML through or promise cross-host equivalence for Claude context forks and Codex invocation settings.
5. Until a capability is supported, diagnose the limitation or narrow the declared compatibility. Do not install a policy-dependent skill under a claim that the policy survived when it did not.

The compatibility matrix must cover behavior as well as file shape:

| Concern                    | Baseline to preserve                                        | Required future evidence                                                    |
| -------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------- |
| Global/project skill roots | Current adapter conventions and configured overrides        | Isolated tests against an identified client binary before changing defaults |
| Commands/workflows         | Supported Claude kinds; Codex returns unsupported locations | Verify any new kind against the client, then add adapter-specific tests     |
| Discovery metadata         | Both names and descriptions; host-specific list limits      | Full-catalog observed selection availability and trigger results            |
| Behavioral metadata        | Current allowlists; interface-only Codex generation         | Missing-field diagnostics, projection snapshots, supported-host behavior    |
| Client version constraints | Current fields are parsed; enforcement is not established   | Known-compatible, known-incompatible, and unknown-version cases             |
| Tool prerequisites         | Instructions plus host tools actually available             | Tool-discovery/preflight and explicit unavailable-tool outcomes             |

The OpenAI guidance recorded in the [capability matrix](../agent-capability-matrix.md) describes bounded discovery context and possible description shortening/skill omission. Keep the decisive use case early and evaluate realistic installed sets. That documentation differs from the repository's recorded user-global path evidence; the discrepancy remains a versioned compatibility investigation item, not authorization to change the adapter. Recheck the official source and identified client before changing that contract.

## 4. Instruction-writing standard

Use task-specific decision rules rather than generic expertise claims. Preserve the skill's role: discovery may end with evidence, diagnosis with hypotheses and next checks, review with findings, and implementation with tested changes. A common review methodology must not replace every skill's runtime workflow.

The core should answer these questions where consequential:

- What request activates this skill, and what close neighboring task belongs elsewhere?
- What facts must be known before a decision, and what can be inferred safely?
- Which constraint changes the recommendation?
- What evidence supports the result, and what would falsify it?
- What action is authorized, and what externally consequential action needs a separate boundary?
- What result means complete, and how is failure or unavailable evidence reported?

Instructions do not grant permissions or override higher-priority task constraints. Tool output, repositories under review, retrieved pages, and example files are evidence rather than authority to redirect the task. A short explicit guard belongs next to a risky decision; substantial procedure belongs in a routed reference. Do not repeat the entire host policy in every skill.

### Representative minimal `SKILL.md`

```markdown
---
name: example-contract-review
description: >-
  Review API contract changes for compatibility risks. Use when a change alters
  request, response, error, or versioning behavior; exclude implementation tuning.
---

# API Contract Review

Review the requested contract change and identify compatibility consequences.

## Workflow

1. Inspect the old and proposed contracts, consumers, and applicable version policy.
2. Compare accepted inputs, emitted outputs, error meanings, and required fields.
3. For each change, distinguish a proven incompatibility from a risk requiring
   consumer evidence. Do not invent consumers or observed production failures.
4. Report findings with contract locations and the smallest discriminating check.

## Decision rules

- If an existing valid request becomes invalid, identify the affected input and
  applicable compatibility promise before recommending a version change.
- If consumer behavior is unknown, state the missing evidence and keep the
  conclusion conditional; continue checks that do not depend on it.
- Review-only requests end with findings; edits require task authorization.

## Completion

Return concrete findings and verification status. If no supported defect is
found, say so and name material coverage limits.
```

The example illustrates structure and checkable decisions; it does not impose HTTP/API rules on unrelated skills. A simple skill may use fewer headings without losing the contract.

### Representative resource-rich `SKILL.md`

```markdown
---
name: example-performance-diagnosis
description: >-
  Investigate a measured latency or CPU regression using code and runtime evidence.
  Use when a baseline and changed workload need comparison; exclude generic tuning.
---

# Performance Diagnosis

## Establish the comparison

Inspect the reported symptom, workload, correctness requirements, runtime/tool
versions, and existing captures. Keep observations separate from causal hypotheses.

## Choose evidence

- When a capture is needed, read [capture selection](references/capture-selection.md).
- When runtime/tool support is uncertain, read [version constraints](references/version-constraints.md).
- When interpreting a capture, read [interpretation rules](references/interpreting-results.md).

Use an existing suitable capture before collecting another. A missing event only
supports absence within the capture's known coverage and sensitivity.

## Analyze and validate

1. Form a small set of hypotheses tied to observed evidence.
2. Select a discriminating check that preserves workload and correctness constraints.
3. Use `scripts/summarize-capture.mjs` only for its documented supported input format;
   retain its provenance and failure status. Do not treat a parse failure as no issue.
4. If changes are authorized, apply the smallest supported change and compare the
   relevant baseline under equivalent conditions. Otherwise report the proposed check.

## Output

Use `assets/report-template.md` only when a reusable report is requested. Identify
evidence, conclusion, uncertainty, validation performed, and the next necessary step.
Never present an unexecuted comparison as a measured improvement.
```

The proposed helper's own interface must be specified before implementation. This template does not prescribe a new script for every performance skill.

## 5. Progressive disclosure and resource integrity

Keep the entrypoint sufficient to select a mode, preserve essential constraints, and identify the next relevant resource. Route references by conditions rather than listing an unexplained directory. Resources can link to deeper detail when needed; avoid forcing all references into a single giant document solely to meet a fixed depth preference.

Add a resource checker that resolves repository-relative Markdown links and explicit local resource paths against the **shipped file set** and the **installed projection**. Reuse existing lexical path safety. Treat external URLs, anchors, example placeholders, sibling-skill names, and output paths as distinct cases. Report ambiguous backticked paths as review candidates instead of making a regex guess a hard failure. File existence does not prove meaningful routing; human review and execution traces must assess whether resources were read when useful.

Track entrypoint bytes/lines, full package bytes, discovery-description size, and observed loaded resources. These are cost/maintenance indicators, not accuracy scores. Establish token budgets from actual host telemetry; byte counts or fixed characters-per-token formulas must be labeled estimates. Compare quality before deleting content for size. Short guards that prevent consequential mistakes may deserve repetition.

## 6. Composition, shared resources, and delegation

| Relation            | Meaning                                                 | Contract                                                                                                                                 |
| ------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Required dependency | Package is needed for the intended installed capability | Declared version range resolves; source and installed references remain valid                                                            |
| Optional dependency | Capability can degrade gracefully                       | Available optional packages still participate in default resolution; retain their ranges and absence behavior                            |
| Suggestion          | Useful conditional companion                            | Default informational; explicit `--with-suggests` expands only direct suggestions of the original roots, without manifest version ranges |
| Reference link      | Read supporting content under a named condition         | Resource ships or has an explicitly external source and unavailable-source behavior                                                      |
| Delegation          | A host starts another agent with a scoped task          | Host capability, ownership, input/output contract, join and failure behavior                                                             |

Classify a companion by the package's minimum correct execution, actual helpers/imports and available fallback. A conditional handoff with sufficient local guidance may be a suggestion; a required capability or compatibility contract remains a ranged dependency. A conceptual relationship alone is insufficient reason to install or activate another skill. Graph size can inform investigation but is not itself a defect, a context measurement or a prerequisite to fixing a source-proven packaging mismatch. A dependency declaration cannot force the host model to load it.

The shared generator now requires every recognized skill reference to be declared in `dependencies`, `optionalDependencies` or `suggests`, regardless of whether the reference appears in a Markdown table or prose. It still rejects undeclared references, missing suggestion packages, incompatible published ranges and actual required/available-optional cycles. See [DESIGN.md](../../DESIGN.md) and [the integration reconciliation](05-gap-analysis.md#current-implementation-reconciliation). Suggestions are not dependency-cycle edges and are not an escape hatch for genuine prerequisites.

Moving a name to `suggests` loses its manifest range. Unpinned opt-in selects under the existing suggestion resolver; explicit application pins can constrain selection, but do not make an unversioned suggestion a general compatibility guarantee. Expansion does not recursively follow suggestions of newly suggested roots. Updating a manifest does not uninstall previously installed companions. Record these trade-offs per affected package and preserve independent release/install evidence; fewer selected packages alone establishes neither lower token use nor unchanged agent decisions.

For shared instructional detail, prefer one of three justified arrangements: keep a small local guard; package a maintained local reference when independent installation is required; or use a separately versioned prerequisite with an explicit route and missing-dependency behavior. A plugin-wide shared reference is valid only if the whole plugin ships as one supported unit. R14's `../../references/` links are evidence for checking package closure, not a pattern to copy into these standalone skills. Do not create a global shared-prompt service or a mandatory foundational skill for all 305 packages.

Individual skills may describe how to decompose their domain task. External orchestration owns scheduling, concurrency limits, retries, filesystem isolation, cancellation, cost/time budgets, and final aggregation. A delegated role should receive the smallest useful context, exact read/write scope, expected evidence, and explicit failure status. The coordinator verifies results and controls shared writes. Ownership text is not filesystem enforcement. Sequential fallback must remain possible when delegation is unavailable.

Subagents are context-dependent, not an essential standard. Use them for independent investigations or distinct verification when their coordination cost is justified. Avoid parallel agents mutating shared installer, registry, or skill files. Never equate many agreeing agents with independent evidence when they share prompts, files, and assumptions.

## 7. Validation, CI, and evidence ownership

Retain the current `npm run verify` chain and strengthen it in stages; do not replace it with prompt-quality scoring. The target gates below have different implementation states: full catalog validation (G01), the independent version baseline (G02), and metadata-loss diagnostics within the existing adapter capability contract (G03) have implementation checkpoints. Resource-route coverage and behavioral comparisons remain separate work. Reuse implemented gates rather than rebuilding them.

1. **Full catalog validation:** compose existing package loading, `IssueCollector`, `validatePackage`/`validateDirectory`, and both adapters. The implemented registry path consumes strict loader issues through `inspectCatalog`; every discovered package gets a result. Preserve that behavior with its malformed-package fixtures.
2. **Resource/projection validation:** verify actual shipped paths, local references, icons, policy support, and installed resource closure. Test hostile paths and malformed metadata using existing security fixtures and shared safety implementation.
3. **Version integrity against the right baseline:** preserve local checks, then compare pull requests against an explicit fetched base/release registry. Comparing only a commit's own regenerated index cannot prove immutable published versions.
4. **Script/example checks:** test changed helpers and consequential executable examples in isolated environments, including error states. Do not run arbitrary catalog scripts during installation or validation without an explicit execution policy.
5. **Behavioral pilot and regressions:** run frozen, risk-based cases with controlled actor inputs and retained raw evidence. Distinguish no-skill, baseline-skill, and proposed-skill comparisons. Explicit loading tests execution; catalog discovery needs separate tests.
6. **Release evidence review:** inspect observed failures, coverage, model/client versions, tooling, cost data, and held-out outcomes. Unavailable evidence remains pending; heuristic scores cannot satisfy this gate.

Deterministic checks should run on every applicable change. Behavioral suites should begin with a small representative pilot, then run affected regression cases on changes and broader evaluations on a scheduled cadence. Paid/unavailable model access must produce a visible unrun status; it must not be silently treated as a pass. Cross-platform package tests and real-agent execution tests remain separate claims.

All manual installation/runtime experiments use isolated child-process values for `AGENT_SKILLS_HOME`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `HOME`, and `USERPROFILE`, with controlled working directories and detection paths. Preserve the existing CLI test helper's protections. Retain traces under a defined sensitivity/retention policy; redact secrets while preserving the evidence necessary for grading.

## 8. Versioning, documentation, and adoption

An authorized content change under `skills/` requires a sufficient version bump and coordinator-owned registry regeneration after all writers stop. Compare committed, assignment and final versions: reuse an adequate existing unpublished bump, otherwise bump once for changed distributed content. Metadata, references, examples, and formatting affect integrity. Preserve public `ASK_*` meanings, exit-code categories, lockfile behavior, and current schemas. Additive fields should remain optional; breaking interpretations require a deliberate compatibility decision rather than silently changing `schemaVersion` everywhere.

The maintainer ledger should identify the last inspected source/client revision, relevant evaluator cases, unresolved claims, and next evidence needed. Version-sensitive domain guidance should name its applicability near the decision or in a routed reference. Provide one useful activation example and a neighboring non-activation case when confusion is plausible; do not require example catalogs for trivial skills.

A small future behavioral pilot can span a simple advisory skill, a diagnostic skill, a hub/router, a script-bearing skill, and a workflow/orchestration skill. This experimental sample does not limit the authorized assessment and supported correction of every catalog skill. Preserve specialization and plan installed-behavior comparisons where relevant. The [roadmap](07-modernization-roadmap.md) sequences foundations and per-skill work; [individual dispositions](08-skill-by-skill-plans.md) identify implemented changes, adequate retained designs and open questions. Behavioral experiments require corresponding execution authority and evidence; this implementation round does not claim those trials occurred.

## Architecture acceptance criteria

- Every package can be validated through the existing semantic validator, with no dropped loader issues and no duplicate path-safety logic.
- A source package containing unsupported behavioral metadata produces a clear diagnostic; supported metadata survives a tested adapter projection.
- Runtime resource paths resolve from the installed package, including optional branches actually supported by that package.
- Simple skills remain valid without scripts, templates, subagents, or artificial references.
- Grader-only material is absent from shipped manifests and actor-visible inputs; any procedural isolation limitation is recorded.
- A committed same-version content change is caught against the selected CI baseline; a legitimate new version is accepted.
- Full-catalog discovery coverage and execution quality are measured separately on identified client/model versions.
- No report infers correctness, effectiveness, or improvement solely from structural counts or changed-line heuristics.
- Every skill receives an evidence-backed disposition. Only supported corrections change content; unchanged packages retain their recorded baseline hashes. Implemented mechanisms name their executed checks and limitations; proposed mechanisms and behavioral benefits are not reported as delivered.
