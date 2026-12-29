# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

All seven published packages move together, so a single version identifies a
compatible set.

## [Unreleased]

## [2.6.0] — 2026-12-28

### Added

- `java` 5.2.0 adds [Java Code Craft](https://github.com/robsonkades/agent-skills/blob/v2.6.0/skills/java/SKILL.md#java-code-craft)
  conventions for Java source, API design, concurrency and tests. Examples show
  how to preserve nullable elements in a defensive copy and catch an unexpected
  write when an order is rejected. Search for `java-code-craft` or `JSpecify`
  and install `java`.

### Changed

- The [installation guide](https://github.com/robsonkades/agent-skills/blob/v2.6.0/README.md)
  explains how to select a CLI version with `npx`. The [catalog](https://github.com/robsonkades/agent-skills/blob/v2.6.0/SKILLS.md)
  covers independent installation, search and migration from older skill names.

## [2.5.0] — 2026-12-27

### Changed

- **Breaking catalog change** — The 16 previous skills are now five independent
  packages. `java` 5.1.0 brings together Java, testing, concurrency and JVM diagnostics.
  `architecture` 4.1.0 covers application architecture, DDD, GoF, distributed systems
  and governance. `database` 4.1.0 replaces `database-performance`. `spring-boot` 3.2.0
  keeps its name. Install each replacement explicitly. The five packages no longer
  suggest one another, even with `--with-suggests`.
  [Find the replacement for an installed skill](https://github.com/robsonkades/agent-skills/blob/v2.5.0/SKILLS.md#migrating-from-an-older-catalog).
- `development` 3.1.0 combines `engineering-workflow` and `skill-engineering`.
  Install `development` once, update references and [review old installations](https://github.com/robsonkades/agent-skills/blob/v2.5.0/registry/MIGRATIONS.md#development)
  before removing them. Both former names remain search keywords.
- Consolidated the [migration tables](https://github.com/robsonkades/agent-skills/blob/v2.5.0/registry/MIGRATIONS.md)
  and moved evaluation inputs and schemas alongside the runner in `scripts/evaluation/`.
  Audit reports now go to `reports/audit/`. Skill reviews use the shared procedure
  without a repository-specific Codex role.
- Shortened the installation guide and added a [CLI reference](https://github.com/robsonkades/agent-skills/blob/v2.5.0/packages/cli/README.md)
  and [migration checklist](https://github.com/robsonkades/agent-skills/blob/v2.5.0/SKILLS.md#migrating-from-an-older-catalog).
  The [v2.4.0 documentation](https://github.com/robsonkades/agent-skills/tree/v2.4.0/docs)
  preserves the earlier catalog reviews and plans.

### Fixed

- Exact search keywords outrank incidental substrings in package names. Searching
  for `PR` now finds `development` first and `ABA` finds `java`.
- G1 analysis rejects out-of-order pause and region timestamps. The iterator
  checker rejects incomplete or duplicate case reports. The Spring Boot fixture
  detects an injectable service that bypasses its transactional wrapper.
- Audit reports now read category names from `SKILLS.md`, keeping Spring Boot and
  domain-driven design separate from databases.
- Synchronizing skill versions preserves blank lines after catalog headings.

## [2.4.0] — 2026-12-26

### Added

- Install `skill-engineering` 3.0.0 separately to author, audit and evaluate agent
  skills. The [catalog](https://github.com/robsonkades/agent-skills/blob/v2.4.0/SKILLS.md)
  now contains 16 installable skills.
- Run local example checks for Java language features, concurrency and distributed
  systems. New evaluation cases cover engineering workflows, architecture and JVM
  diagnostics.

### Changed

- **Breaking skill change** — `engineering-workflow` 2.0.0 focuses on software
  delivery, debugging and code review. Move skill maintenance to `skill-engineering`
  and [update guide links](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/engineering-workflow.md).

- **Breaking skill change** — `gof-design-patterns` 2.0.0 replaces the 28 topic
  guides with a Java decision workflow and three category references. A new layer
  requires present variation or a concrete boundary and a reason simpler code fails.
  [Migrate guide links](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/gof-design-patterns.md) using all 28 retained search names.
  The Iterator and Interpreter checks remain available separately.

- **Breaking skill change** — `java-testing-strategy` 3.0.0 consolidates 19 references
  into 11 directly routed guides. It requires observable failure cases and execution
  evidence. The six [migration routes](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/java-testing-strategy.md) remain available.
  Update nested links and route general CI policy to `engineering-workflow`.

- **Breaking skill change** — `jvm-execution` 2.0.0 replaces 18 guide directories
  with ten directly routed diagnostics. Compiler claims require matching execution
  evidence. The [migration map](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/jvm-execution.md) covers 14 retained search names
  and four retired topics. `java-language` 1.1.1 routes loading and runtime compatibility
  questions to `jvm-platform`.

- **Breaking skill change** — `jvm-memory-gc` 2.0.0 replaces 67 references with ten
  directly routed procedures. Heap and collector changes require a measured baseline.
  G1 rate checks reject mixed tag formats and untagged Full GC boundaries. The
  [migration map](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/jvm-memory-gc.md) preserves all 19 historical search names.

- **Breaking skill change** — `jvm-platform` 2.0.0 replaces the Linux and hardware
  bundle with eight directly routed JVM runtime, interop, packaging and diagnostic
  guides. The [migration map](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/jvm-platform.md) identifies the three retained
  routes and nine retired topics. Replace old guide paths before upgrading.

- **Breaking skill change** — `java-performance` 4.0.0 replaces the 33-guide bundle
  with six JVM investigation protocols. Tuning requires a baseline and evidence of
  the relevant cost. The [migration map](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/java-performance.md) lists the 21
  retained routes and 12 retired topics, including autoscaling and observability
  design. Updated references in `jvm-memory-gc` 2.0.0,
  `java-testing-strategy` 3.0.0 and `gof-design-patterns` 2.0.0.

- **Breaking skill change** — `database-performance` 3.0.0 requires executed plans and
  workload evidence before index or SQL tuning. It adds lock and queue diagnostics,
  narrows ORM and CDC scope and consolidates 43 references into 16.
  [Update deep links and installations](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/database-performance.md).

- **Breaking skill change** — `distributed-systems` 3.0.0 replaces 45 topic directories
  with 13 protocols for distributed guarantees and failure testing. It adds local
  fencing, retry and delivery checks and narrows optional companion suggestions.
  [Migrate old links and installations](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/distributed-systems.md).

- **Breaking skill change** — `enterprise-application-architecture` 3.0.0 replaces
  21 pattern guides with six references on application boundaries, integration and
  recovery. [Migrate old links](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/enterprise-application-architecture.md) and use
  `java-ddd` for the four Java application support classes previously bundled here.

- `architecture-governance` 1.2.0 adds compliance audits and checks for expiring
  waivers. `java-ddd` 2.1.0 clarifies when to introduce an aggregate and when a
  projection or application operation suffices.
- `java-language` 1.1.1 and `java-concurrency` 2.2.0 check the target JDK before
  selecting APIs and cover shared state, cancellation and task lifetimes.
- `spring-boot` 3.1.0 checks module compatibility before guiding service delivery
  and detects missing or ambiguous Swagger UI initializers in its example.

### Fixed

- Rank local registry results by the search terms before applying the result
  limit. An exact skill name now takes precedence over mentions in descriptions.

## [2.3.0] — 2026-12-20

### Changed

- `spring-boot` 3.0.0 documents all public operations by default, including
  nested properties, constraints, applicable responses and named examples.
  It checks each published OpenAPI group and reports coverage and unresolved gaps.
  Requests scoped to a controller or endpoint retain the same depth.
- **Migration for skill users** — Request Swagger UI customizations and contract
  tests explicitly when needed. Existing customizations and tests are preserved.

## [2.2.0] — 2026-12-20

### Added

- Extend `spring-boot` 2.1.0 with a guide to documenting each API operation
  with springdoc, OpenAPI and Swagger UI. The new Springdocs example includes
  named request and response examples, per-operation errors and contract tests.

### Security

- Update `tar` and `semver` for registry downloads and version range parsing.
  Validate gzip trailers and tar headers, check entry sizes before allocation
  and bound decompression even when the archive contains excess padding.
- Refresh ESLint and TypeScript ESLint to resolve the development advisories
  for `cross-spawn` and `minimatch`.

## [2.1.0] — 2026-12-17

### Changed

- Expand `enterprise-application-architecture` 2.1.0 with guidance on service
  boundaries, repository queries and concurrent updates.
- Update `java-concurrency` 2.1.0 with cancellation, executor ownership and
  deterministic tests for concurrent work.
- Clarify how `engineering-workflow` 1.1.0 tracks feature scope, evidence and
  readiness across implementation and review.
- Extend `database-performance` 2.1.0 with checks for query plans, ORM batching,
  connection pools and replication continuity.

### Fixed

- Validate nested domains and ownership in the `architecture-governance` 1.1.0
  register checker and keep sensitive input out of syntax diagnostics.
- Enforce the raw endpoint limit during snapshot capture in `distributed-systems`
  2.1.0. Cover delayed replays, stream recovery and durable repair after failed
  saga compensation.

## [2.0.0] — 2026-12-16

### Breaking changes

- Consolidate the 305 catalog packages into 15 installable families. Former standalone
  names that moved into guides no longer resolve as install targets. For example,
  install `java-language` for Java API design and `jvm-memory-gc` for GC tuning.
  See the [family inventory](https://github.com/robsonkades/agent-skills/blob/v2.0.0/docs/skills-evolution-inventory.md)
  for the migration guides.
- Update installation scripts and dependent manifests before retiring old packages.
  Preserve local edits and keep a matching registry revision for older lockfiles.
  Preview the new names with `--dry-run` in the original scope and verify the resulting
  lockfile before removing superseded installations.

### Changed

- Route each family through one entrypoint with local topic guides and examples.
  Keep companion suggestions optional and resolve direct suggestions once when
  `--with-suggests` is requested.
- Clarify Java API compatibility, distinguish wrong argument types from reversed
  account roles and check malformed UTF-16 in the synthetic password migration.
  Strengthen the DDD media event tests and document aggregate consistency decisions.
- Report all selected dependents in the resolver even when a dependency was
  selected before another consumer introduced a constraint.

### Added

- Add an explicit, pinned `nested-userns-v1` syscall profile for Linux amd64 evaluation
  containers. Qualify the real Codex standalone command while preserving outer mounts,
  resource limits and cleanup; record the increased kernel exposure and adversarial checks.
  Reject altered effective profiles and keep daemon-default failure without automatic fallback.
- Add `evals qualify` for standalone native sandbox qualification with no model or task
  dispatch. Record hashed evidence in a separate versioned report; preserve unavailable
  environments and cleanup failures without producing a task observation.
- Add versioned evaluation cases, fresh actor-input snapshots and offline artifact
  assessment through `npm run evals`. Preserve hashes, imported evidence and unavailable
  telemetry; keep behavioral outcomes distinct from artifact checks.
- Import two historical capacity-planning requests as regression inputs without prior
  answers, with calibrated objective checks and separate evaluator criteria.
- Add an offline container process executor with immutable image selection, temporary
  installer roots, effective-configuration and cgroup probes, bounded capture and owned
  cleanup. Fail closed when runtime guarantees are unavailable. Synthetic container
  calibration passed both adapter layouts; native provider/model integration remains unfinished.
- Record semantic reviews against exact assessment/artifact/rubric hashes and quoted
  evidence. Preserve prior assessments, objective failures and unavailable execution.
- Freeze required evaluation dependencies with the production resolver, exact versions,
  hashes and installation order. Install only captured bytes; reject incomplete or altered
  graphs and keep legacy assessments readable without allowing legacy actor execution.
- Interpret explicitly selected Codex 0.172.0 app-server journals in the owning adapter.
  Preserve failed tool results, correlate fresh-thread lifecycles and read cumulative usage
  without double counting. Recheck hashes and usage during assessment; provide offline trace
  inspection while keeping activation, producer trust and live budget enforcement unverified.
- Add an opt-in supervisor-owned Codex 0.172.0 stdio bridge with a fresh single API turn,
  pinned client/model, refusal of server callbacks, bounded duplex capture and termination
  at the reported token threshold. Preserve original bytes and failure/cleanup evidence;
  actual native trials and strict provider-spend/model-turn enforcement remain unverified.

### Fixed

- Preserve the input line in G1 log diagnostics on macOS when awk leaves the
  standard input filename empty, including unfinished records at end of input.
- Require a bounded native sandbox command probe before dispatching an evaluation task.
  Preserve namespace/permission failures as unavailable environments with separate raw
  captures; do not count them as failed skill trials or start model turns after a failed probe.
- Give the adapter-derived temporary configuration parent actor-owned storage while
  preserving readonly skill mounts. Probe state writes and rejected payload writes before
  client startup; retain a real incomplete Codex startup journal as a replay regression.
- Diagnose metadata that adapter projections would discard before installation. Reject
  unsupported execution fields and Codex sidecar capabilities; warn about descriptive
  omissions and regenerated presentation. Cover actual installed files and unchanged
  payloads/receipts after rejected reinstalls, and document versioned capability evidence.
- Check skill-version immutability against an independent PR, pre-push or preceding-release
  registry in CI and release verification. Support explicit Git/file baselines, identify
  the comparison source, and fail on missing or unusable baselines instead of skipping.
- Validate every catalog package with strict loader diagnostics and the registered
  adapters before checking or generating the registry. Keep warnings distinct,
  aggregate package failures, and reject linked package entries and empty catalogs.
- Add `npm run catalog:check` for configuration-free catalog validation without
  generating the index; preserve existing validation and security exit codes.
- Replace synthetic audit quality scores and inferred improvements with source
  observations and explicit unmeasured evaluation status. Retain the legacy
  `SKILL-SCORES.md` filename so regeneration replaces old scorecards, and remove
  the synthetic score fields from the command's JSON summary.
- Compare audit changes with the resolved HEAD commit, including staged changes;
  exclude ignored local artifacts from source counts and report missing taxonomy
  entries as uncategorized instead of aborting the inventory.

## [1.13.1] — 2026-10-27

### Fixed

- Correct guidance in 133 skills after reviewing all 305 catalog packages. Preserve
  the 172 packages without supported defects, and update changed skill versions and
  registry integrity hashes.
- Clarify cancellation and admission-permit ownership, version-specific JVM and
  structured-concurrency behavior, cache configuration, autoscaling signals, and
  circuit-breaker recovery thresholds.
- Correct Spring token-binding and caller-identity guidance, HTTP client cookie
  ownership, transaction-event recovery, and Flink checkpoint restore conditions.
- Tighten diagnostic evidence, example prerequisites and evaluation reporting so
  source review, executed checks and unsupported conclusions remain distinct.

## [1.13.0] — 2026-10-19

### Added

- Package complete reference classes for DDD domain and application implementation,
  including Entity, AggregateRoot, Identifier, ValueObject, UseCase, NullaryUseCase
  and UnitUseCase, with source indexes and executable examples.
- Include the complete current Customer OpenAPI reference: 41 production Java files,
  seven test classes, build configuration and source provenance. Document all six
  operations, 19 schemas, eight filter variants and the conditional error catalog.

### Changed

- Align seven DDD domain skills with the designated domain reference, including
  aggregate organization, identifiers, Gateways, validation, exceptions and events.
- Align application organization and use-case skills with the designated application
  reference, preserving command/output records, orchestration and Mockito tests.
- Require descriptive DisplayName annotations on unit tests. Keep domain tests free
  of mocks and use fixed past timestamps for deterministic update checks.
- Replace generic Spring web examples with the Customer pattern: API interfaces,
  concrete controllers, separate request/PATCH/response DTOs, composed annotations,
  named examples, customizers and scoped/global/servlet error handling.
- Bump revised skill versions and regenerate registry integrity hashes. Preserve
  explicit verification limits, including unavailable Swagger UI browser interaction.
- Normalize copied DDD assets to repository-standard LF line endings so the
  validated integrity hashes remain valid after checkout on every platform.

## [1.12.0] — 2026-10-16

### Added

- Record the review of all 305 catalog skills across five waves, with source research,
  technical checks, review findings and explicit evidence limits.
- Add six comparative pilots covering debugging, the Java memory model, Spring
  transactions, SQL queries, retry behavior and architecture trade-offs. Preserve
  evaluation inputs, outputs and grading evidence. These pilots did not demonstrate
  a general improvement from loading the skills; their reports distinguish observed
  results from technical corrections and untested claims.

### Changed

- Refine skill guidance on contextual discovery, version-dependent behavior,
  specialist boundaries, decision criteria and proportionate validation. Bump changed
  skill versions and regenerate their registry integrity hashes.
- Preserve the original bytes of archived validation captures so Git line-ending
  conversion does not invalidate their recorded hashes.

### Fixed

- Preserve server-advised delay and outcome uncertainty in the retry example,
  including when replay is permitted.
- Qualify double-checked locking guidance and distinguish distributed teaching
  examples, private evaluation criteria and procedurally restricted resource access.

## [1.11.2] — 2026-10-02

### Changed

- Update Commander to 15.0.0 and YAML to 2.9.1 while retaining Node 22.18 support.
- Update ESLint and its recommended configuration to v10, typescript-eslint to
  8.71.0, Prettier to 3.9.9, and Node 22 type definitions to 22.20.5. Keep
  TypeScript on 5.9.3 for compatibility with the lint toolchain.

### Fixed

- Refresh the dependency lockfile to eliminate the reported brace-expansion and
  js-yaml vulnerabilities in development dependencies.

## [1.11.1] — 2026-09-30

### Fixed

- Compare canonical filesystem destinations in the suggestion-update integration test.
  On macOS, `/var` and `/private/var` can name the same temporary project directory;
  different path spellings no longer fail release verification. Retain checks for an
  absolute destination, package identity, provenance and dependency receipts.
- Exercise the same update through a directory symlink or Windows junction in an
  isolated fixture, preserving cross-platform coverage without changing install paths.

## [1.11.0] — 2026-09-30

### Added

- `--with-suggests` for installation and explicitly named updates: include direct
  suggestions of the requested skills together with their dependencies, without
  recursively following suggestions. Preserve selected root versions and registries,
  project version pins, and the update policy for installed companions.
- Eighteen skills for Java DDD, Spring clean and hexagonal architecture, and
  microservices design and delivery, bringing the catalog to 305 skills. DDD coverage
  includes aggregates, value objects, use cases, domain services, repositories,
  domain events and testing.
- Application and isolated CLI tests for suggestion resolution, provenance, dry-run,
  version conflicts, destination selection, integrity and locally modified files.
  Added review reports and executable Java examples with explicit evidence limits.

### Changed

- Reviewed pending skills and the catalog's dependency and suggestion relationships;
  corrected required specialist links, removed unsupported suggestions, and regenerated
  package versions and integrity hashes.
- Aligned DDD and Spring architecture guidance with the corrected reference project,
  preserving its naming and package conventions while distinguishing historical
  framework choices from the maintained examples.
- Clarified transaction outcomes, persistence contracts, immutable snapshots, resource
  ownership, service identity, query checkpoints and progressive-delivery evidence.

### Fixed

- Report update additions even when the requested version stays the same or an
  existing skill is installed into another agent. Text and additive JSON fields expose
  suggestion origins, actual destinations and skipped packages.
- Reject unnamed updates with `--with-suggests` and the incompatible `--no-deps`
  combination with actionable usage errors. Notification updates retain their
  explicitly approved package set.

## [1.10.0] — 2026-09-29

### Changed

- Reviewed all eight Spring skills around contextual discovery, technical decisions,
  proportionate implementation, consumer and operational documentation, and explicit
  evidence limits. Preserved specialist boundaries and existing project conventions.
- Strengthened maintained-service delivery, effective use-case transactions, database
  invariants, contextual exceptions, typed HTTP responses and managed integrations.
- Made OpenAPI, springdoc, REST Docs and documentation publication choices depend on
  consumer requirements; distinguish gateway quotas from concurrency controls and
  full-context MockMvc tests from real servlet-container behavior.
- Clarified trusted gateway identity, security context across executor tasks, remote
  replay contracts, historical event payloads, recovery and telemetry ownership.

### Fixed

- Reject invalid JSON scalar coercion in the web fixture without truncating fractional
  integers or accepting numbers as textual identifiers; retain valid integral decimals.
- Preserve atomic SKU updates while allowing concurrent reads in the fixture store;
  add contextual persistence failures and transaction-completion rollback checks.
- Distinguish feature activation from malformed-property validation, read-only intent
  from a consistent database snapshot, and tracing from durable business audit records.

### Added

- Review evidence with an eight-pillar matrix per Spring skill, source hashes and nine
  executed agent-response evaluations. The web comparison showed adequate decisions
  in both arms, without establishing a general comparative improvement.
- Explicit verification boundaries: fixture checks and proposed agent solutions do
  not establish real-database, gateway, collector or production recovery guarantees.

## [1.9.0] — 2026-09-28

### Added

- Four Spring Boot specialist skills: `spring-http-clients`, `spring-boot-testing`,
  `spring-transactions-and-events`, and `spring-boot-observability`, bringing the
  catalog to 287 skills.
- Focused decisions for managed HTTP clients, test boundaries, transaction-bound
  events, durable publication and observability, with version-matched official
  Spring Boot, Spring Data JPA and Spring Security references.

### Changed

- Reviewed nine Spring-related packages and simplified their resources around
  native framework facilities and existing application code. Removed artificial
  migration, Outbox, security, client and event scaffolding; retained useful JPA,
  HTTP, testing and trace-propagation examples.
- Preserved conditional guidance for concurrency, response limits, token trust,
  callback phases, recovery and mixed-version database rollouts. Examples now
  state when additional mechanisms and real-engine checks are necessary.
- Recorded 39 passing Java tests, 13 focused security cases and six detected
  mutations. Real PostgreSQL/SQL Server and production recovery remain unexecuted.
- Recorded 22 bounded agent responses without claiming a general comparative
  improvement; an explicit WebFlux handoff remains an observed response omission.
- Excluded Java `target/` output and `.class` files from Git tracking.

## [1.8.0] — 2026-09-27

### Added

- Three specialist skills for Spring Boot 4.x and Java 25: `spring-boot`,
  `spring-boot-web`, and `spring-boot-jpa`, bringing the catalog to 283 skills.
- Context-sensitive bean composition, configuration and lifecycle guidance; complete
  springdoc/OpenAPI contracts with optional fields, collections and shared application
  errors; entity mapping, identity, fetching, transaction and pool decisions.
- Runnable Java 25 fixtures with 34 passing contract tests, plus executed Swagger UI,
  JSON Schema and Unicode boundary checks. Real SQL Server/PostgreSQL probes remain
  explicitly unexecuted.
- Creation and evaluation evidence distinguishing runtime results from six bounded
  agent responses; no comparative behavioral advantage over controls is claimed.

## [1.7.1] — 2026-09-27

### Fixed

- Completed the review of all 280 skills: corrected 263 packages and retained 17
  without changes, preserving useful examples and technology baselines.
- Corrected API, concurrency, resource-lifecycle, persistence and runtime guidance,
  including shared timeout ownership, legacy-locking pinning and message framing.
- Clarified specialist responsibilities, evidence requirements, conditional decisions
  and optional handoffs; regenerated catalog versions and integrity hashes.
- Recorded technical checks, per-skill limitations and 18 bounded agent responses.
  The nine resumed original/revised/no-skill runs showed no comparative advantage
  under their predefined criteria; example tests and walkthroughs remain distinct.

## [1.7.0] — 2026-09-22

### Added

- Five specialist skills: `java-date-and-time`, `online-database-schema-migrations`,
  `spring-security-for-apis`, `change-data-capture-operations`, and
  `java-build-and-dependencies`, bringing the catalog to 280 skills.
- Executable temporal and Spring Security examples, with 18 temporal checks and 27
  security cases, including signed hostile tokens through the real decoder.
- Per-skill review evidence and five independent response evaluations for the additions,
  with explicit limits for unexecuted database, connector and Gradle integration.

### Changed

- Completed a further review of the 275 existing skills: 264 packages updated and 11
  retained, preserving useful guidance and distinguishing example tests from agent evaluations.
- Updated cross-skill handoffs for API security and relational schema rollouts, and
  regenerated catalog versions and integrity hashes.

### Fixed

- Corrected version-sensitive Java/JVM, concurrency, persistence and distributed-system
  guidance, including evidence requirements, failure recovery and compatibility boundaries.

## [1.6.0] — 2026-09-11

### Added

- Interactive CLI and skill update notifications with update, reminder and skip choices,
  registry-aware version selection, and explicit approval for major skill upgrades.
- CLI self-update for identified npm installations, with instructions for other installation
  methods and opt-outs for automated or non-interactive use.
- Permanent registry-builder tests for single-word skill references and documented routing
  exceptions.

### Changed

- Reviewed and revised all 275 skills, with individual version bumps, updated dependencies
  and suggestions, corrected references, and regenerated registry integrity hashes.
- Recorded per-skill evidence and 2,438 graded responses, preserving partial results and
  distinguishing example checks from agent behavior and comparative improvement claims.

### Fixed

- Registry validation now detects undeclared single-word catalog references in routing tables
  and prose, while preserving depth-ladder and reverse-dependency exceptions.
- Corrected version-sensitive API and JVM guidance, concurrency and resource lifecycles,
  diagnostic failure handling, measurement assumptions, and skill evaluation boundaries.

## [1.5.1] — 2026-09-05

### Fixed

- Reviewed the 275-skill catalog and corrected version-sensitive Java/JVM guidance,
  concurrency and resource-lifecycle contracts, database behavior, distributed-system
  failure handling, and performance measurement assumptions.
- Clarified evidence requirements, scope boundaries, reference routing and validation
  limits; distinguish tested examples from unexecuted agent evaluations.
- Updated skill versions, declared missing cross-skill dependencies and suggestions,
  and regenerated registry integrity hashes for the revised packages.

## [1.5.0] — 2026-09-04

### Added

- Seven Level-4 performance-engineering skills covering gRPC/HTTP2/service-mesh paths, JVM ML
  inference, Kafka Streams and Flink runtime operation, low-jitter JVM systems, performance
  engineering programs, incident response, and evidence-safe Project Valhalla evaluation.
- Cloud instance-selection and Kubernetes scaling-control guidance for capacity plans, including
  sustained-versus-burst limits, interruptible capacity, HPA/VPA/in-place resize boundaries and
  JVM startup ergonomics.

### Changed

- Capacity planning now routes platform-specific provisioning decisions through dedicated
  references and distinguishes calculating required capacity from choosing the control that
  applies it.
- The registry now publishes 275 skills.

## [1.4.0] — 2026-09-03

### Added

- **Seven database-engineering skills** for evidence-first database performance routing, index
  design, bulk loading, engine selection and migration, plus dedicated PostgreSQL, MySQL/InnoDB
  and SQL Server diagnostics.
- **Collaborative Product Feature and Tech Feature definition**, with adaptive questioning,
  explicit Product Definition and Engineering Analysis stages, accountable decision roles and
  revision-aware handoffs into the feature-engineering lifecycle.
- `feature-contract-definition` for owned API, event, data, security and operational contracts,
  including compatibility and evolution rules.
- `feature-feasibility-experiment` for bounded PoCs and experiments with hypotheses, thresholds,
  evidence and explicit supported, refuted or inconclusive outcomes.

### Changed

- The feature-engineering suite now uses shared traceable artefact identifiers, adaptive depth and
  persistence, focused feedback loops, accepted-gap governance and normalized readiness outcomes.
- Feature decomposition now distinguishes independently valuable Product or Tech Features from
  supporting implementation resources; planning references accepted business and technical
  criteria instead of silently authoring them.
- Java performance triage now routes database symptoms through the database-performance hub and
  its engine-specific specialists.

### Fixed

- Shortened Codex display titles that exceeded the interface limit while preserving the full skill
  names and routing semantics.

## [1.3.0] — 2026-09-03

### Added

- **Fourteen feature-engineering skills** covering discovery, requirements, context, scope,
  architecture impact, solution and decision analysis, risk, decomposition, implementation
  planning, execution, progress tracking and readiness review. The `feature-engineering` skill
  routes the complete workflow while each specialist owns one mutually exclusive decision surface.
- **A complete marketplace audit system** under `docs/audit/`, including the 258-skill inventory,
  per-skill before/after scorecards, all thirteen category reviews, a cross-skill knowledge graph,
  remaining-gap analysis and an evidence-oriented final report.
- `npm run audit:build` to regenerate inventory and scorecard reports, plus
  `npm run skills:sync-versions` to detect and repair version drift in `SKILLS.md`.
- `AGENTS.md` with repository-specific guidance for Codex contributors.

### Changed

- **All 258 skills were reviewed against a Staff/Principal engineering rubric.** 231 packages
  received material improvements to decision criteria, internals, trade-offs, failure modes,
  production diagnostics, modern Java version boundaries, validation and authoritative references;
  the remaining 27 were explicitly reviewed and retained.
- Registry relationships now represent every strong routing-table target and relevant prose
  cross-reference found by the audit. Registry diagnostics report the complete missing-reference
  set instead of truncating it.
- `SKILLS.md` version headings are synchronized with the package manifests.

### Fixed

- CLI agent-detection tests now isolate `PATH` completely on Windows, preventing an installed
  `codex.CMD` or `claude.CMD` from leaking into supposedly hermetic test cases.
- Duplicate headings and broken or missing Markdown cross-references found during the audit were
  corrected across the marketplace.

## [1.2.0] — 2026-08-28

### Added

- **`suggests` in `skill.yaml`** — a list of bare skill names, deliberately without version
  ranges. A skill names other skills constantly ("`retries-and-backoff` owns the mechanism", a
  depth ladder, a "see this first"), and none of it was declared anywhere, so a reader arriving
  without those skills hit names that went nowhere. Nothing resolves a suggestion and nothing
  installs from it; a range would be a constraint no gate checks, and this format does not carry
  claims it cannot back. Additive under `schemaVersion: 1`.
- **`agent-skills info` lists suggestions**, under `Suggests`, marked as not installed with the
  skill — which is what makes the pointer actionable rather than a dead end.
- **Two gates in `npm run registry:build`**, covering the direction the existing ones do not.
  Those all ask whether a *declared* dependency is real; these ask whether a *named* skill is
  declared. A routing-table row must be a dependency, because the table promises an owner;
  anything else must be at least a suggestion. The exception is computed rather than waived: a
  routing row whose target already reaches back through declared dependencies cannot become one
  without closing a cycle, and `suggests` is then the honest record.

### Changed

- **A hub now declares the specialists its routing table names, and they no longer declare it.**
  Both directions cannot hold, because `dependencies` must stay acyclic. The hub's direction
  wins: a hub without its targets is broken, while a specialist reached directly does not need
  the overview it was chosen out of. This drops 28 back-edges — chiefly every `gof-*` skill's
  declaration of `gof-pattern-thinking`. Installing a specialist alone no longer brings its hub.
- **234 routing targets became dependencies and 908 references became suggestions**, across 132
  of the 244 published skills, each with its version moved. `java-performance` declared three
  dependencies while its routing table named twenty-nine; installing it now brings 62 skills
  rather than 8, and no row in its table points at something that will be absent.

### Notes

- A CLI from the 1.0.x line reports `suggests` as an unknown field: a warning on `install`, an
  error under `validate --strict` and `publish`. That is the forward-compatibility path this
  format documents and the package still installs, but 130 published skills now carry the field,
  so the warning is new and common. Upgrading the CLI removes it.

## [1.1.0] — 2026-08-28

Bumped in `package.json` at the time but never tagged, so it reaches npm as part of 1.2.0.

### Added

- **The 244-skill catalogue**, replacing the three skills the first release published.
- **A warning when a `SKILL.md` description disagrees with its manifest.** Only the manifest
  description ships — adapters project it into the installed entrypoint and the registry index
  carries the same value — so a drifted frontmatter description is text no agent will ever read.
  A warning rather than an error, so no previously valid package becomes uninstallable.
- **Three gates in `npm run registry:build`**, the only place that sees every package at once:
  declared dependency ranges must resolve against the versions the index publishes, `SKILL.md`
  descriptions must equal their manifest's, and a package whose contents changed while its
  version stood still is refused. `validate` sees one package at a time and cannot do any of it;
  four skills had been uninstallable without a check going red.
- `npm run check:versions`, wired into `npm run verify` between `registry:check` and the tests.
- Audit documentation under `docs/audit/`, and `SKILLS.md` as the catalogue index.

## [1.0.0] — 2026-08-23
First release.

### Added

**Skill package format (`schemaVersion: 1`)**

- `SKILL.md` with YAML frontmatter as the agent-facing entrypoint, plus `skill.yaml` as the
  machine-readable packaging manifest.
- Semantic versioning, dependencies and optional dependencies, agent compatibility
  declarations, SPDX licence, authors, repository, homepage, keywords, capability tags and
  content integrity.
- `agentOverrides`, a narrow escape hatch for presentation-only per-agent metadata, with keys
  allowlisted by the consuming adapter.

**Agents**

- Claude Code adapter — `$CLAUDE_CONFIG_DIR/skills` globally, `.claude/skills` per project.
- Codex adapter — `$CODEX_HOME/skills` globally, `.agents/skills` per project, with a
  synthesised `agents/openai.yaml` and `metadata.short-description`.
- Evidence-based detection that distinguishes strong signals (config directory, executable on
  `PATH`) from weak ones (a project directory alone).

**Registries**

- Local, git and HTTPS registry drivers behind one interface.
- Precedence-aware federation: the first registry publishing a name owns it, which closes the
  dependency-confusion class of attack.
- `agent-skills registry add|remove|list`, with `--first` to control precedence.

**Installation**

- Atomic install: stage, validate, commit by rename, roll back on failure.
- Install receipts recording every file written and its hash, so uninstall never deletes a
  file the tool did not install or one you edited.
- Project-scope `skills.lock` for reproducible installs, with integrity verification.
- Dependency resolution with semver constraints, conflict detection, cycle detection and
  deterministic output.

**Security**

- Path-safety rules shared by validation and extraction: traversal, absolute paths, UNC paths,
  drive letters, alternate data streams, Windows reserved names, trailing dot/space filenames
  and control characters, all rejected on every platform.
- Symlinks and hardlinks refused in packages.
- Archive limits on entry count, entry size, total size and compression ratio.
- HTTPS enforced for remote registries outside loopback.
- `scripts/` shipped as data and never executed.

**CLI**

- `install`, `uninstall`, `update`, `list`, `search`, `info`, `validate`, `create`, `publish`,
  `doctor`, `agents`, `registry`.
- `--agent` (repeatable, or `all`), `--global` / `--project`, `--registry`, `--dry-run`,
  `--force`, `--json`, `--verbose`, `--quiet`, `--no-color`.
- Stable `ASK_*` error codes and distinct exit codes for usage, validation, resolution and
  security failures.

**Skills published in this repository**

- `java-performance@1.0.0`
- `java-clean-code@1.1.0`
- `jvm-gc-tuning@1.0.0`

### Notes

- Codex's global skill location is `$CODEX_HOME/skills` (default `~/.codex/skills`), verified
  against the Codex binary rather than assumed. It is overridable in config.
- Package signing is not implemented. Integrity proves a payload matches what the registry
  served, not who authored it.

### Also shipped in 1.0.0, documented late

These entries sat under `[Unreleased]` until the 1.2.0 release, but the code at tag `v1.0.0`
already carried every one of them.

### Added

- **`kind` in `skill.yaml`** — `skill` (the default, and what every existing package is) or
  `command`. A command package uses `COMMAND.md` as its entrypoint; everything else about the
  format is unchanged. Additive under `schemaVersion: 1`.
- **Claude Code commands** install to `$CLAUDE_CONFIG_DIR/commands/<name>.md` globally and
  `<project>/.claude/commands/<name>.md` per project. The adapter projects `description` plus
  `argument-hint`, `allowed-tools` and `model`; the file name is the command name, so `name`
  is dropped on projection.
- **Single-file installs** in `AtomicInstaller`: a package can now be one file instead of a
  directory, committed by the same staging-and-rename path, with the same receipt, drift
  detection and refusal to overwrite what the tool does not own.
- `agent-skills create <name> --kind command` scaffolds a command package.
- **Workflow packages** (`kind: workflow`), installed to `$CLAUDE_CONFIG_DIR/workflows/<name>.js`
  and `<project>/.claude/workflows/<name>.js`. The script is copied verbatim: Claude Code
  compiles it, so nothing is projected or reformatted.
- **`export const meta` is read statically** for workflow packages, by a literal parser
  (`core/domain/js-literal.ts`) that never executes the script. `parseEntrypoint` normalises it
  into the same `SkillDocument` a Markdown entrypoint produces, so identity, validation, search
  and `info` treat every kind alike. Claude Code's own rules — `meta` first, pure literal — are
  enforced here so a package that validates is one the agent can compile.
- **Workflow validation** in the Claude Code adapter: the determinism rules
  (`Date.now()`/`Math.random()`/`new Date()` are unavailable), disallowed control characters, and
  the shape of `meta.phases`. What used to fail at run time now fails at `publish`.
- `agent-skills create <name> --kind workflow` scaffolds a runnable skeleton.

### Changed

- **`AgentAdapter.skillRoot(scope, ctx)` is now `locationFor(kind, scope, ctx)`**, returning
  `{ root, shape, extension }` or `undefined` when the agent has no such kind. Out-of-tree
  adapters must be updated; see [the adapter guide](https://github.com/robsonkades/agent-skills/blob/main/CONTRIBUTING.md#adding-an-adapter).
- **`AgentLayout` no longer carries `directoryName`.** The installer names the installed
  package after the manifest, for both entry shapes.
- `AgentTarget` gained `kind`, `shape` and `extension`. `list`, `uninstall` and `doctor`
  now visit every kind an agent supports; `install` writes only into the kind of the package.
- `agents.<id>.globalRoot` / `projectRoot` in config name the **skills** root; other kinds
  keep the agent's own convention rather than being redirected into it.

### Notes

- Codex declares no location for commands. Its custom-prompt directory has not been verified
  against the binary the way `$CODEX_HOME/skills` was, and installing a command there is
  reported as skipped rather than written to a guessed path.

[Unreleased]: https://github.com/robsonkades/agent-skills/compare/v2.6.0...HEAD
[2.6.0]: https://github.com/robsonkades/agent-skills/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/robsonkades/agent-skills/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/robsonkades/agent-skills/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/robsonkades/agent-skills/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/robsonkades/agent-skills/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/robsonkades/agent-skills/compare/v2.0.0...v2.1.0
[1.11.1]: https://github.com/robsonkades/agent-skills/compare/v1.11.0...v1.11.1
[1.11.0]: https://github.com/robsonkades/agent-skills/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/robsonkades/agent-skills/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/robsonkades/agent-skills/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/robsonkades/agent-skills/compare/v1.7.1...v1.8.0
[1.7.1]: https://github.com/robsonkades/agent-skills/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/robsonkades/agent-skills/compare/v1.6.0...v1.7.0
[1.2.0]: https://github.com/robsonkades/agent-skills/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/robsonkades/agent-skills/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/robsonkades/agent-skills/releases/tag/v1.0.0
