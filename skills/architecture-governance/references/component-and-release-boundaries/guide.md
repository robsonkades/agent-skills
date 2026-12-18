# Component and Release Boundaries

## Purpose

This guide uses **release component** for a unit published or deployed on its own schedule and
consumed through a versioned contract. Internal Maven or JPMS modules can still be meaningful
encapsulation/build components; they simply do not acquire the same external compatibility and
release obligations. State which meaning applies before using component metrics.

Prevent shared-library changes from unnecessarily forcing fleet-wide upgrades, and avoid
publication boundaries whose compatibility and release costs exceed their value. A shared
jar or shared version number alone does not establish either failure.

Inspect the project's JDK/compiler release, Maven/Gradle configuration, resolved dependency
graph, module path versus classpath, publication policy and deployed consumer versions.
This guide does not mandate a Java baseline: JPMS requires Java 9+, records Java 16+ and
sealed types Java 17+ without preview. Examples are partial illustrations; do not upgrade
the project or add modules/dependencies just to reproduce their syntax.

## Workflow

Start from the outcome at risk: consumer upgrade burden, delivery delay, compatibility or
ownership. Reuse supplied release histories, consumer inventories and accepted decisions.
Distinguish binding release/approval policy and its owner from habitual batching; technical
compatibility does not authorize bypassing that policy. Ask only for missing constraints
that could change the recommendation, and continue independent graph or contract checks.

1. **Identify what is released, not what is grouped.** If two candidate components have never been
   released on different schedules, investigate why. A release train or shared parent version
   can coordinate independently buildable components without requiring that coordination.
   Preserve justified encapsulation/build boundaries even when publication stays combined.
2. **Name the consumers and ownership boundary.** One consumer does not make a module pointless:
   plugin isolation, optional deployment, security boundaries and build ownership can justify it.
   Independent consumers upgrading at different times create the strongest compatibility duty
   (`java-language`, API design).
3. **Assess the cohesion tension deliberately** — reuse, common closure and common reuse
   can pull in different directions. Identify the actual consumer/change conflict before
   choosing which cost to accept; aligned needs can justify keeping the component.
4. **Prevent source/build cycles and investigate release cycles.** Identify concrete artifact
   versions and edge kinds first. Maven reactor ordering can treat build plugin or extension
   edges differently from direct project dependencies. Inspect the effective build, including
   test dependencies and parent POMs. Distinguish this from JPMS `requires` cycles.
   A managed version alone creates no reactor edge. Runtime calls can cycle independently. Use the
   [graph checks](component-principles.md#acyclic-dependencies) before applying source-level remedies.
   Published artifacts can sometimes evolve against previous versions, but a mutually breaking
   change then requires coordination and exposes that independent evolution is weak.
5. **Point dependencies toward stability.** A component many things depend on must be hard to
   change; if it is also volatile, its churn reaches everything.
6. **Recheck against release history and compatibility tests.** Distinguish required lockstep
   from habitual batching; with missing history or consumer evidence, report a hypothesis
   and the compatibility experiment needed rather than a proven boundary failure.

## Assessing the cohesion tension

Three cohesion principles can pull in different directions: **reuse /
release** pulls components larger, **common closure** groups by reason to change, and **common
reuse** pulls them smaller because depending on a component means depending on all of it. The
derivation and the trade-off diagram are in `references/component-and-release-boundaries/component-principles.md`.

When there are no independent reusers, **favour common closure** to keep changes local.
As reusers appear, assess their cost from unrelated changes and dependencies against the
support cost of another release unit. Split when that evidence justifies it; a new consumer
alone does not make the existing boundary wrong.

A catch-all `commons` jar can violate common reuse: one helper may pull in unrelated
libraries and release obligations. Inspect actual resolved dependencies, scopes, exclusions
and optionality; neither the name nor the presence of unrelated classes proves that every
dependency or defect affects every consumer.

## Decision rules

```text
Two candidate components have always been released at the same version
        → evidence, not proof, that they form one release unit. Check whether
          separate ownership, optionality, startup isolation or future compatibility
          justifies keeping the boundary before merging artefacts.

Code is duplicated in two services and a shared library is proposed
        → first ask whether the duplication is coincidental. Two services
          computing tax the same way today, for different reasons, can
          diverge; compare change ownership before coupling them into agreeing.
          Keep independent rules local; price maintenance and support costs
          before extracting a stable technical or platform abstraction.

The shared thing is a domain invariant both sides must agree on
        → compare a versioned library with a single authoritative service or
          versioned rule/data contract. A library alone does not ensure deployed
          consumers run the same rule; identify effective-version policy.

The shared thing is a wire contract between two services
        → define the wire contract independently of implementation. Schema/code
          generation is one option, not a compatibility guarantee. Version DTOs
          independently and test old/new peers (RPC and API contracts).

A source/build dependency cycle exists between two components
        → identify the edge closing it. For source-level edges, move misplaced
          classes or invert the edge with a policy-owned interface
          (`java-language`, dependency inversion). For parent/plugin/extension edges,
          inspect the effective build and bootstrap relationship; an application
          interface cannot remove them. Merge only when one release unit is justified.

A component is depended on by many AND changes often
        → the highest-risk position in the graph. Either stabilise it
          (reduce incompatible surface changes) or shrink it until only
          the stable part is shared.

A component is depended on by many and is hard to change on purpose
        → potentially appropriate. Stable concrete values can be sound; add
          extension points only for an actual variation boundary.

Nothing outside this repository consumes it
        → default to keeping it internal. Publish only for a concrete independent
          consumer or delivery constraint. An internal module is cheap; a published
          artefact carrying a semver promise is not.
```

## Rules

- **The unit of release is the unit of the decision.** Folders, packages, and JPMS modules
  used only for encapsulation are a different boundary, with their own tooling, reflection
  and access costs; they need not be independently published.
  Publication adds obligations to consumers that pin released artifacts.
- A dependency creates compatibility and upgrade obligations. It becomes coupling to a
  release schedule when support, security deadlines or incompatible changes require it.
- Validate a published library in a separate consumer, using its published metadata and
  effective compile/runtime dependencies on supported consumer JDKs, including the oldest.
  A library's own successful build does not prove that consumer resolution or runtime
  requirements remain compatible. Read the
  [consumer dependency checks](component-principles.md#check-the-published-consumer-boundary)
  when extracting or changing a library's dependencies.
- **Version numbers must mean something or they mean nothing.** A consumer should read the
  bump under the declared policy. For SemVer after 1.0: patch is a compatible fix, minor a
  compatible addition, major an incompatible public-contract change. Not every behavior
  change is breaking, and adding surface can break consumers. Verify compatibility rather
  than treating the number as evidence; inspect the policy for pre-1.0 versions.
- Mutable snapshots, floating ranges and tracking main weaken reproducibility and upgrade
  control. Inspect resolved versions and the support window; they are risks, not proof that
  all consumers must deploy simultaneously. Prefer immutable versions for released consumers.
- Prefer dependencies on contracts whose rate of incompatible change is lower than their consumers
  can tolerate. Instability/abstractness metrics are diagnostic prompts, not laws: generated models,
  stable concrete value types and internal modules routinely sit away from the proposed diagonal.
- A `common`/`util`/`shared` name is a prompt to inspect cohesion, consumers and ownership.
  Split only when measured change reasons and usage justify the new release obligations;
  a narrowly governed shared component may already be coherent.
- Prefer discovering component boundaries from change history over designing them up front.
  Files that change together are evidence; a diagram is a hypothesis.

## Minimum result

State the retained or proposed release unit, protected outcome, consumers/owners, relevant
dependency edges, compatibility/support policy and evidence for keeping, merging or splitting it.
For a change, include migration order, old-consumer retention, recovery and a focused old/new
compatibility check. Mark assumptions and checks not exercised; a clean build alone does not
prove independently deployable services. Stop when the scoped decision is supported or its
material unknown and resolving check are explicit; state what would warrant reconsideration.
Use the repository's ADR convention for consequential choices ([Decision records](../decision-making/guide.md));
routine boundary reviews need only a concise rationale.

## References

- [The component principles applied](component-principles.md) — reuse/release
  equivalence, common closure and common reuse worked through with concrete Maven and JPMS
  examples; the acyclic dependencies rule and the three mechanical ways to break a cycle;
  stability and abstractness as a pair, the zones of pain and uselessness, how each is
  measured and how the measurement misleads. Read when designing a module structure or arguing
  about a specific split.
- [Shared code across a service fleet](shared-code-in-a-fleet.md) — why a shared
  library creates compatibility and release obligations, the four kinds of shared code and
  their conditions, the shared-DTO and shared-entity traps, choosing between duplication and
  a library, and staging a `commons` migration. Read when extracting or
  untangling code shared between services.
