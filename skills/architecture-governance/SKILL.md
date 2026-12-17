---
name: architecture-governance
description: Decide, record, test or evolve software architecture. Use for architecture governance,
  quality attributes, trade-offs, ADRs, technical debt, fitness functions, coupling and quanta,
  component and release boundaries, framework dependence, architectural refactoring and legacy
  modernization. For application patterns use enterprise-application-architecture.
---

# Architecture governance and evolution

## Start with the decision

Identify the behavior or constraint at stake, who can make the decision and
what evidence could change it. Trace one representative change through the
code, deployment and operating model. Distinguish a documented intention from
a constraint that a build, test or operator actually enforces.

Choose the guide that answers the open question. For example, if a team wants
independent releases but every upgrade requires a coordinated deployment,
inspect the shared runtime and release contracts before prescribing a new
module or service. For a review of an existing ADR, start with the decision
record and check its assumptions against the current system.

## Decide and record

| Decision                                                               | Guide                                                               |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Translate a quality goal into a measurable scenario with a clear owner | [Architecture characteristics](references/characteristics/guide.md) |
| Compare feasible options against the same forces and constraints       | [Trade-off analysis](references/trade-off-analysis/guide.md)        |
| Record, review or supersede a decision and its consequences            | [Decision records](references/decision-making/guide.md)             |
| Price a shortcut and define a trigger to revisit it                    | [Technical debt](references/technical-debt-decisions/guide.md)      |

## Examine boundaries

| Decision                                                                  | Guide                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Identify what must change, run or deploy together                         | [Coupling and quanta](references/coupling-and-quanta/guide.md)                  |
| Check package dependencies, release units and compatibility for consumers | [Components and releases](references/component-and-release-boundaries/guide.md) |
| Decide how far a framework should reach and what isolation costs          | [Framework coupling](references/framework-coupling-and-independence/guide.md)   |

## Verify and evolve

| Decision                                                                  | Guide                                                                       |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Choose what to measure, how often and who responds to a violation         | [Fitness functions](references/fitness-functions/guide.md)                  |
| Exercise dependency, integration and runtime boundaries                   | [Architecture tests](references/testing/guide.md)                           |
| Sequence a structural change with checks and rollback points              | [Refactoring paths](references/refactoring-paths/guide.md)                  |
| Plan coexistence, transfer of authority and retirement of a legacy system | [Legacy modernization](references/legacy-enterprise-modernization/guide.md) |

## Verify the outcome

For a decision, compare feasible alternatives against the same quality scenario,
including the consequences of retaining the current design. State who accepted
the outcome or mark it as proposed. Record the condition that would justify
reopening it. Match the amount of documentation to the consequence.

For a governance check, exercise a compliant case and a known violation.
Explain how missing evidence is reported, who responds and what an exception
allows. For a JSON register, the optional [register checker](scripts/check-governance-register.mjs)
and its [tests](scripts/check-governance-register.test.mjs) check metadata. Follow
the [register instructions](references/fitness-functions/ungoverned.md) and verify
the underlying control separately.

For a migration, name the authority at each step, the observable acceptance
condition and the rollback or recovery path. Distinguish planned work from
executed evidence. Use `enterprise-application-architecture` for application
patterns and `distributed-systems` for behavior across processes when needed.
