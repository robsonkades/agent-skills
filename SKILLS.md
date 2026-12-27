# SKILLS.md — the skill dictionary

The [registry](registry/skills.yaml) lists 16 installable packages. The [family inventory](docs/skills-evolution-inventory.md) records the earlier consolidation of 305 entry points. Sections 1, 6 and 7 preserve the September 2026 audit.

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

| #   | Category                                  | What belongs in it                                                                                                                                                                                            |
| --- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | **JVM Memory and Garbage Collection**     | Use GC logs, JFR, retained roots, native tracking and container charges to diagnose memory failures, size heaps and compare collectors.                                                                       |
| B   | **JVM Execution and Compilation**         | How code becomes machine instructions and what the runtime does with it: interpreter and JIT tiers, inlining, escape analysis, deoptimisation, bytecode, class loading, AOT and native image, native interop. |
| C   | **JVM Performance and Profiling**         | Measure Java workloads with JFR, async-profiler, GC logs and JMH. Diagnose regressions, test one intervention and verify service outcomes.                                                                    |
| D   | **Concurrency and Parallelism**           | More than one thing happening at once inside one JVM: the memory model, locks and lock-free structures, executors, virtual threads, structured concurrency, reactive pipelines, and diagnosing all of it.     |
| E   | **Platform, OS and Hardware**             | The layer beneath the JVM and around the pod: kernel and cgroup behaviour, CPU topology, the network stack, byte movement, container lifecycle and the sidecar family.                                        |
| F   | **Distributed Systems and Messaging**     | Anything that crosses a process boundary: failure and delivery semantics, resilience patterns, consistency and consensus, sharding and caching topology, messaging and streaming.                             |
| G   | **Java Language Craftsmanship**           | Writing Java that other people can change: types and contracts, API design, readability, smells and refactoring, and the design principles used as review tools.                                              |
| H   | **Design Patterns (Gang of Four)**        | The twenty-three classical patterns in modern Java, plus the guides for choosing between them, telling lookalikes apart and detecting misuse.                                                                 |
| I   | **Enterprise Application Architecture**   | Application boundaries, data ownership, integration contracts, workload constraints, partial failures and recovery decisions.                                                                                 |
| J   | **Architecture Governance and Evolution** | Deciding, recording and enforcing architectural intent, and moving a system from one architecture to another without a rewrite.                                                                               |
| K   | **Testing**                               | Deciding what to test, at what level, with which doubles — and getting untestable code into a harness.                                                                                                        |
| L   | **Engineering Process and Delivery**      | The work around the code: order of work, review, debugging method, requirements, estimation, communication, the feature lifecycle from request to completion review, and the rules an AI agent works under.   |
| M   | **Data Access Performance**               | Query plans, indexes, ORM statement counts, connection pools and the cost of database access.                                                                                                                 |
| N   | **Spring Boot**                           | Framework integration, configuration and testing.                                                                                                                                                             |
| O   | **Domain-driven design**                  | Bounded contexts, aggregates and domain behavior.                                                                                                                                                             |

---

## 3. Dictionary

### A. JVM Memory and GC

#### `jvm-memory-gc` — v2.0.0

Diagnose JVM heap and native memory growth, OOMKilled, Java OOMs, allocation stalls, leaks and GC pauses. Use GC logs, JFR, heap dumps, NMT and container limits to size heaps or compare G1, ZGC, Shenandoah, Parallel and Serial. Defer general CPU, JIT and lock analysis. See the [entrypoint](skills/jvm-memory-gc/SKILL.md) and [migration map](docs/jvm-memory-gc.md).

---

### B. JVM Execution and Compilation

#### `jvm-execution` — v2.0.0

Diagnose JVM bytecode, HotSpot or Graal JIT decisions, inlining, scalar replacement, deoptimization, OSR, safepoint delays, code cache pressure, generated code and AOT warmup. Use for compiler and execution evidence. Defer GC tuning, general profiling, JMH design, class loading, JVM migration, containers and lock contention. See the [entrypoint](skills/jvm-execution/SKILL.md) and [migration map](docs/jvm-execution.md).

---

### C. Java Performance and Profiling

#### `java-performance` — v4.0.0

Diagnose Java performance regressions with JFR, async-profiler, flame graphs, GC logs and JMH. Use for JVM CPU, p99 latency, allocation, retention, native memory, container OOM kills, JIT behavior and evidence-based flag reviews. Excludes SQL tuning, thread design, framework configuration, autoscaling and observability design. See the [entrypoint](skills/java-performance/SKILL.md) and [migration map](docs/java-performance.md).

---

### D. Java Concurrency and Parallelism

#### `java-concurrency` — v2.2.0

Design, review, test or diagnose concurrent Java code within one JVM. Use for JMM publication, races, locks, thread safety, executors, virtual threads, CompletableFuture, structured concurrency, cancellation, backpressure, deadlocks and starvation. Defer Spring configuration and Reactor operator wiring. See the [entrypoint](skills/java-concurrency/SKILL.md) and [migration map](docs/java-concurrency.md).

---

### E. JVM Runtime and Platform

#### `jvm-platform` — v2.0.0

Check deployed JVM compatibility, launch flags and runtime failures. Use for JPMS, class loading, bytecode and agent issues, JNI/FFM, jlink, AppCDS, AOT caches, GraalVM Native Image, cgroup limits, signal delivery, OOM kills and hs_err logs. Defer profiling, GC tuning, concurrency design, Java idioms and framework configuration. See the [entrypoint](skills/jvm-platform/SKILL.md) and [migration map](docs/jvm-platform.md).

---

### F. Distributed Systems and Messaging

#### `distributed-systems` — v3.0.0

[Distributed systems](skills/distributed-systems/SKILL.md) traces remote effects through
partitions, retries, ownership changes and recovery. See the [13 protocols, four local
checks and migration map for 45 former topics](docs/distributed-systems.md).

---

### G. Java Language Craftsmanship

#### `java-language` — v1.1.1

[Java](skills/java-language/SKILL.md) covers Java source, JDK APIs and behavior-preserving
refactoring. Resolve the module release first. Use Java 25 without preview for standalone
examples with no specified target. See the [33 topic routes and migration](docs/java-language.md).

---

### H. Design Patterns (Gang of Four)

#### `gof-design-patterns` — v2.0.0

[GoF design patterns](skills/gof-design-patterns/SKILL.md) checks whether a Java
caller needs another layer. Three guides cover the 23 patterns, simpler alternatives
and failure checks. See the [guide map and migration](docs/gof-design-patterns.md).

---

### I. Enterprise Application Architecture

#### `enterprise-application-architecture` — v3.0.0

[Enterprise application architecture](skills/enterprise-application-architecture/SKILL.md)
tests a proposed design against a modular baseline, data ownership, integration
failures and operating limits. See the [six guides and migration map](docs/enterprise-application-architecture.md).

---

### J. Architecture Governance and Evolution

#### `architecture-governance` — v1.2.0

[Architecture governance](skills/architecture-governance/SKILL.md) covers enforceable
standards, ADRs, drift audits, CI gates and expiring waivers. See the
[checks and 11 migration routes](docs/architecture-governance.md).

---

### K. Testing

#### `java-testing-strategy` — v3.0.0

Select Java tests by failure risk, isolate infrastructure, diagnose flakes and verify execution. See the [entrypoint](skills/java-testing-strategy/SKILL.md) and [migration map](docs/java-testing-strategy.md).

---

### L. Engineering Process and Delivery

#### `engineering-workflow` — v2.0.0

Scope, plan, debug, implement, verify and review a software change. See the [entrypoint](skills/engineering-workflow/SKILL.md) and [migration map](docs/engineering-workflow.md).

#### `skill-engineering` — v3.0.0

Create, audit, refactor and stress-test agent skills. See the [entrypoint](skills/skill-engineering/SKILL.md) and [review method](skills/skill-engineering/references/review-and-modernization.md).

---

### M. Databases and Performance

#### `database-performance` — v3.0.0

Diagnose SQL with executed plans, locks and workload measurements. Verify index costs, ORM query counts, pool capacity, bounded writes and online migrations. See the [entrypoint](skills/database-performance/SKILL.md) and [migration map](docs/database-performance.md).

---

### N. Spring Boot

#### `spring-boot` — v3.1.0

Configure, implement and test Spring Boot applications. Generate [complete API documentation](skills/spring-boot/references/web/complete-api-documentation.md). See the [entrypoint](skills/spring-boot/SKILL.md) and [migration map](docs/spring-boot.md).

---

### O. Domain-driven design

#### `java-ddd` — v2.1.0

Decide when Java DDD is warranted and enforce aggregate invariants. Use Java 25 for new projects. See the [entrypoint](skills/java-ddd/SKILL.md) and [migration map](docs/java-ddd-skills.md).

---

## 4. Quick lookup

| Package                               | Family | Use for                                                                                                 |
| ------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------- |
| `architecture-governance`             | J.     | Enforce standards, audit drift and review ADRs and waivers.                                             |
| `database-performance`                | M.     | Diagnose SQL plans, indexes, locks, ORM query counts and pool waits. Verify bulk writes and online DDL. |
| `distributed-systems`                 | F.     | Diagnose, design and verify distributed operations and messaging.                                       |
| `engineering-workflow`                | L.     | Scope, plan, debug, implement, verify and review a software change.                                     |
| `enterprise-application-architecture` | I.     | Decide application boundaries, integration contracts, capacity and recovery.                            |
| `gof-design-patterns`                 | H.     | Compare, implement and verify Gang of Four patterns and simpler alternatives.                           |
| `java-concurrency`                    | D.     | Check thread safety, task lifetimes and parallel execution                                              |
| `java-ddd`                            | O.     | Decide when Java DDD is warranted and enforce aggregate invariants.                                     |
| `java-language`                       | G.     | Design, review, refactor and verify Java contracts and implementations.                                 |
| `java-performance`                    | C.     | Profile JVM bottlenecks and verify performance changes                                                  |
| `java-testing-strategy`               | K.     | Select Java tests by failure risk, isolate infrastructure, diagnose flakes and verify execution.        |
| `jvm-execution`                       | B.     | Verify JVM bytecode, JIT decisions and warmup                                                           |
| `jvm-memory-gc`                       | A.     | Diagnose JVM memory, heap pressure and garbage collection                                               |
| `jvm-platform`                        | E.     | Verify JVM compatibility, packaging and runtime failures                                                |
| `skill-engineering`                   | L.     | Author, audit and evaluate agent skills.                                                                |
| `spring-boot`                         | N.     | Configure, implement and test Spring Boot applications.                                                 |

## 5. Routing guide

Select a package and open the guide for the specific decision.

| Request                                                        | Owner                                         | Note                                                                                                           |
| -------------------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| "p99 tripled after yesterday's deploy, no code change."        | `java-performance`                            | Start with the affected population and baseline                                                                |
| "Here is our JVM_OPTS, 38 inherited flags — are they sane?"    | `jvm-platform` (Runtime compatibility)        | Verify launcher expansion and effective options. Use `java-performance` for measured tuning.                   |
| "GC log attached; are the pauses our problem?"                 | `jvm-memory-gc` (GC logs)                     | Align the affected requests with GC, safepoints and host events                                                |
| "Pod OOMKilled, heap sitting at 40%."                          | `jvm-platform` (Runtime diagnostics)          | Match the victim and cgroup to the incident. Route retained-memory analysis to `jvm-memory-gc`.                |
| "A service provider disappeared after jlink."                  | `jvm-platform` (Packaging)                    | Check JPMS service declarations and exercise discovery in the linked image.                                    |
| "Our native executable fails only on one plugin."              | `jvm-platform` (Startup and native images)    | Reproduce that path with missing-registration reporting.                                                       |
| "Should we move from G1 to ZGC?"                               | `jvm-memory-gc` (Collector selection)         | Check memory headroom, useful throughput and allocation stalls                                                 |
| "What does `To-space exhausted` mean?"                         | `jvm-memory-gc` (G1)                          | Reconstruct the failure and subsequent recovery                                                                |
| "p99.9 is ten times p99."                                      | `java-performance` (Verification)             |                                                                                                                |
| "Load test says p99 8 ms, production says 300 ms."             | `java-performance` (Verification)             |                                                                                                                |
| "Write a JMH benchmark comparing these two."                   | `java-performance` (JMH)                      |                                                                                                                |
| "My JMH `Error` is 40% of `Score`."                            | `java-performance` (JMH)                      |                                                                                                                |
| "Flame graph shows 60% under `main`."                          | `java-performance` (Profiling)                |                                                                                                                |
| "Which profiler should I run in production?"                   | `java-performance` (Profiling)                |                                                                                                                |
| "async-profiler returns an empty graph in our container."      | `java-performance` (Profiling)                |                                                                                                                |
| "Should we enable virtual threads service-wide?"               | `java-concurrency` (Virtual thread migration) | Sizing is `java-concurrency` (Thread sizing); model choice is `java-concurrency` (Reactive or virtual threads) |
| "Thread dump full of BLOCKED on a `synchronized` block."       | `java-concurrency` (Monitor inflation)        |                                                                                                                |
| "Is this class thread-safe?"                                   | `java-concurrency` (Thread safety)            | happens-before is `java-concurrency` (Java Memory Model)                                                       |
| "Deadlock suspected, no detector reports one."                 | `java-concurrency` (Concurrency diagnostics)  |                                                                                                                |
| "Cold start is 45 s and we are on Lambda."                     | `java-performance` (Profiling)                | Hand compilation and AOT effects to `jvm-execution` and image compatibility to `jvm-platform`.                 |
| "Did the JIT inline this lambda and eliminate its allocation?" | `jvm-execution` (Dispatch and allocation)     | Match the allocation BCI and inline tree to the installed compilation and actual workload.                     |
| "Metaspace grows after every redeploy."                        | `jvm-platform` (Class loading and JPMS)       | Compare loader generations and pass retained-root analysis to `jvm-memory-gc`.                                 |
| "RSS rose but the post-GC floor is stable."                    | `java-performance` (GC and memory)            | Reconcile native mappings, resident heap and cgroup charge                                                     |
| "Should we rewrite this Stream pipeline?"                      | `java-performance` (Hot paths and JIT)        | Require measured cost at the caller before changing code                                                       |
| "`-Xlog:gc` is set but the file is empty."                     | `java-performance` (GC and memory)            |                                                                                                                |
| "Latency spikes with no GC event behind them."                 | `jvm-memory-gc` (GC logs)                     | Separate safepoints, per-thread stalls and scheduling delays                                                   |
| "Which design pattern fits this problem?"                      | `gof-design-patterns`                         | For application-level choices use `enterprise-application-architecture`                                        |
| "Is this class a Decorator or a Proxy?"                        | `gof-design-patterns`                         |                                                                                                                |
| "Our codebase is full of factories that do nothing."           | `gof-design-patterns`                         | Use `java-language` for local simplification.                                                                  |
| "Should we split billing from orders?"                         | `enterprise-application-architecture`         | Check ownership, independent release needs and what survives a failed charge.                                  |
| "The page issues 400 selects; the ORM is killing us."          | `database-performance`                        | Count the statements first, then choose the mechanism                                                          |
| "This query does a full table scan. What index?"               | `database-performance`                        | Check actual work, selectivity, existing keys and write costs before proposing an index                        |
| "We are upgrading JDK 17 → 25. What breaks?"                   | `jvm-platform` (Runtime compatibility)        | For compiler changes use `jvm-execution`. For measured regressions use `java-performance`.                     |
| "It is degrading now. What do I capture before a restart?"     | `java-performance` (Profiling)                | Preserve volatile evidence within the recovery deadline                                                        |
| "Add asynchronous processing to order dispatch."               | `engineering-workflow`                        | Trace the effect and risk before choosing a transport                                                          |
| "The project uses Kafka, so this feature will too, right?"     | `enterprise-application-architecture`         | Check if replay, retention or independent consumption rules out a simpler queue or job.                        |
| "Where did we get to on this feature? Someone else started"    | `engineering-workflow`                        | Check the recorded status against current acceptance criteria and evidence before reporting progress           |

For mixed requests, settle application boundaries and integration guarantees first.
Use `distributed-systems` for protocol details and `engineering-workflow` for delivery planning.

### Entry points, when the request is vague

| Situation                                             | Start here                            |
| ----------------------------------------------------- | ------------------------------------- |
| Java API, type, build or refactoring decision         | `java-language`                       |
| A JVM performance symptom with no known cause         | `java-performance`                    |
| A concurrency requirement, construct undecided        | `java-concurrency`                    |
| Delivery or coordination protocol details             | `distributed-systems`                 |
| An incident whose shape you recognise but cannot name | `distributed-systems`                 |
| Application boundaries and integration trade-offs     | `enterprise-application-architecture` |
| A change whose order of work is unclear               | `engineering-workflow`                |
| A feature request, of any size, from first reading    | `engineering-workflow`                |
| Creating or auditing an agent skill                   | `skill-engineering`                   |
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

The current `java-performance` entrypoint routes database work to `database-performance`
and keeps bounded incident capture and comparison design in its own references.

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
