# Decisions

## Compare solutions

List the binding constraints and their sources. Separate user mandates, repository rules,
observed practice and proposals. A dependency already in the tree proves availability only.
Challenge a proposed solution if it cannot satisfy an acceptance condition.

For a consequential choice compare the smallest viable option, including leaving behavior
unchanged where viable, against a credible alternative on the same criteria. Eliminate
violations first. Explain the deciding evidence, operational cost and what would reverse the
choice. NEVER manufacture options for a settled local change.

## Test feasibility

Before a probe, specify the uncertain claim, discriminating input, expected observation,
failure threshold, time or resource limit and cleanup. Use an authorized isolated fixture.
Hold external writes, cost or sensitive access outside the probe unless explicitly allowed.
Change one variable and compare with a control. Stop at the limit. Remove only probe artifacts
you own. Record the environment and observation.

- **Supported** permits only the exercised conditions. Verify integration separately.
- **Refuted** eliminates that option under those conditions.
- **Inconclusive** leaves the decision open. Name the missing observation and the next
  bounded probe. NEVER promote a prototype to production by default.

## Record the decision

State whether the choice is proposed, accepted or superseded and cite the deciding authority.
If feasibility, compatibility or authorization is unresolved, hold dependent work. A request
to document a proposal grants no authority to implement it.

Use this ADR ONLY IF a durable record is requested or required. Follow project conventions
and defer governance policy to `architecture-governance`.

```text
Decision and status — choice, date, authority or pending decision
Context — constraint, evidence, scope
Options — rejected alternative and decisive trade-off
Consequences — affected contracts, failure signal, recovery and revisit condition
```
