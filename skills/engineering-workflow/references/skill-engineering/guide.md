# Skill Engineering

## Purpose

Turn expertise into a skill an agent actually selects and follows. The two failure modes
this exists to prevent are the skill that is never selected because its description is
vague, and the skill that is selected but degrades the work because it is a wall of
generic advice.

A skill earns its place by improving decisions or reliability. Remove generic reminders
that add no useful constraint, but retain critical prerequisites and boundaries even when
they seem familiar; familiarity is not evidence that agents consistently follow them.

## Scope

**Covers:** deciding a skill's boundary, writing the frontmatter, structuring the body,
choosing which supporting resources are justified, converting expert judgement into
decision rules, and conducting evidence-based reviews and modernization of skills.

**Does not cover:** supplying domain expertise without verification or implementing
packaging and distribution infrastructure. Review consequential domain claims using
appropriate primary sources; follow the repository's versioning and integration rules.

## Workflow

Apply the steps relevant to the request. Preserve an adequate existing design and evidence;
a narrow review can conclude that no change is needed, with its scope and limits stated.

1. **Establish scope from the request and repository.** Use existing authorization and
   inspect the current skill before asking. Distinguish research/planning from authorized
   implementation using the latest user instruction. A historical plan-only restriction
   does not cancel later authorization. Clarify only unresolved information that materially
   changes the work; continue independent authorized work in the meantime.
2. **Fix the boundary.** Identify what it does, excludes, activates for and hands off.
   Establish its domain, intended users and responsibility before changing the workflow.
   Preserve the appropriate outcome: diagnosis may end with findings, and a review must
   distinguish requested findings from requested fixes. The authoring/review procedure
   should not automatically become the skill's ordinary workflow.
   Four explicit lists can help a new design; a small review need not produce them.
   Change only the assigned scope and report neighboring issues without editing them.
3. **Investigate before recommending.** For a package review or modernization plan,
   read `references/skill-engineering/review-and-modernization.md`: inventory the requested scope, inspect
   the implementation, and connect findings to evidence and acceptance criteria. Cover all
   ten dimensions in a full review. Declare narrower coverage for targeted reviews.
   For a catalog review, reuse a coordinator's source-verified
   benchmark where applicable; inspect each assigned skill rather than inheriting a verdict.
4. **Review the frontmatter early.** It is the discovery summary, though explicit user
   selection and client behavior also affect activation. See the contract below.
5. **Draft the body at minimum viable size.** Purpose, workflow, decision rules,
   constraints. Keep short conditional guards near the decisions they protect; route
   substantial conditional detail to references.
6. **Decide resources by purpose.** Each supporting file should justify its contribution,
   including conditional detail that keeps the common path focused. Read `references/skill-engineering/resource-design.md` when
   choosing between a reference, a script and an asset.
7. **Review against the gates below**, then against `references/skill-engineering/anti-patterns.md`.
8. **Validate the actual change.** Check links and metadata. For packaged skills, verify
   [resource routing](resource-design.md#routing) against the distributed layout. Run relevant
   example/script checks when applicable and follow repository integration rules. Report checks that
   ran separately from written cases or unexecuted plans; implement justified in-scope
   corrections when the task requests improvement, rather than stopping at suggestions.

When work is shared, file ownership is a coordination rule, not filesystem isolation.
Check actual tool access and side effects; coordinate shared writes according to the
repository workflow. A skill's reusable procedure does not change runtime permissions.

## The frontmatter contract

The Agent Skills format requires a directory with `SKILL.md` and YAML frontmatter containing
`name` and `description`. Check the target client's supported format and repository validator;
do not infer a universal rejection/loading behavior across implementations.

```yaml
---
name: skill-name # lowercase, hyphen-separated; must equal the directory name
description: >
  What it covers, when to use it, and — when it is easily confused with a
  neighbouring skill — what it does not cover.
---
```

Progressive disclosure is the intended model; actual loading depends on the client:

| Stage      | What is loaded                   | Consequence                             |
| ---------- | -------------------------------- | --------------------------------------- |
| Selection  | **name + description**           | Describes when selection is appropriate |
| Activation | The whole Markdown body          | Every line costs context on every use   |
| Execution  | A reference or script, on demand | Detail can be deferred until needed     |

Deferred reading reduces initial instruction context; it does not promise zero discovery,
I/O, execution or tool-output cost. Verify the actual client and harness behavior.

A description that lists capabilities (`"expert in performance"`) does not discriminate. A
description that names situations (`"use when p99 regressed after a deploy, or CPU is high
with normal GC"`) does. Write the situations.

## Decision rules

```text
IF guidance adds no decision rule, prerequisite or useful reliability constraint
THEN remove it; do not remove a critical guard based only on assumed model competence.

IF a section is relevant only to some tasks the skill covers
THEN consider a routed reference; keep short critical conditions at the decision point.

IF a persona ("you are an expert…") substitutes for substantive guidance
THEN add the decision rules; retain role or audience context when it serves the task.

IF the same mechanical operation would be re-derived on every run
THEN reuse an existing reliable tool or add a script if its maintenance cost is justified.

IF the skill's boundary overlaps another skill's
THEN clarify this skill's boundary or intentional composition; report changes needed
outside the authorized scope rather than editing both automatically.

IF a rule has no observable criterion in relevant outputs, artifacts or execution evidence
THEN clarify how to check it; remove it only if it adds no useful constraint.

IF recommendations depend on evidence, including a generative task with risky assumptions
THEN read references/skill-engineering/evidence-and-confidence.md and add that discipline.

IF acting on the skill's output is expensive or hard to reverse
THEN read references/skill-engineering/evaluation.md and add proportionate evaluation cases.
```

## Quality gates

- [ ] The description names triggering situations, not capabilities
- [ ] Name matches the directory; the boundary states relevant exclusions and names an
      actual neighbouring owner where that avoids confusion
- [ ] Substantial conditional detail is routed; critical guards remain visible
- [ ] Consequential rules have checkable criteria in appropriate outputs, artifacts or traces
- [ ] Each supporting resource has a checkable route from its entry point and an explicit use condition
- [ ] Repetition has a safety or routing purpose; detailed rules have one authoritative home
- [ ] Each file has a useful purpose that justifies its context and maintenance cost
- [ ] Material changes trace to a supported finding and an observable acceptance criterion;
      domain expertise, compatibility and failure handling have not been lost

## Output

When creating a skill, produce the directory, then a short report: the boundary (does /
does not / activates / does not activate), each file created with the one capability it
provides, validation results and unresolved decisions that actually need user input.

When reviewing a skill, report coverage, findings ordered by impact, evidence, the concrete
change needed and its acceptance criterion. In planning mode, deliver an actionable plan;
when implementation is authorized, make the justified changes and report validation.
Distinguish implemented fixes from recommendations and measured outcomes from expected
benefits. If no supported defect is found, report that result and its limits. Do not rewrite
a skill wholesale when a few edits would do. A catalog report must account for every
discovered skill, including unchanged, incomplete, experimental and blocked packages.

## References

- **Review and modernization method** — `references/skill-engineering/review-and-modernization.md`. Read
  when auditing a package or catalog, benchmarking reference skills, or planning and
  implementing improvements. Includes the ten review dimensions and finding-to-validation
  contract; catalog coordination remains outside individual domain skills.
- **Choosing and structuring supporting files** — `references/skill-engineering/resource-design.md`. Read
  when deciding whether something belongs in the body, a reference, a script or an asset,
  and for directory conventions versus client-specific loading behavior.
- **Evidence and confidence discipline** — `references/skill-engineering/evidence-and-confidence.md`. Read
  when diagnosis, review, analysis or implementation depends on uncertain evidence.
  Use the reasoning discipline without imposing labels on trivial work.
- **Evaluating a skill** — `references/skill-engineering/evaluation.md`. Read when the skill's output is
  costly to act on, or when you need to show that a revision improved it.
- **Anti-patterns and self-review** — `references/skill-engineering/anti-patterns.md`. Read before
  finalising any skill.
