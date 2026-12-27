# Design a decision protocol

## Decide ownership before drafting

1. Write the closest activating and bypass requests. For each, name the deciding fact,
   expected action, forbidden action and output. If only the tone changes, reject the design.
2. Scan names, descriptions and keywords across the available catalog. Inspect both sides
   of any match on task, decision or output, including exclusions and handoffs. Record
   overlapping owners. If the catalog is unavailable, mark uniqueness unverified.
3. Apply the first matching rule. After splitting independent tasks, repeat for each.

| Evidence                                                             | Decision                                                     |
| -------------------------------------------------------------------- | ------------------------------------------------------------ |
| Two owners prescribe incompatible actions under identical conditions | Block that branch until precedence or ownership is resolved. |
| Requests select independent tasks with separate useful outputs       | Split ownership. Route each request to one owner.            |
| Another skill owns the same decision and output                      | Reuse it. Propose an extension for the uncovered condition.  |
| A variant changes only part of the same decision                     | Keep one skill. Route the variant before that choice.        |
| Only a project-local fact or a lookup remains                        | Use the local rule or reference. Do not create a skill.      |
| A distinct, repeatable decision remains                              | Define one skill with explicit entry and exit conditions.    |

Put **When to use** and **When NOT to use** in the entrypoint. Encode the task and nearest
exclusion in discovery metadata. Test the pair against neighboring descriptions. A catalog
search tie calls for inspecting ranking and wording. It cannot prove false activation.

## Build the smallest enforceable rule

For each consequential choice, record the observable condition → required action → evidence
of success → stop or recovery on failure. Put prerequisites and prohibitions before the
action. Resolve conflicts by explicit precedence. Leave equivalent methods open.

NEVER turn a necessary condition into permission. If the source only specifies when
to block an action, leave the successful branch pending until a rule authorizes it.
Name the missing decision and continue branches with explicit outcomes.

| BAN                                               | Require instead                                             |
| ------------------------------------------------- | ----------------------------------------------------------- |
| Persona or credential claims                      | A domain decision the agent must make differently           |
| Blanket agreement with a supplied conclusion      | Inspect the decisive evidence and challenge a contradiction |
| “Be thorough” or “follow best practices”          | A specific invariant and a check that can fail              |
| “Consult as needed”                               | A visible trigger, direct path and last safe read point     |
| A universal prohibition inferred from one failure | The narrow failing condition and a valid exception          |

Delete definitions, tutorials, reassurance and repeated advice unless removal loses a
specific decision, safeguard or recovery step. Preserve specialist exceptions that change
the outcome. Reject examples that only demonstrate style.

## Resource choices

- Keep shared guards, ordered transitions, routing and output in the root. A single-file
  skill needs no routing table.
- For every conditional reference, add one root row with trigger → linked path → deadline.
  Reject triggers that require opening the destination to recognize them. Check one
  matching and one bypass request per row. Keep each rule in one place.
- Add a script ONLY IF a repeated transformation needs deterministic execution. Specify
  trusted inputs, dependencies, invocation, effects, failure signal and recovery. Inspect
  before running. Exercise success and failure on disposable inputs.
- Give each asset a trigger, consumer and destination. Keep private fixtures and grading outside
  the distributed package.

## Evidence and self-review

Compare source, manifest, packaged files and client projections. Verify names, descriptions,
relative paths, anchors, permissions, required dependencies and missing optional companions.
List the files each operation loads. Remove any mandatory read that cannot affect it.
For existing packages, `references/review-and-modernization.md` owns the finding format.
