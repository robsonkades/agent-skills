# Layering Styles Compared

All of these are answers to one question: which dependencies are allowed. They differ in
where they draw the line and how much ceremony they demand.

## Classical three-layer

```text
presentation → domain → data source
```

**Constrains:** downward dependency only. The domain does not import the web layer.

**Does not constrain:** the domain's dependency on the persistence mechanism. In practice
the domain imports the ORM's annotations, and the data-source layer is a set of
repositories the domain calls directly.

**Costs:** dependency discipline and any mapping required by the actual representation
contracts; accepting persistence coupling can reduce adapters but makes later separation harder.

**Right answer when:** the persistence technology is settled, the domain is not expected to
outlive it, and the team is small enough that the direction rule is actually followed. This
covers a large fraction of real enterprise applications, and saying so is not a concession.

**Fails when:** required independence from persistence or an external protocol is not met,
or that mechanism's shape constrains business rules that must evolve separately. A valuable
domain alone does not establish that the existing coupling is unacceptable.

## Hexagonal / ports and adapters

```text
        driving adapters (HTTP, CLI, consumer)
                        │  call
                        ▼
              ┌──────────────────┐
              │   application    │  ports = interfaces the inside owns
              │      domain      │
              └──────────────────┘
                        │  call through a port
                        ▼
        driven adapters (JPA, HTTP client, broker)
```

**Constrains:** every dependency points inward. Outward needs are expressed as interfaces
declared by the inside and implemented outside — dependency inversion applied at the
boundary rather than the class.

**Costs:** port contracts and adapters, plus mapping where representations differ. Group
operations by the contract they serve; the style does not require a new port per method or
duplicate types for every field.

**Driver that justifies it:** the domain must be testable without infrastructure, or a
driven side is genuinely expected to be replaced, or the same use cases are driven from
several places (HTTP, batch, message consumer) — the last is the most under-appreciated and
the most convincing.

**Failure mode:** ports and duplicate representations with no demonstrated isolation,
testing, contract or substitution benefit. A single `JpaOrderRepository` implementing
`OrderRepository` can still protect an inside-owned contract even if replacement is never
planned. Identical field/method lists alone do not establish redundant indirection
([Architecture smells](../enterprise-architecture-smells/guide.md)).

## Clean / onion

Both direct dependencies toward the core, but their ring vocabularies are not identical.
Clean describes entities, use cases, interface adapters, and frameworks as schematic rings.
Onion centers the Domain Model, with behavior and inside-owned interfaces around it and
infrastructure outside. The core's layer count can vary; do not derive a class-per-operation
rule from either style name.

**Makes explicit:** an application layer of use cases, also possible in hexagonal designs,
which is useful when transaction and authorisation boundaries need to be visible.
An ordinary application service in classical layering can make those duties explicit too;
that need alone does not justify adopting concentric rings.

For application-service conventions, use [Service layer](../service-layer-design/guide.md) only when the task explicitly
adopts its `ddd-example/application` reference model; if that companion is unavailable, report
the missing reference before claiming fidelity. For other projects, use their existing
use-case contracts and accepted decisions. That reference model does not establish transaction
or authorisation behavior: inspect the project's entrypoints and enforcement for those duties.

**Costs:** port/data contracts and mapping where representations differ. Clean's boundary
guidance permits simple arguments or data structures; separate request/response classes for
every use case are an implementation choice. Add mapping when it protects independence or
a distinct contract, rather than automatically duplicating the adapter's representation.

**Practical guidance:** use consistent names and explicit dependency rules instead of
assuming a style label establishes them. Choose boundaries where isolation does useful work,
then enforce the inward-dependency rule at each chosen boundary. Additional rings and mappings
need their own justification.

## Modular monolith

```text
one deployable, N modules, each with a published surface
[orders] → published API of [pricing] → published API of [catalogue]
```

**Constrains:** cross-module access goes through each module's published surface, enforced
with the chosen visibility/build rules. Define shared-data access separately: hidden Java
packages do not hide database tables. Layering may still exist **inside** a module — the
two schemes are orthogonal and compose.

**Costs:** enforcement machinery (Java modules, an architecture test, or a build-level
module per component), and honest module boundaries, which is the hard part.

**Driver that justifies it:** independent teams, or a credible future extraction, or the
practical one — a codebase where "where does this go?" has stopped having an answer.

**Why it can precede service extraction:** it tests a candidate boundary without adding a
network or remote failure semantics. It does not establish extraction readiness: a shared
transaction, direct table access or chatty local API can require redesign before separation.
Pass data ownership, callers and atomicity/compatibility requirements to
`distributed-systems` (Distribution boundaries) when a remote boundary has a driver. If that analysis is unavailable,
retain the local boundary and state the unresolved extraction assumptions.

## Vertical slices

```text
features/place-order/{Endpoint, Handler, Sql, Tests}
features/cancel-order/{...}
```

**Constrains:** almost nothing globally. Cohesion is per feature; each slice may reach the
database in whatever way suits it.

**Costs:** possible duplication across slices and inconsistent enforcement if shared
invariants have no owner. Slices can call shared domain policies/aggregates; feature
packaging does not require duplicating or bypassing invariants.

**Driver that justifies it:** many independent, simple operations over shared data, where
the layered version scatters each feature across three packages and every change is a
five-file diff. CQRS read sides are the archetype.

**The trade:** slices optimize change locality; cross-feature invariants still require
an explicit owner and transaction contract. A shared write-side domain model is one
option, alongside independently packaged query slices ([Pattern composition](../pattern-selection-and-composition/guide.md)).

## Choosing

| If the driver is…                                         | Style                                                                                              |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Nothing in particular; small team; settled stack          | Classical three-layer. Do not apologise for it.                                                    |
| Domain must be testable and infrastructure-independent    | Hexagonal, applied at the persistence and integration edges                                        |
| Use cases must be explicit for transactions/authorisation | Explicit application/use-case boundary in the existing style; rings only with an additional driver |
| Independent teams or a credible extraction later          | Modular monolith, layered inside each module                                                       |
| Many thin operations, change locality dominates           | Vertical slices, with a shared model only where invariants live                                    |
| "Because it is best practice"                             | None of them. Find a driver first (`architecture-governance` (Decision records)).                  |

## What these styles do not decide

None of them says where business logic goes — that is [Domain logic](../domain-logic-organization/guide.md), and a
hexagonal codebase can deliberately use Transaction Script for thin rules or Domain Model
for richer invariants. None says whether a boundary should be remote — that is
`distributed-systems` (Distribution boundaries). And none removes the need to decide what crosses the boundary,
which is where most of the actual coupling lives.

Primary account: [Cockburn, Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture)
describes isolation and alternative driving/driven adapters, not a required number of implementations.
For the Clean/Onion distinction, compare [Martin's Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
(schematic circles and simple data across boundaries) with [Palermo's Onion Architecture](https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/)
(Domain Model at the center and a variable number of core layers).
