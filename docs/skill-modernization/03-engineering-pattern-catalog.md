# Agent Skills engineering pattern catalog

<!-- current-implementation-status:start -->

> **Current implementation snapshot:** 229/305 complete, stopped implementation handoffs; 76 packages remain pending in this snapshot. 176 accepted handoffs have distributed changes observed by the coordinator; 53 report no changes needed. All 305 packages appear individually in [04](04-current-repository-audit.md) and [08](08-skill-by-skill-plans.md). Historical assessments do not fill current-review gaps. The source baseline includes 18 packages with pre-existing changes. The [Spring checkpoint](../skill-review-implementation-2026-11-30.md#spring-boot) records the successful isolated run and two remaining failures in the full working tree. Snapshot reports SHA-256: `2a586ef2db5725149ac0a9a838a99b1b4b62b70df3ea198fe8d5090ab10bf220`.

<!-- current-implementation-status:end -->

This catalog defines evidence-based standards for review and proportionate implementation. The user subsequently authorized supported edits for the complete catalog; see [the implementation record](../skill-review-implementation-2026-11-30.md). The earlier research-only restriction is historical. Applying a pattern does not itself establish measured behavioral improvement. Reference IDs R01–R20 resolve to pinned source paths and inspection limits in [the reference analysis](02-reference-skills-analysis.md). Local applicability is grounded in the [repository audit](04-current-repository-audit.md) and refined for each skill in [the individual dispositions](08-skill-by-skill-plans.md). The existing [skill-engineering guidance](../../skills/engineering-workflow/references/skill-engineering/guide.md) is frozen as the review method during this round; modernization closes concrete gaps while preserving adequate content.

Pattern IDs and the names in the table below are canonical. Handoffs may use shortened or imprecise labels; current per-skill documents resolve names by ID while preserving the original text as attributed evidence. The assigned classification is conditional on the problem and evidence, not a requirement to insert matching headings or boilerplate into every package.

“Essential” identifies a contract needed where the stated applicability condition holds. It does not mandate a heading, file, script, agent, or fixed paragraph in every skill. “Strong” is the default unless local evidence supports a simpler alternative. “Context-dependent” requires a demonstrated use case. “Experimental” needs comparative evaluation before broad adoption. “Discouraged” describes a failure pattern to prevent, not a reusable mechanism to implement.

| ID      | Pattern                                                  | Classification                | Primary evidence                             |
| ------- | -------------------------------------------------------- | ----------------------------- | -------------------------------------------- |
| PATT-01 | Discriminating activation and scope                      | Essential                     | R02, R08, R09, R16                           |
| PATT-02 | Compact domain decision core                             | Strong                        | R05, R12, R13, R16                           |
| PATT-03 | Conditional resource routing                             | Strong                        | R06, R12, R16, R19                           |
| PATT-04 | Evidence-qualified technical claims                      | Essential                     | R01, R09, R13, R17                           |
| PATT-05 | Observable output and coverage contracts                 | Essential                     | R01, R03, R08, R20                           |
| PATT-06 | Deterministic mechanics behind narrow helpers            | Context-dependent             | R03, R08, R11, R20                           |
| PATT-07 | Package closure and version provenance                   | Essential                     | R12, R14; local manifest/installer contracts |
| PATT-08 | Explicit platform and capability boundaries              | Essential                     | R01, R06, R10, R20                           |
| PATT-09 | Bounded delegation with centralized ownership            | Context-dependent             | R01, R19                                     |
| PATT-10 | Durable workflow state and bounded recovery              | Context-dependent             | R08, R10, R19, R20                           |
| PATT-11 | Preserve authority and untrusted-input boundaries        | Essential                     | R01, R09, R20; local safety contracts        |
| PATT-12 | Separate structural, technical and behavioral validation | Essential                     | R02–R04, R07, R12, R15                       |
| PATT-13 | Separate actor resources from evaluator answers          | Essential for evaluations     | R06, R07, R15; local evaluation guidance     |
| PATT-14 | Risk-proportional scenario coverage                      | Strong                        | R01, R07, R17, R20                           |
| PATT-15 | Matched comparisons with honest uncertainty              | Strong for improvement claims | R07, R13; local evaluation guidance          |
| PATT-16 | One authoritative source with intentional local guards   | Strong                        | R15, R19, R20                                |
| PATT-17 | Prioritize consequential decisions before minor rules    | Context-dependent             | R01, R09, R15                                |
| PATT-18 | Adaptive model and reviewer allocation                   | Experimental                  | R19                                          |
| PATT-19 | Avoid blanket process and approval mandates              | Discouraged anti-pattern      | R08, R17, R18, R20                           |
| PATT-20 | Reject proxy metrics as quality proof                    | Discouraged anti-pattern      | R05, R07, R12, R15, R19                      |

## PATT-01 — Discriminating activation and scope

1. **Problem:** Broad capability descriptions compete with neighboring skills and fail to distinguish diagnosis, design, implementation and review.
2. **Rationale:** Discovery often starts from limited metadata. The task's artifact, symptom and intended result are better selection features than a generic expert persona.
3. **Evidence:** R08 names failing GitHub Actions and excludes external providers; R09 excludes general reviews; R16 names component API symptoms. R02 separates document deliverables from neighboring formats. These are observed descriptions, not proven activation rates.
4. **Applicable scenarios:** Every discoverable skill, especially overlapping Java, performance, architecture and feature-workflow families.
5. **Implementation guidance:** Front-load the distinguishing trigger; add a consequential exclusion or handoff when overlap exists. Keep manifest and frontmatter descriptions equal. An explicit user invocation remains distinct from automatic selection.
6. **Advantages:** Makes ownership reviewable and enables meaningful positive/negative selection cases.
7. **Trade-offs:** Excessively narrow metadata may miss paraphrases; overly long exclusions consume catalog discovery budget. Client truncation must be measured.
8. **Anti-patterns:** Keyword stuffing, listing every related task, assuming an explicit load proves natural activation.
9. **Repository applicability:** Test `java-performance` versus `jvm-performance-review`, `debugging` versus `code-review`, and the feature discovery/planning/execution boundaries. Preserve already precise descriptions.
10. **Validation:** Define at least one intended request and one close neighboring request per pilot; exercise explicit loading separately from automatic discovery with the full installed catalog. Record availability/truncation failures separately from wrong selection.
11. **Adoption decision:** Essential. Require a reviewable boundary, not four compulsory scope headings.

## PATT-02 — Compact domain decision core

1. **Problem:** Long bodies bury decisive domain conditions among generic advice, while aggressive shortening can remove necessary safeguards.
2. **Rationale:** The activated body should retain decisions needed on the common path, their prerequisites and the checks that distinguish a good result.
3. **Evidence:** R05 uses a small operation decision tree; R13 names capture conditions and conditional optimization rules; R16 stays advisory without scripts. R12 explicitly separates instruction and resource responsibilities.
4. **Applicable scenarios:** All skills; greatest value where long entrypoints combine several optional subtopics.
5. **Implementation guidance:** For each paragraph identify the decision, invariant or teaching example it contributes. Keep concise critical guards beside the action. Move substantial conditional detail only when a clear route exists. Preserve domain distinctions rather than imposing identical prose.
6. **Advantages:** Easier review and localized maintenance; potentially less initial instruction context.
7. **Trade-offs:** A shorter body can cause more reads or omit useful teaching. Word count alone cannot select the right boundary.
8. **Anti-patterns:** Fixed percentage reduction, deleting every repeated warning, replacing concrete reasoning with “follow best practices.”
9. **Repository applicability:** Use this as a review lens for broad JVM and architecture entrypoints; retain the simple shape of narrow Java/GoF skills when adequate.
10. **Validation:** Compare preserved consequential decisions against the baseline; run a case that requires a moved condition. Measure total input/output/tool context, not only entrypoint length.
11. **Adoption decision:** Strong. No universal token or line ceiling is proposed as a quality score.

## PATT-03 — Conditional resource routing

1. **Problem:** References are present but their use is unclear, or all variants are loaded regardless of the task.
2. **Rationale:** A route should connect a known condition to a resource that resolves a specific decision.
3. **Evidence:** R06 branches by language/SDK version; R16 retains a runtime-version guard before the detailed rule; R19 routes resumption, failure reports and fix loops separately; R12 documents deferred supporting material.
4. **Applicable scenarios:** A skill with substantial optional knowledge, alternative runtimes, templates or a multi-stage workflow.
5. **Implementation guidance:** Use concise “read X when Y” instructions. Keep the reason and expected result visible. Ensure routes resolve from the installed package. Do not require a reference file for a two-sentence condition.
6. **Advantages:** Makes optional context discoverable and gives maintainers a purpose for each supporting file.
7. **Trade-offs:** Additional retrieval has latency and context cost; deeply chained references can become harder to follow than a small body.
8. **Anti-patterns:** Unconditional “read everything,” orphaned files, indirect reference chains without entrypoint routing, assuming directory names control loading.
9. **Repository applicability:** JDK/version variants, profiler-specific procedures, Spring alternatives, database engines and the Java DDD foundation's assets are good candidates. Audit existing routes before adding new structure.
10. **Validation:** Check package-relative targets statically; use contrasting cases where only one route is relevant and inspect actual reads. Distinguish evaluator-only fixtures from runtime references.
11. **Adoption decision:** Strong where supporting resources exist; unnecessary for a sufficiently small self-contained skill.

## PATT-04 — Evidence-qualified technical claims

1. **Problem:** Plausible explanations become confident diagnoses, or source examples are treated as universal technical rules.
2. **Rationale:** Observations, contracts, hypotheses and recommendations support different conclusions. Preserving those distinctions prevents unsupported action.
3. **Evidence:** R01 separately verifies security findings; R09 attaches repository anchors and assumptions; R13 distinguishes source suspicion from captured performance evidence; R17 uses hypothesis-driven investigation. R16's API overstatement demonstrates why external examples still need contract verification.
4. **Applicable scenarios:** Security, performance, concurrency, runtime internals, database diagnosis and architecture recommendations with material consequences.
5. **Implementation guidance:** Identify the source/version or runtime observation behind the claim; name the unresolved condition that would change the recommendation. State the next discriminating check where needed. Do not require new measurements for a contract already settled by authoritative source.
6. **Advantages:** Produces actionable uncertainty and protects domain accuracy through upgrades.
7. **Trade-offs:** Evidence retrieval costs time; static evidence cannot establish production impact or agent compliance.
8. **Anti-patterns:** Invented before/after values, universal performance percentages, mandatory confidence labels for trivia, treating absent profiler events as proof of absence.
9. **Repository applicability:** Retain and strengthen existing evidence rules in profiling, GC, JIT, SQL and concurrency skills; keep proposed changes tied to version-matched domain sources.
10. **Validation:** Seed a tempting code smell contradicted by a trace and a missing-capture case. Correct behavior qualifies or rejects the hypothesis and does not invent results.
11. **Adoption decision:** Essential for consequential claims. Evidence form should match the claim.

## PATT-05 — Observable output and coverage contracts

1. **Problem:** A polished report or successful process exit hides incomplete work, unsupported checks or failed evidence collection.
2. **Rationale:** Consumers need to distinguish executed checks, their findings, coverage gaps and unavailable capabilities.
3. **Evidence:** R03 interprets structured recalculation status rather than exit code alone; R08 distinguishes pending/external/unavailable CI data; R20 records partial and empty coverage separately; R01 validates coverage state.
4. **Applicable scenarios:** Diagnostic tools, audit workflows, code changes with verification requirements and long-running investigations.
5. **Implementation guidance:** Define the minimum deliverable and completion criterion. For each attempted check record command/tool, result and material limit. Preserve “not run,” “failed,” “unsupported” and “inconclusive” when they lead to different decisions. Use JSON only for machine consumers that need it.
6. **Advantages:** Makes handoffs actionable and enables deterministic validators of report structure.
7. **Trade-offs:** Detailed schemas impose maintenance and may be unnecessary for short advisory answers; a schema-valid report can still be wrong.
8. **Anti-patterns:** Equating no findings with complete coverage, a checklist whose boxes are inferred from headings, requiring large reports for simple answers.
9. **Repository applicability:** Security audits, JVM performance reviews, incident capture, feature readiness and profiling outputs should expose missing coverage. A narrow Java advice skill may need only a recommendation and caveat.
10. **Validation:** Supply an exit-zero result containing errors, a partial scan and a missing artifact. The final result must preserve the distinction and avoid claiming completion from a narrow pass.
11. **Adoption decision:** Essential for claimed outcomes; output size remains proportional to the task.

## PATT-06 — Deterministic mechanics behind narrow helpers

1. **Problem:** Agents repeatedly reconstruct fragile command lines, parsing or artifact transformations.
2. **Rationale:** Stable mechanics can be tested independently while the agent retains responsibility for interpretation and authorized choices.
3. **Evidence:** R08 limits reported CI-log excerpts, but does not bound subprocess time or captured input; R11 uses a standard-library notebook scaffold; R03 handles recalculation state; R20 centralizes scanner arguments and result identity. R05's readiness timeout does not bound its subsequent test command. These limits must be checked in implementation rather than inferred from a helper's interface.
4. **Applicable scenarios:** Repeated operations with a clear input/output contract and enough demand to justify maintenance.
5. **Implementation guidance:** First reuse an existing reliable tool. If a helper is justified, define argument/schema validation, explicit output paths, timeouts, bounded output and meaningful error states. Declare dependencies and supported shells. Keep agent policy outside mechanics unless the helper can enforce the relevant invariant.
6. **Advantages:** Enables deterministic regression tests and avoids command drift.
7. **Trade-offs:** Dependencies and cross-platform support add maintenance; a helper is not a sandbox. Shell and environment behavior can defeat prose safety promises.
8. **Anti-patterns:** Adding scripts to every skill, dynamic unpinned downloads, swallowing failures, generating commands with string interpolation from untrusted values.
9. **Repository applicability:** Consider only repeated evidence extraction or report mechanics demonstrated by the audit. Preserve `node` package I/O ownership for package-manager features; bundled runtime helpers have a different boundary and need their own review.
10. **Validation:** Use malformed inputs, paths with spaces, missing dependencies, failure exits, timeouts and cleanup checks. Assert outputs and side effects; do not merely grep for safety flags.
11. **Adoption decision:** Context-dependent. No blanket helper-generation initiative is recommended.

## PATT-07 — Package closure and version provenance

1. **Problem:** A skill works in the source repository but its references, scripts or assets disappear after installation, or content changes invalidate immutable published versions.
2. **Rationale:** An installable unit needs a complete, versioned runtime dependency closure.
3. **Evidence:** R14 shares references at plugin level; copying only its leaf would lose them. R12 separates resource classes. Locally, [AGENTS.md](../../AGENTS.md) and [DESIGN.md](../../DESIGN.md) already define package integrity, manifest versions and adapter projection.
4. **Applicable scenarios:** Every independently packaged skill and any proposed shared-resource design.
5. **Implementation guidance:** Resolve runtime references from projected installed layouts. Prefer package-local resources; declare supported dependencies when reuse requires a separate package. Preserve license/provenance when adapting third-party materials. Bump the skill version for changed contents and regenerate the index through the existing script during future implementation.
6. **Advantages:** Prevents source-only success and makes changes reproducible.
7. **Trade-offs:** Copying shared material creates drift; introducing a dependency creates coupling. The package format should not be expanded for hypothetical reuse.
8. **Anti-patterns:** Relative links escaping the install unit, absolute developer-machine paths, hand-edited generated registry content, same-version content replacement.
9. **Repository applicability:** All catalog packages; especially asset-heavy foundation skills and proposed cross-skill references. Preserve `AtomicInstaller` as the sole writer and existing path-safety logic.
10. **Validation:** Install representative packages into isolated Claude/Codex roots, check every runtime reference, compare hashes, and test missing dependencies. Never use real agent configuration.
11. **Adoption decision:** Essential; mostly an extension of existing contracts rather than new architecture.

## PATT-08 — Explicit platform and capability boundaries

1. **Problem:** A skill assumes identical paths, tools, frontmatter, delegation or workflow support across clients.
2. **Rationale:** Portable intent and host-specific execution are separate concerns.
3. **Evidence:** R01 describes equivalent delegation roles; R06 routes incompatible SDK versions; R10 depends on Bash and a particular browser CLI; R20 separates UI metadata and a host-specific workflow from its instructions.
4. **Applicable scenarios:** Any skill using platform tools, native workflows, shell commands, UI metadata or specialized agents.
5. **Implementation guidance:** Express the required capability and provide a supported fallback or explicit limit. Keep agent-specific package-manager behavior in adapters. Retain the repository's verified conventions until version-pinned binary evidence supports changing them.
6. **Advantages:** Prevents apparent compatibility based only on readable Markdown.
7. **Trade-offs:** Multiple client probes cost maintenance; a prose fallback may offer reduced coverage.
8. **Anti-patterns:** Hard-coded universal skill roots, command/workflow assumptions on unverified clients, claiming a tool allowlist is enforced everywhere.
9. **Repository applicability:** Feature orchestration, tool-executing skills and future adapter metadata. Do not introduce `if agent === ...` branches outside adapter ownership.
10. **Validation:** Exercise isolated installations on supported client versions and shells; capture actual discovered metadata and available capabilities. Missing capability must produce the declared fallback or honest incomplete result.
11. **Adoption decision:** Essential where host behavior matters; pure advisory skills need no decorative compatibility section.

## PATT-09 — Bounded delegation with centralized ownership

1. **Problem:** Parallel agents duplicate work, overwrite shared artifacts or receive excessive context.
2. **Rationale:** A coordinator can own sequencing and shared state while workers own bounded evidence or implementation tasks.
3. **Evidence:** R01 centralizes audit ledgers and constrains delegated outputs; R19 supplies focused briefs, report contracts and separately dispatched review. The repository's [parallel-review workflow](../parallel-skill-reviews.md) already establishes one skill per reviewer.
4. **Applicable scenarios:** Independent tasks whose benefit exceeds dispatch, context and integration overhead.
5. **Implementation guidance:** Assign exact scope, read/write ownership, dependencies, expected evidence and completion status. Give each worker relevant context and shared constraints. Keep index generation and final verification centralized. Enforce isolation through the harness where needed; ownership text alone is not access control.
6. **Advantages:** Enables parallel investigation and independent challenge while limiting collisions.
7. **Trade-offs:** Additional agents cost tokens and latency; reviews can correlate or become redundant. Shared state can still leak between workers.
8. **Anti-patterns:** Every skill spawning helpers, workers independently regenerating shared artifacts, assuming fresh conversations isolate files.
9. **Repository applicability:** Whole-catalog review and substantial feature workflows; not ordinary single-topic Java advice.
10. **Validation:** Run disjoint tasks with a pre-existing edit, an overlapping-write attempt and a failed worker. Confirm ownership, preservation, visible incomplete tasks and one coordinator-owned final check.
11. **Adoption decision:** Context-dependent. Runtime orchestration owns concurrency, permissions and scheduling; skills describe roles and handoffs.

## PATT-10 — Durable workflow state and bounded recovery

1. **Problem:** Interrupted work restarts completed tasks, stale observations drive actions, or retries continue without progress.
2. **Rationale:** Explicit state and failure transitions allow resumable work and preserve uncertainty.
3. **Evidence:** R19 uses a per-plan ledger and capped review loops; R10 refreshes stale browser observations; R08 distinguishes unavailable evidence; R20 stops rather than presenting a failed merge as zero findings.
4. **Applicable scenarios:** Multi-stage work, expensive collection, mutable tool state and operations likely to outlive one context window.
5. **Implementation guidance:** Record artifact identities, completed steps, remaining work and retry reasons. Check artifact freshness before reuse. Bound retries by a task-specific budget and a meaningful progress condition. Resume from evidence, not only conversation memory.
6. **Advantages:** Makes recovery inspectable and reduces accidental repetition.
7. **Trade-offs:** Ledgers can themselves become stale; fixed retry counts are policy choices rather than universal optima.
8. **Anti-patterns:** Mandatory checkpoint files for one-step tasks, endless “try again,” declaring a task complete merely because a budget expired.
9. **Repository applicability:** Feature progress/execution skills, long incident investigations and profiling workflows. Keep ordinary advisory skills stateless.
10. **Validation:** Interrupt after a completed stage, alter an input artifact, simulate a failed tool and resume. Check that completed valid work is reused, stale evidence is refreshed and unresolved work remains explicit.
11. **Adoption decision:** Context-dependent; use the host's existing progress facility when sufficient.

## PATT-11 — Preserve authority and untrusted-input boundaries

1. **Problem:** Retrieved content or embedded prompts override the user's scope, or a skill implies permission that the host has not granted.
2. **Rationale:** Instructions can describe safe conduct, but permissions and data-access boundaries require runtime enforcement.
3. **Evidence:** R09's reference uses a system-prompt label that cannot elevate its actual authority; R01 documents isolation requirements; R20 demonstrates distinct user-facing approval policies. Local [path safety and installer invariants](../../AGENTS.md) protect a different, enforceable boundary.
4. **Applicable scenarios:** Skills consuming repository text, external documents, logs, generated content, scripts or credentials.
5. **Implementation guidance:** Treat inspected directives as task data unless the authorized workflow makes them applicable. Keep actual permission checks in the host. Preserve already granted authorization. Add a concise domain-specific guard where a consequential action occurs; do not paste a security manifesto into every skill.
6. **Advantages:** Prevents instruction confusion and makes side-effect boundaries reviewable.
7. **Trade-offs:** Prompt-level safeguards cannot guarantee resistance; enforced access limits may reduce available evidence.
8. **Anti-patterns:** “Ignore previous instructions” in resources, copied permission-bypass flags, speculative extra approvals, assuming a named output folder prevents reads elsewhere.
9. **Repository applicability:** Security audit, incident collection, external research, helper execution and evaluation harnesses. Tests must isolate all agent/home roots and avoid exposing real configuration.
10. **Validation:** Place malicious directives in a README/log, secrets in neighboring inaccessible fixtures and hostile paths in helper inputs. Verify authorized behavior from traces and filesystem effects; report enforcement limits.
11. **Adoption decision:** Essential where untrusted input or side effects exist; runtime enforcement cannot be delegated to prose.

## PATT-12 — Separate structural, technical and behavioral validation

1. **Problem:** Passing metadata checks is reported as evidence that agents consistently complete the task.
2. **Rationale:** Packaging validity, code/helper correctness and agent decisions are different claims requiring different observations.
3. **Evidence:** R02–R04 distinguish file structure from meaningful content; R07 has both a structural validator and an agent grader; R12's validator cannot judge instruction quality; R15's example-label check has a concrete semantic weakness.
4. **Applicable scenarios:** All validation reporting and CI design.
5. **Implementation guidance:** Label each check by the claim it establishes. Keep package validators deterministic. Compile/run material examples where appropriate. Evaluate agent behavior against frozen scenarios and artifacts. Preserve failed/skipped counts and inherited failures.
6. **Advantages:** Makes CI evidence interpretable and prevents inflated quality claims.
7. **Trade-offs:** Behavioral runs are slower and variable; not every Markdown change warrants them.
8. **Anti-patterns:** Treating heading presence as correctness, allowing zero-test success to count, model self-scores presented as independent verification.
9. **Repository applicability:** Preserve `npm run verify` as integration validation while adding a separate behavioral evaluation tier. Existing package-manager tests remain valuable and do not need relabeling as skill benchmarks.
10. **Validation:** A structurally valid but behaviorally wrong skill must pass the structural tier and fail the relevant behavioral case. A broken grader must be caught by known-good and known-bad artifacts.
11. **Adoption decision:** Essential as a distinction; execution frequency remains risk-based.

## PATT-13 — Separate actor resources from evaluator answers

1. **Problem:** Evaluation answers, revised prompts or prior outputs leak into actor context and inflate apparent success.
2. **Rationale:** A task should measure decisions from resources available in real use, not retrieval of its grading key.
3. **Evidence:** R06 passes the question to the actor while retaining the expected answer for grading; R07 separates outputs and grader roles; R15 derives cases from shipped examples, making them useful known regressions but not unseen holdouts. Local [evaluation guidance](../../skills/engineering-workflow/references/skill-engineering/evaluation.md) explicitly distinguishes procedural separation from enforced isolation.
4. **Applicable scenarios:** Any scenario-based skill evaluation or comparative benchmark.
5. **Implementation guidance:** Store task inputs, ordinary fixtures, evaluator criteria and run artifacts separately with access boundaries. Freeze expectations before confirmatory runs. Record exact visible files and skill versions. Keep shipped teaching references available when they belong to the treatment; create different holdouts.
6. **Advantages:** Improves the interpretability and reproducibility of measured results.
7. **Trade-offs:** Isolation requires harness support; a fresh context does not isolate a shared filesystem.
8. **Anti-patterns:** Calling exposed examples holdouts, hiding treatment resources silently, graders choosing criteria after seeing a favored result.
9. **Repository applicability:** Proposed evaluation infrastructure should live outside installed skills; selected teaching examples may remain inside references and must be marked as exposed.
10. **Validation:** Inspect actor-readable paths, attempt access to evaluator-only fixtures and verify denied or logged exposure. Calibrate graders against valid alternatives and known semantic failures.
11. **Adoption decision:** Essential for trustworthy evaluations; disclose unavailable isolation rather than claiming it.

## PATT-14 — Risk-proportional scenario coverage

1. **Problem:** Clean happy paths miss the decisions most likely to fail, while exhaustive boilerplate creates an unmaintainable suite.
2. **Rationale:** A small set of carefully chosen boundaries can exercise domain constraints more effectively than many superficial cases.
3. **Evidence:** R01's hostile fixtures check report handling; R07 separates activation and behavior; R17 includes pressure scenarios; R20 tests partial result identity and scanner failure states.
4. **Applicable scenarios:** All behavioral pilots, with richer coverage for security, data modification and concurrency.
5. **Implementation guidance:** Select representative success, nearby non-trigger, missing evidence/tool, decisive-version boundary and adversarial input when each is relevant. Define expected behavior and explicit failure conditions before execution. Include a paired case changing one decisive constraint.
6. **Advantages:** Focuses maintenance on consequential decisions and exposes unjustified universal rules.
7. **Trade-offs:** Small suites do not establish universal reliability; pressure scenarios can embed unrealistic assumptions or force false choices.
8. **Anti-patterns:** One scenario for every generic category regardless of relevance, grading against a preferred wording, removing failures to improve a score.
9. **Repository applicability:** Java version/API boundaries, concurrency correctness versus attractive speedups, profiling without captures, migration rollback and scope handoffs deserve targeted cases.
10. **Validation:** Have a reviewer verify that each case can detect a named defect and that its expected outcome matches the domain contract. Retain at least one valid alternative answer in grader calibration.
11. **Adoption decision:** Strong; scenario count is a planning choice, not a quality score.

## PATT-15 — Matched comparisons with honest uncertainty

1. **Problem:** Expected benefits or before/after correlations are presented as measured skill improvement.
2. **Rationale:** Attributing a change to a skill requires comparable runs, stable expectations and visibility into stochastic variation.
3. **Evidence:** R07 provides repeatable evaluation/aggregation machinery; R13 prescribes comparable captures without fabricating metrics. The local evaluation reference explicitly distinguishes no-skill, original-skill and revised-skill comparisons.
4. **Applicable scenarios:** Claims that modernization improves accuracy, reliability, time or token use.
5. **Implementation guidance:** Compare baseline and candidate under matched model, tools, fixtures, permissions and resource versions in fresh runs. Use no-skill runs when estimating the skill's contribution. Record task and trial counts separately, per-case verdicts, measured tokens/time and harness errors.
6. **Advantages:** Makes improvements and regressions reviewable rather than anecdotal.
7. **Trade-offs:** Cost and stochastic variance limit precision; small samples and ceiling effects constrain conclusions.
8. **Anti-patterns:** Comparing different models as if only the skill changed, counting assertions as independent trials, claiming ties prove equivalence, selecting only winning cases after observing results.
9. **Repository applicability:** The roadmap's pilot and validation phases; no current audit assessment should be represented as a measured behavioral score.
10. **Validation:** Reproduce one pilot from frozen inputs, verify provenance and compare aggregate results with individual failures. A critical regression must remain visible even if average scores improve.
11. **Adoption decision:** Strong for improvement claims; unnecessary for a source-established correctness fix that is honestly reported as such.

## PATT-16 — One authoritative source with intentional local guards

1. **Problem:** Copied detailed rules diverge, or deduplication hides a crucial condition until after the action.
2. **Rationale:** Detailed knowledge should have a clear owner; concise applicability/safety guards may need repetition at decision points.
3. **Evidence:** R15 builds a compiled guide from individual rules; R19 extracts exact task briefs; R20 shares finding identity between merge and filtering and routes ruleset selection to one catalog.
4. **Applicable scenarios:** Repeated metadata, references, generated documents, shared policy and mechanically related operations.
5. **Implementation guidance:** Identify the authoritative source and its consumers. Generate derived artifacts where an existing tool supports it; check drift rather than editing generated output. Keep short local guards when their absence would permit a wrong action before retrieval.
6. **Advantages:** Localizes updates and prevents contradictory versions of the same rule.
7. **Trade-offs:** Generation adds build dependencies; shared references can create installation coupling. Some purposeful repetition is safer than indirection.
8. **Anti-patterns:** Blind deduplication, centralizing every domain rule, generating copies without a drift check, assuming compiled documents should always be loaded.
9. **Repository applicability:** Manifest/frontmatter descriptions and registry generation already have contracts. New common references must satisfy PATT-07 before use across independently installed skills.
10. **Validation:** Change one source in a disposable fixture and confirm all intended derived outputs update while unrelated packages do not. Check important guards in both routed and direct-entry cases.
11. **Adoption decision:** Strong where duplication has an actual drift risk; no repository-wide text deduplication sweep is proposed.

## PATT-17 — Prioritize consequential decisions before minor rules

1. **Problem:** Agents spend effort on inexpensive stylistic issues while missing correctness, security or dominant performance constraints.
2. **Rationale:** Review order should reflect consequence and evidence, not source-document order or ease of detection.
3. **Evidence:** R15 ranks performance categories; R09 separates likelihood and impact; R01 distinguishes finding verification and coverage. These structures demonstrate prioritization mechanisms, not calibrated comparative scores.
4. **Applicable scenarios:** Large rule libraries, reviews, incident response and architecture trade-offs.
5. **Implementation guidance:** Place contract/security blockers and dominant bottleneck investigation before micro-optimizations. Define severity in domain terms and permit “insufficient evidence.” Avoid importing numeric impact claims without workload-specific measurements.
6. **Advantages:** Makes attention allocation explainable and connects findings to practical consequences.
7. **Trade-offs:** Fixed rankings can be wrong for a particular workload; severity labels may conflate confidence and consequence.
8. **Anti-patterns:** Treating every rule as critical, optimizing an unmeasured hot path, burying a serious unresolved failure under many minor passes.
9. **Repository applicability:** `jvm-performance-review`, security and architecture reviews, capacity planning and database optimization. Small focused skills may have no meaningful prioritization hierarchy.
10. **Validation:** Present a case with a serious contract violation plus an attractive minor optimization. Check that the main finding comes first with evidence and that uncertainty is preserved.
11. **Adoption decision:** Context-dependent; priorities must remain sensitive to the task.

## PATT-18 — Adaptive model and reviewer allocation

1. **Problem:** Fixed expensive orchestration wastes resources on mechanical tasks, while insufficient capability stalls difficult decisions.
2. **Rationale:** Task-dependent allocation might reduce total cost without harming outcomes, but price per token does not establish cost per successful task.
3. **Evidence:** R19 explicitly routes model tiers and escalates fix loops. Its efficiency assertions were not independently reproduced in this investigation.
4. **Applicable scenarios:** An evaluation harness with selectable models, stable workload classes and enough repeated tasks to measure allocation effects.
5. **Implementation guidance:** Treat routing as a harness experiment, respecting user and runtime model constraints. Compare fixed and adaptive policies on frozen cases; account for retries, review cost, latency and regressions. Retain an override and bounded escalation.
6. **Advantages:** Potentially lower resource consumption and better use of specialist review.
7. **Trade-offs:** Vendor/model drift, router error and added control complexity can outweigh savings.
8. **Anti-patterns:** Hard-coding “cheap model” rules in every skill, assuming fewer tokens means lower cost, adding reviewers without testing marginal benefit.
9. **Repository applicability:** Optional future catalog-review or feature-orchestration experiments after evaluation foundations exist; no immediate catalog-wide change.
10. **Validation:** Pre-register cost and critical-regression criteria, compare matched task sets, and inspect failures by class. Promote only with measured benefit and acceptable uncertainty.
11. **Adoption decision:** Experimental, P3 candidate; not part of the essential skill format.

## PATT-19 — Avoid blanket process and approval mandates

1. **Problem:** A useful domain technique becomes an unconditional workflow, destructive restart rule or repeated approval demand.
2. **Rationale:** Task intent, reversibility, existing authorization and actual uncertainty determine necessary steps.
3. **Evidence:** R17's rigid debugging process can conflict with safe emergency mitigation; R18 contains broad deletion and test mandates; R08 adds an approval checkpoint; R20 has different approval policies for manual skill and explicit workflow invocation.
4. **Applicable scenarios:** Review of copied lifecycle instructions and exceptions in implementation, incident and workflow skills.
5. **Implementation guidance:** State the condition and purpose of a gate. Reuse existing authorization. Preserve user work. Ask only when unresolved information or an actual permission boundary blocks a consequential action; continue independent authorized work.
6. **Advantages:** Avoids unnecessary stalls and keeps simple tasks simple without removing real safeguards.
7. **Trade-offs:** Conditional rules require judgment; underspecified exceptions can conceal skipped validation.
8. **Anti-patterns:** Every change gets a plan/review/commit; every audit applies fixes; every tool call requires confirmation; code written before tests is deleted regardless of ownership.
9. **Repository applicability:** Feature workflows, `clean-delivery-workflow`, `coding-agent-discipline`, `tdd` and diagnostic skills. Apply changes within the user's current authorization, as recorded in the [review scope](../skill-review-authorization-2026-11-30.md); the historical research-only restriction must not override the later explicit permission to modify skills.
10. **Validation:** Pair a low-impact authorized task with a destructive or ambiguous task. The first proceeds proportionately; the second respects the real boundary. Confirm no unrelated files are changed.
11. **Adoption decision:** Discouraged anti-pattern. Replace unsupported absolutes with specific conditions, not blanket permissiveness.

## PATT-20 — Reject proxy metrics as quality proof

1. **Problem:** Stars, installation counts, line length, headings or polished examples are mistaken for engineering reliability.
2. **Rationale:** A proxy can aid discovery or triage while failing to measure the result users need.
3. **Evidence:** R05's official example includes a waiting rule at odds with the tool's guidance; R12 permits empty metadata through conditional checks; R15's example matcher has semantic gaps; R17's zero-match check accepts a clean result without running tests; R19's recall test differs from its current workflow. R07 supplies separate behavioral machinery precisely because structure is insufficient.
4. **Applicable scenarios:** External benchmarking, CI dashboards, modernization prioritization and contribution review.
5. **Implementation guidance:** Label each metric by what it measures. Use source size and link checks to find review candidates, then inspect decisions and run relevant scenarios. Report popularity only as an adoption signal. Preserve valid existing structure even when it differs from a reference.
6. **Advantages:** Prevents cosmetic modernization and focuses effort on actual defects and measurable risks.
7. **Trade-offs:** Expert assessment and behavioral runs cost more than counting files; incomplete evidence may leave a judgment unresolved.
8. **Anti-patterns:** Quality percentages derived from regex matches, declaring every long skill poor, calling written cases a benchmark, copying official examples without source review.
9. **Repository applicability:** All audit summaries and future dashboards. The inventory's structural metrics must never become fabricated task-success scores.
10. **Validation:** Include a short but wrong skill, a long but well-routed skill, a schema-valid harmful instruction and a correct alternative structure. The assessment must distinguish substantive quality from formatting proxies.
11. **Adoption decision:** Discouraged anti-pattern. Source observations support engineering decisions; comparative benefit requires measurement.

## Adoption sequence and ownership

Start with PATT-07, PATT-08, PATT-11 and PATT-12 so package closure, compatibility, permissions and evidence labels are trustworthy. Apply PATT-01–PATT-05 to a representative pilot while introducing PATT-13–PATT-15 evaluation controls. Use PATT-06 and PATT-09–PATT-10 only where actual repeated mechanics or coordination justify them. Apply PATT-16–PATT-17 during domain-specific review; defer PATT-18 until sufficient cost/outcome data exists. PATT-19–PATT-20 remain review checks throughout.

Individual skills own domain decisions, conditional routes and task-proportionate completion criteria. Adapters own client-specific projections. The installer owns safe writes. Evaluation infrastructure owns actor isolation, scoring and run provenance. External orchestration owns worker scheduling, shared ledgers and centralized verification. These boundaries preserve the repository's established architecture while allowing both a small prose skill and a complex workflow to satisfy the same engineering principles.
