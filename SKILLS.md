# SKILLS.md — the skill dictionary

The [family inventory](docs/skills-evolution-inventory.md) lists 15 installable packages. Each includes topic guides that preserve the original 305 entry points as local reading paths. See the [registry](registry/skills.yaml) for versions. Sections 1, 6 and 7 preserve the September 2026 audit.

---

## 1. Overview (September 2026 snapshot)

### What this covers

A senior-Java engineering corpus, weighted towards the JVM but not limited to it. Roughly a
quarter of the catalogue is JVM runtime and performance; the rest spans distributed systems,
language craftsmanship, design and enterprise patterns, architecture governance, testing and
delivery process.

Every skill is written for an **agent to execute**, not for a human to browse: a short `SKILL.md`
carrying a workflow and a rule set, with detail pushed into `references/` that is read only when
the task needs it. Bodies run 56–266 lines, median 98.

### Who it is for

Engineers working on production JVM systems, and the coding agents that assist them. The material
assumes professional familiarity: it does not teach Java, and it does not restate documentation. It
concentrates on the decisions that are commonly got wrong — which measurement settles a question,
which flag does nothing, which guarantee a pattern does not actually give you.

### Scope boundary

**In scope:** the JVM as a runtime, the Java language as a design medium, the failure modes of
distributed and concurrent systems, and the engineering practice around them.

**Recently brought into scope**, closing the four gaps this catalogue's audit identified:
`database-performance` covers execution plans, indexes and SQL issued by the ORM.
JDK migration is `jdk-upgrade-impact`, and evidence capture
before a restart is `incident-evidence-capture`.

**Out of scope, and now decided rather than merely unowned:**

- **Application-framework performance** — Spring's request path, auto-configuration weight,
  Actuator overhead, Quarkus equivalents. The line the catalogue actually holds is not
  "no frameworks": it is **library-specific where the library is effectively universal, and
  application-framework-neutral otherwise**. JPA/Hibernate, Kafka, JFR and JMH are named
  throughout because a JVM engineer meets one of them whatever framework is above; Spring is
  named only where it changes a JVM-level answer, as in
  `reactive-and-virtual-thread-selection`. A framework performance skill would cross that line
  and commit the catalogue to tracking one vendor's release train. If that is wanted later it is
  a deliberate change of identity, not a gap fill.
- **Teaching Java**, front-end concerns, non-JVM runtimes, and vendor product configuration.

### Two facts about the format worth knowing before editing anything

1. **Only the `skill.yaml` description ships.** Adapters project `manifest.description` into the
   installed entrypoint and the registry index carries the same value. A description edited only in
   `SKILL.md` frontmatter reaches no agent. This is enforced by the
   `skill.description.mismatch` validation rule; all 258 currently agree.
2. **Descriptions are capped at 1024 characters** — Claude Code's picker shows roughly that much,
   and strict validation rejects the warning above it. All 258 packages pass strict validation.
   When trimming future descriptions, preserve concrete trigger conditions: they are what makes a
   skill fire at all.

### How the dictionary is maintained

Every field below is derived from the packages themselves — `skill.yaml`, the `SKILL.md` frontmatter
and `Purpose` section, and the files on disk — so it can be regenerated rather than hand-maintained.

**`Inputs` and `Outputs` are deliberately not fields.** The index brief asked for them, and adding
an optional `inputs`/`outputs` pair to `skill.yaml` was considered and rejected. Three reasons:

- The description already carries the input, in the form that matters for routing. "Use when a GC
  log needs to be interpreted" names the artefact _and_ the situation; `inputs: [gc-log]` names
  less and would be maintained separately from the sentence that does the work.
- A field is only worth its cost if something reads it. Neither agent does, `search` does not, and
  the resolver does not — it would be documentation duplicated into YAML, which is the shape that
  drifts. The catalogue has just finished repairing exactly that failure for `description`.
- Populating it truthfully for 258 skills means inferring a contract most of them never stated.
  The alternative is a field that is right for the twenty artefact-driven skills and noise for the
  rest.

Where a skill genuinely takes a named artefact and returns a named output, it says so in its
description and its body — `jvm-performance-review` is the clearest example, and it needed no
schema change to do it.

---

## 2. Category taxonomy

Thirteen categories, mutually exclusive — every skill appears in exactly one.

| #   | Category                                     | What belongs in it                                                                                                                                                                                                   |
| --- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | **JVM Memory and Garbage Collection**        | Anything about where objects live and who reclaims them: collectors and their internals, heap and non-heap regions, allocation, retention, leaks, dumps, safepoints and pause attribution.                           |
| B   | **JVM Execution and Compilation**            | How code becomes machine instructions and what the runtime does with it: interpreter and JIT tiers, inlining, escape analysis, deoptimisation, bytecode, class loading, AOT and native image, native interop.        |
| C   | **Measurement, Profiling and Observability** | Producing a number you can trust and knowing what it means: profilers, JFR, logging and metrics, tracing, SLOs, benchmarking, load testing, latency statistics, queueing and capacity models.                        |
| D   | **Concurrency and Parallelism**              | More than one thing happening at once inside one JVM: the memory model, locks and lock-free structures, executors, virtual threads, structured concurrency, reactive pipelines, and diagnosing all of it.            |
| E   | **Platform, OS and Hardware**                | The layer beneath the JVM and around the pod: kernel and cgroup behaviour, CPU topology, the network stack, byte movement, container lifecycle and the sidecar family.                                               |
| F   | **Distributed Systems and Messaging**        | Anything that crosses a process boundary: failure and delivery semantics, resilience patterns, consistency and consensus, sharding and caching topology, messaging and streaming.                                    |
| G   | **Java Language Craftsmanship**              | Writing Java that other people can change: types and contracts, API design, readability, smells and refactoring, and the design principles used as review tools.                                                     |
| H   | **Design Patterns (Gang of Four)**           | The twenty-three classical patterns in modern Java, plus the guides for choosing between them, telling lookalikes apart and detecting misuse.                                                                        |
| I   | **Enterprise Application Architecture**      | The PoEAA layer: where business logic lives, layering, the service and web tiers, and the object-relational patterns.                                                                                                |
| J   | **Architecture Governance and Evolution**    | Deciding, recording and enforcing architectural intent, and moving a system from one architecture to another without a rewrite.                                                                                      |
| K   | **Testing**                                  | Deciding what to test, at what level, with which doubles — and getting untestable code into a harness.                                                                                                               |
| L   | **Engineering Process and Delivery**         | The work around the code: order of work, review, debugging method, requirements, estimation, communication, the feature lifecycle from request to completion review, and the rules an AI agent works under.          |
| M   | **Data Access Performance**                  | Making the database cheap from the application side: the execution plan and the index for one statement, the statements an ORM issues, and the pool between them. The PoEAA data patterns are I; this is their cost. |
| N   | **Spring Boot**                              | Framework integration, configuration and testing.                                                                                                                                                                    |
| O   | **Domain-driven design**                     | Bounded contexts, aggregates and domain behavior.                                                                                                                                                                    |

---

## 3. Dictionary

### A. JVM Memory and GC

#### `jvm-memory-gc` — v1.0.1

Investigate JVM memory growth, leaks, OOM, allocation and GC pauses. Use for heap dumps, retained objects, native or off-heap memory, metaspace, safepoints, GC logs, collector selection, G1, ZGC, Shenandoah and heap sizing. See the [entrypoint](skills/jvm-memory-gc/SKILL.md) and [migration map](docs/jvm-memory-gc.md).

---

### B. JVM Execution and Compilation

#### `jvm-execution` — v1.0.0

Explain or diagnose JVM execution, class loading, bytecode, JIT compilation, warmup, inlining, escape analysis, deoptimization, code cache, assembly and startup. Use for JDK migration, reflection, JNI, FFM, SIMD, GraalVM, Native Image, CDS, CRaC, Leyden and Valhalla. See the [entrypoint](skills/jvm-execution/SKILL.md) and [migration map](docs/jvm-execution.md).

---

### C. Java Performance and Observability

#### `java-performance` — v3.0.0

Investigate Java performance, slow requests, saturation or regressions. Use for profiling with JFR, async-profiler or eBPF, JMH, load tests, incident response, latency percentiles, capacity planning, autoscaling, queueing, metrics, tracing, logging, OpenTelemetry, SLOs and performance checks in CI. See the [entrypoint](skills/java-performance/SKILL.md) and [migration map](docs/java-performance.md).

---

### D. Java Concurrency and Parallelism

#### `java-concurrency` — v2.1.0

Design, test or diagnose concurrent Java code. Use for Java Memory Model, races, locks, synchronization, atomics, thread safety, executor pools, ForkJoin, CompletableFuture, virtual threads, structured concurrency, reactive streams, backpressure, cancellation, contention and deadlocks. See the [entrypoint](skills/java-concurrency/SKILL.md) and [migration map](docs/java-concurrency.md).

---

### E. JVM Platform and Hardware

#### `jvm-platform` — v1.0.0

Investigate Java services on Linux, containers and Kubernetes. Use for cgroup limits, CPU caches, NUMA, affinity, kernel I/O, TCP, serialization, gRPC, HTTP/2, service mesh, sidecars, probes, draining and pod shutdown. See the [entrypoint](skills/jvm-platform/SKILL.md) and [migration map](docs/jvm-platform.md).

---

### F. Distributed Systems and Messaging

#### `distributed-systems` — v2.1.0

[Distributed systems](skills/distributed-systems/SKILL.md) covers service boundaries,
communication, recovery, consistency, data placement and messaging. See the
[45 guides and migration](docs/distributed-systems.md).

---

### G. Java Language Craftsmanship

#### `java-language` — v1.0.5

[Java](skills/java-language/SKILL.md) handles language and API contracts, object design,
builds, application security and behavior-preserving refactoring. Select the guide for
the affected decision. See the [33 topic routes and migration](docs/java-language.md).

---

### H. Design Patterns (Gang of Four)

#### `gof-design-patterns` — v1.0.3

[GoF design patterns](skills/gof-design-patterns/SKILL.md) covers the 23 patterns,
alternatives, selection, lookalikes, antipatterns and modern Java. See the
[guide map and migration](docs/gof-design-patterns.md).

---

### I. Enterprise Application Architecture

#### `enterprise-application-architecture` — v2.1.0

[Enterprise application architecture](skills/enterprise-application-architecture/SKILL.md)
covers application boundaries, business logic, persistence, transactions, views
and remote contracts. See the [21 guides and migration](docs/enterprise-application-architecture.md).

---

### J. Architecture Governance and Evolution

#### `architecture-governance` — v1.1.0

[Architecture governance](skills/architecture-governance/SKILL.md) covers quality
scenarios, decision records, enforceable checks and incremental evolution. See the
[11 guides and migration](docs/architecture-governance.md).

---

### K. Testing

#### `java-testing-strategy` — v2.0.1

Choose test boundaries, design cases and doubles, apply TDD, characterize legacy behavior and define quality gates. See the [entrypoint](skills/java-testing-strategy/SKILL.md) and [migration map](docs/java-testing-strategy.md).

---

### L. Engineering Process and Delivery

#### `engineering-workflow` — v1.1.0

Define, plan, implement, debug, review and communicate a change. Maintain engineering skills. See the [entrypoint](skills/engineering-workflow/SKILL.md) and [migration map](docs/engineering-workflow.md).

---

### M. Databases and Performance

#### `database-performance` — v2.1.0

Locate bottlenecks in SQL, indexes, ORM access and connection pools. Plan data loads and migrations. See the [entrypoint](skills/database-performance/SKILL.md) and [migration map](docs/database-performance.md).

---

### N. Spring Boot

#### `spring-boot` — v3.0.0

Configure, implement and test Spring Boot applications. Generate [complete API documentation](skills/spring-boot/references/web/complete-api-documentation.md). See the [entrypoint](skills/spring-boot/SKILL.md) and [migration map](docs/spring-boot.md).

---

### O. Domain-driven design

#### `java-ddd` — v2.0.2

Model domains and implement bounded contexts and aggregates in Java. See the [entrypoint](skills/java-ddd/SKILL.md) and [migration map](docs/java-ddd-skills.md).

---

## 4. Quick lookup

| Package                               | Family | Use for                                                                                                             |
| ------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------- |
| `architecture-governance`             | J.     | Decide, record, test and evolve architectural boundaries.                                                           |
| `database-performance`                | M.     | Locate bottlenecks in SQL, indexes, ORM access and connection pools. Plan data loads and migrations.                |
| `distributed-systems`                 | F.     | Diagnose, design and verify distributed operations and messaging.                                                   |
| `engineering-workflow`                | L.     | Define, plan, implement, debug, review and communicate a change. Maintain engineering skills.                       |
| `enterprise-application-architecture` | I.     | Trace application responsibilities, persistence, transactions and representations.                                  |
| `gof-design-patterns`                 | H.     | Compare, implement and verify Gang of Four patterns and simpler alternatives.                                       |
| `java-concurrency`                    | D.     | Check thread safety, task lifetimes and parallel execution                                                          |
| `java-ddd`                            | O.     | Model domains and implement bounded contexts and aggregates in Java.                                                |
| `java-language`                       | G.     | Design, review, refactor and verify Java contracts and implementations.                                             |
| `java-performance`                    | C.     | Measure Java workloads and diagnose performance regressions                                                         |
| `java-testing-strategy`               | K.     | Choose test boundaries, design cases and doubles, apply TDD, characterize legacy behavior and define quality gates. |
| `jvm-execution`                       | B.     | Analyze bytecode, JIT decisions, startup and JVM upgrades                                                           |
| `jvm-memory-gc`                       | A.     | Diagnose JVM memory, heap pressure and garbage collection                                                           |
| `jvm-platform`                        | E.     | Diagnose Linux, container, network and hardware constraints                                                         |
| `spring-boot`                         | N.     | Configure, implement and test Spring Boot applications.                                                             |

## 5. Routing guide

Select a package and open the guide for the specific decision.

| Request                                                     | Owner                                         | Note                                                                                                           |
| ----------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| "p99 tripled after yesterday's deploy, no code change."     | `java-performance`                            | Start with the affected population and baseline                                                                |
| "Here is our JVM_OPTS, 38 inherited flags — are they sane?" | `java-performance` (JVM performance review)   | Artefact audit, not symptom triage                                                                             |
| "GC log attached; are the pauses our problem?"              | `jvm-memory-gc` (GC logs)                     | Collector choice is `jvm-memory-gc` (Collector and heap sizing)                                                |
| "Pod OOMKilled, heap sitting at 40%."                       | `jvm-memory-gc` (JVM memory regions)          | cgroup detection is `jvm-platform` (Container limits); host kernel is `jvm-platform` (Linux diagnostics)       |
| "Should we move from G1 to ZGC?"                            | `jvm-memory-gc` (Collector and heap sizing)   | Operating them afterwards is `jvm-memory-gc` (ZGC and Shenandoah)                                              |
| "What does `To-space exhausted` mean?"                      | `jvm-memory-gc` (G1 regions)                  |                                                                                                                |
| "p99.9 is ten times p99."                                   | `java-performance` (Tail latency)             |                                                                                                                |
| "Load test says p99 8 ms, production says 300 ms."          | `java-performance` (Coordinated omission)     |                                                                                                                |
| "Write a JMH benchmark comparing these two."                | `java-performance` (JMH)                      |                                                                                                                |
| "My JMH `Error` is 40% of `Score`."                         | `java-performance` (Advanced JMH)             |                                                                                                                |
| "Flame graph shows 60% under `main`."                       | `java-performance` (Flame graphs)             |                                                                                                                |
| "Which profiler should I run in production?"                | `java-performance` (JFR and async-profiler)   |                                                                                                                |
| "async-profiler returns an empty graph in our container."   | `java-performance` (Advanced async-profiler)  |                                                                                                                |
| "Should we enable virtual threads service-wide?"            | `java-concurrency` (Virtual thread migration) | Sizing is `java-concurrency` (Thread sizing); model choice is `java-concurrency` (Reactive or virtual threads) |
| "Thread dump full of BLOCKED on a `synchronized` block."    | `java-concurrency` (Monitor inflation)        |                                                                                                                |
| "Is this class thread-safe?"                                | `java-concurrency` (Thread safety)            | happens-before is `java-concurrency` (Java Memory Model)                                                       |
| "Deadlock suspected, no detector reports one."              | `java-concurrency` (Concurrency diagnostics)  |                                                                                                                |
| "Cold start is 45 s and we are on Lambda."                  | `jvm-execution` (Startup and snapshots)       | Leaving the JVM is `jvm-execution` (Native Image)                                                              |
| "Metaspace grows after every redeploy."                     | `jvm-execution` (Class loading)               | Internals are `jvm-memory-gc` (Metaspace)                                                                      |
| "How many pods for 5k rps at p99 < 200 ms?"                 | `java-performance` (Capacity planning)        |                                                                                                                |
| "Adding pods stopped increasing throughput."                | `java-performance` (Scalability law)          |                                                                                                                |
| "`-Xlog:gc` is set but the file is empty."                  | `java-performance` (Unified logging)          |                                                                                                                |
| "Latency spikes with no GC event behind them."              | `jvm-memory-gc` (Safepoints)                  | Attribution across layers is `jvm-memory-gc` (Pause attribution)                                               |
| "Which design pattern fits this problem?"                   | `gof-design-patterns`                         | For application-level choices use `enterprise-application-architecture`                                        |
| "Is this class a Decorator or a Proxy?"                     | `gof-design-patterns`                         |                                                                                                                |
| "Our codebase is full of factories that do nothing."        | `gof-design-patterns`                         | **overlap** with `enterprise-application-architecture`, `java-language` — three lenses on one symptom          |
| "The page issues 400 selects; the ORM is killing us."       | `database-performance`                        | Count the statements first, then choose the mechanism                                                          |
| "This query does a full table scan. What index?"            | `database-performance`                        | Selectivity decides whether the scan is wrong at all                                                           |
| "We are upgrading JDK 17 → 25. What breaks?"                | `jvm-execution` (JDK upgrades)                | Retired flags stay with `java-performance` (JVM performance review)                                            |
| "It is degrading now. What do I capture before a restart?"  | `java-performance` (Incident evidence)        | Owns the order and the budget, not the tools                                                                   |
| "Add asynchronous processing to order dispatch."            | `engineering-workflow`                        | Classifies the depth first; the transport is a decision, not a default                                         |
| "The project uses Kafka, so this feature will too, right?"  | `engineering-workflow`                        | `PROJECT_EXISTING` does not promote itself to a requirement                                                    |
| "Where did we get to on this feature? Someone else started" | `engineering-workflow`                        | Check the recorded status against current acceptance criteria and evidence before reporting progress           |

**31 of 33 now have a single unambiguous owner** — the four unowned rows were the gaps this audit found, and all four have been built; the last three rows arrived with the feature
engineering suite. The two overlaps are identified in the table above.

### Entry points, when the request is vague

| Situation                                             | Start here                            |
| ----------------------------------------------------- | ------------------------------------- |
| Java API, type, build or refactoring decision         | `java-language`                       |
| A performance symptom with no known cause             | `java-performance`                    |
| A concurrency requirement, construct undecided        | `java-concurrency`                    |
| Anything crossing a process boundary                  | `distributed-systems`                 |
| An incident whose shape you recognise but cannot name | `distributed-systems`                 |
| An unfamiliar enterprise codebase                     | `enterprise-application-architecture` |
| A change whose order of work is unclear               | `engineering-workflow`                |
| A feature request, of any size, from first reading    | `engineering-workflow`                |
| "Which pattern fits?"                                 | `gof-design-patterns`                 |

---

## 6. Dependency graph (September 2026 snapshot)

The graph and roadmap below retain the earlier package names and decisions.
For the current structure see [GoF](docs/gof-design-patterns.md),
[application architecture](docs/enterprise-application-architecture.md),
[governance](docs/architecture-governance.md), [distributed systems](docs/distributed-systems.md),
[testing](docs/java-testing-strategy.md), [delivery](docs/engineering-workflow.md) and [databases](docs/database-performance.md).

The September snapshot recorded 542 declared dependency edges over 258 skills — too dense to draw whole. Two useful views follow;
the complete edge list is in the `dependencies:` blocks of the manifests.

### Between categories

Edge labels are the number of declared dependencies crossing that boundary.

```mermaid
graph LR
  A["A · JVM Memory & GC"]
  B["B · JVM Execution"]
  C["C · Measurement & Observability"]
  D["D · Concurrency"]
  E["E · Platform & OS"]
  F["F · Distributed Systems"]
  G["G · Java Craftsmanship"]
  H["H · GoF Patterns"]
  I["I · Enterprise Architecture"]
  J["J · Architecture Governance"]
  K["K · Testing"]
  L["L · Delivery Process"]

  B -->|4| A
  A -->|2| B
  A -->|2| C
  C -->|1| A
  C -->|1| B
  C -->|2| E
  D -->|7| C
  D -->|1| F
  D -->|2| E
  E -->|3| A
  E -->|2| C
  E -->|1| D
  F -->|1| C
  F -->|1| E
  F -->|1| H
  F -->|1| I
  F -->|1| J
  G -->|1| C
  I -->|5| F
  I -->|4| J
  I -->|1| G
  J -->|6| I
  J -->|2| G
  L -->|2| K
```

Two things this shows. **C is the sink of the JVM half** — memory, execution, concurrency and
platform all depend on measurement, and measurement barely depends back. That is the intended
shape: you measure before you tune. And **I and J are mutually dependent** (5 and 6 edges) —
enterprise patterns and the governance around them are one subject split across two categories, which
is a defensible split but the densest coupling in the graph.

### The hubs

The fifteen most depended-on skills, by number of dependents. These are the ones a change should be
most careful with — an edit here propagates.

```mermaid
graph RL
  PT["gof-pattern-thinking<br/>28 dependents"]
  LL["littles-law-and-queueing<br/>13"]
  FM["failure-models<br/>12"]
  TS["thread-sizing-and-virtual-threads<br/>10"]
  MR["jvm-memory-regions<br/>10"]
  LS["latency-statistics<br/>10"]
  LB["layering-and-boundaries<br/>7"]
  DS["delivery-semantics<br/>7"]
  JF["jfr-and-async-profiler<br/>7"]
  JC["jit-compilation<br/>6"]
  LX["linux-for-jvm<br/>6"]
  ID["idempotency<br/>6"]
  GC["gc-fundamentals<br/>6"]

  H28["H · 23 pattern skills"] --> PT
  C13["C, D, F · sizing and queueing"] --> LL
  F12["F · resilience family"] --> FM
  D10["D · thread and pool skills"] --> TS
  A10["A, E · memory budget"] --> MR
  C10["C · every latency skill"] --> LS
  I7["I, J · enterprise layers"] --> LB
  F7["F · messaging family"] --> DS
  C6["C · profiling family"] --> JF
  B6["B · compilation family"] --> JC
  E6["E · host layer"] --> LX
  F6["F · repeat-safety"] --> ID
  A6["A · collector family"] --> GC
```

`gof-pattern-thinking` at 28 dependents is an outlier: essentially every `gof-*` skill declares it.
That is coherent — it is the reasoning discipline the pattern skills all assume — and it is also why
the overlap noted at m-02 matters more than its severity suggests.

---

## 7. Roadmap (September 2026 snapshot)

The historical review findings summarized below have been implemented or resolved.

### Built

| Skill                                | Category | Version | What it closed                                                                                   |
| ------------------------------------ | -------- | ------- | ------------------------------------------------------------------------------------------------ |
| `sql-query-performance`              | M        | 1.0.0   | G-01. Execution plans, selectivity, composite order, covering, non-sargable shapes               |
| `orm-fetch-and-batching-performance` | M        | 1.0.0   | G-01. Statement count, the four N+1 mechanisms, write batching and id generation                 |
| `jdk-upgrade-impact`                 | B        | 1.0.0   | G-02. The five breakage classes, the compatibility pass, staged rollout                          |
| `incident-evidence-capture`          | C        | 1.0.0   | G-03. Capture order by cost, the survival matrix, the budget conversation                        |
| `performance-methodology`            | C        | 1.1.0   | G-05. A `reporting-a-finding` reference: the five parts of a result, and the refusals that count |

All four new skills are reachable from `java-performance`'s routing table, and the router's own
description now names the database in both its routes-to and does-not-cover lists.

**The feature engineering suite**, fourteen packages in L, added after the audit closed. It owns
the lifecycle of one feature — depth classification, the discovery ledger, the questioning
protocol, the context report, scope and impact, options and decisions with provenance and
authority, decomposition into resources, the risk register, the plan, the per-resource execution
loop, the status machine, and the two gates — and it delegates every method the catalogue already
owns rather than restating it. `docs/feature-engineering.md` documents how the pieces compose,
and §3 of that document is the boundary table against `requirements-and-acceptance`,
`architecture-decision-making`, `architecture-trade-off-analysis`, `clean-delivery-workflow`,
`quality-gates`, `coding-agent-discipline` and `code-review`.

### Decided, and therefore closed

| Question                                 | Decision                                                                                                                                                                                                                                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application-framework performance (G-04) | **Out of scope**, and the line is now written down in §1: library-specific where the library is effectively universal, application-framework-neutral otherwise. Reversing it is a change of identity, not a gap fill.                                                                       |
| `inputs` / `outputs` as manifest fields  | **Not adding them.** The description already carries the input in the form routing needs, nothing would read the field, and populating it honestly for 258 skills means inventing contracts. Reasoning in §1.                                                                               |
| What `dependencies` means                | **"Install this alongside, because this skill assumes it"** — a conceptual prerequisite, not a code import. Written into `docs/skill-format.md`, with the consequence that a dependency need not appear in the prose.                                                                       |
| Rename `adapter-pattern` (m-01)          | **Done.** Now `adapter-sidecar-pattern` v2.0.0 — keeps the canonical sidecar-family name while ending the collision with `gof-adapter`. Breaking: the old name no longer resolves, and the format offers no alias to soften it.                                                             |
| The pattern-meta trigger overlap (m-02)  | **Done, and the merge rejected.** `gof-pattern-selection` is the sole owner of "which pattern fits", a second shared trigger was found and split, and both descriptions now state the sequence: thinking is stage 1, selection stage 2. Merging them is **not** the better fix — see below. |
| Range resolution in `registry:check`     | **Done.** `validate` sees one package at a time and cannot resolve ranges; the index builder now does, and refuses to write an index containing an unsatisfiable edge. Verified by reintroducing AUDIT B-01.                                                                                |

### Known limits carried forward

Not roadmap items — facts about the current state that a reader should have.

- **`gof-pattern-thinking` and `gof-pattern-selection` are deliberately not merged.** The audit
  called merging them the cleaner structural fix; reading the bodies rather than the descriptions
  reverses that. `gof-pattern-selection`'s own Purpose states that it assumes the other has
  run — they are two stages of one process, split on purpose. Merging would produce a ~300-line
  body against a catalogue median of 98, and would delete a package that 28 others declare as a
  prerequisite, in a format with no alias. The defect was the shared trigger, and that is fixed.
- **The format has no rename or alias mechanism.** The `adapter-pattern` rename is therefore a
  hard break for anyone who had installed it: the old name returns `ASK_SKILL_NOT_FOUND`. If
  renames are expected to recur, a `deprecated`/`replacedBy` field in the registry index is the
  smallest thing that would help.
- **`npm run verify` is green end to end**, format check included. Two of the seven previously
  unformatted validation documents carried latent Markdown defects that formatting exposed — a
  wrapped sentence whose continuation began with `+`, and three bold separators glued to the
  ordered list beneath them. Both were repaired at the source, not worked around.
