# Write or review an ADR

Inspect adjacent records, the index, local template, approval rules and relevant code first.
Reuse the project's IDs, location and vocabulary. A private rename needs only its existing
rationale unless policy requires a record. Repairing a link never reopens a decision by itself.

## Minimum record

Map these fields into the local format. One sentence per field is enough when testable.

```markdown
# ADR-<stable ID> — <choice>

Status, authority, dated evidence and effective scope:
Constraint and source:
Decision:
Rejected alternatives and decisive reason for each:
Observable benefit, accepted cost and affected consumers:
Adherence check and expected result:
Outcome measure, operating conditions and evidence source:
Revisit signal, observer and action:
Reversal path, last safe point and irreversible effects:
Supersedes, depends on and related records:
```

- Name the actual rejected options, including retention when credible. For a forced
  choice cite the binding constraint and explain why no alternative qualified.
  For historical gaps say “unrecorded” and identify the evidence sought. NEVER invent
  alternatives, consensus, dates or a benchmark to complete the form.
- Replace “simpler”, “scalable” or “safer” with a checkable consequence. Example goal:
  under the agreed checkout load, p99 completion stays within the agreed budget.
  Cite the value and units from the requirement or leave the target unresolved.
  Pair a structural check with a separate outcome check when they measure different things.
- Name what would reopen the choice and what would justify reversal. Specify the owner,
  evidence source, action and recovery constraints after adoption. A trigger opens review.
  It does not authorize a rollback.
- If any required basis is missing, return **INCOMPLETE** with the missing evidence and
  concrete correction. A reconstructed record may faithfully report historical uncertainty.
  Keep its provenance and verified decision status separate from completeness.

## Lifecycle checks

1. Default new choices to proposed. Record acceptance or rejection only from the authorized
   outcome. PR authorship, implementation and approval of a different scope are insufficient.
   Keep the documentation date separate from an unknown historical decision date.
2. Preserve prior rationale. For a material change link the proposed successor back to
   the predecessor. After authorization update reciprocal links and the index under local
   policy. Keep original IDs. Preserve unaffected scopes and any cohort awaiting activation.
3. Reject duplicate IDs, dangling links, self-replacement and replacement cycles. Scan
   incoming links from unchanged files. A reciprocal context link is legal. Check that
   overlapping accepted successors have compatible scope or explicit precedence.
4. When a relied-on premise changes, recheck affected dependent decisions. A later number
   cannot settle conflicting guidance. Keep the old status unless a transition is supported.
5. Report record integrity, implementation adherence and measured outcome separately.
   For a checker, prove discovery on an allowed record, then delete a referenced target
   in an isolated fixture and require the incoming link to fail. A clean linter alone
   cannot prove that the implementation conforms.
