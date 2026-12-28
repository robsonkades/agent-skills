# Design

[Architecture](ARCHITECTURE.md) describes ownership and dependencies. This document
explains how package metadata, registry entries, installed files and project pins
relate to one another.

## 1. Agent conventions

The portable unit is a package. The source directory can serve multiple agents,
even when the resulting files differ. The [CLI target table](packages/cli/README.md#targets-and-scope)
gives the paths and the [capability matrix](packages/core/FORMAT.md#projection-contract) distinguishes
what the adapters write from what has been observed in specific clients.

## 2. Runtime

The npm CLI and libraries use Node.js 22.18.0 or newer, ESM and TypeScript. Native
type stripping lets tests import TypeScript sources. Project references build
workspace imports into `dist`. See [development and tests](CONTRIBUTING.md#tests).

## 3. Package format

### 3.1 Layout

`skill.yaml` carries distribution metadata. Each package kind has one agent
entrypoint. Keeping these separate lets versions and dependencies evolve without
adding unsupported frontmatter to installed documents.

### 3.2 Identity

The loader normalizes Markdown frontmatter and literal JavaScript `meta` into a
`SkillDocument`. The validator checks the name, description and optional version
against the manifest. It can inspect a workflow without running it.

### 3.3 Manifest

The [manifest reference](packages/core/FORMAT.md#manifest-fields) defines the supported
fields. The package file list controls the content digest and determines which
resources an adapter can copy. A guide omitted from that list may work in the
checkout and be missing after installation.

### 3.4 Agent overrides

Overrides are presentation metadata. Each adapter declares accepted keys.
For example, the Codex adapter generates `agents/openai.yaml` from its interface
override and defaults. Validation reports unsupported fields before an adapter
can silently discard an execution setting.

### 3.5 Skills

Each installed skill occupies a directory. Adapters can rewrite its entrypoint
and include supporting files. The installer records the hashes of the projected
files, which can differ across agents for the same source package.

### 3.6 Commands and workflows

A single-file target takes one layout entry. The package name determines the
filename. Extra files cannot accompany it. Claude Code commands use projected
Markdown and workflows retain the original script bytes.

## 4. Registry protocol

### 4.1 Index

A [registry index](registry/README.md#the-index-document) lists available
versions explicitly, so search can use names, descriptions and keywords without
loading each package. `info` also requests a manifest. For HTTP sources that can
require downloading the archive.

### 4.2 Drivers

Local and Git drivers read package directories. HTTP sources provide archives.
The same [content digest](packages/core/FORMAT.md#integrity) works across transports
because it covers package paths and bytes, independent of archive metadata.

### 4.3 Precedence

Choose the source for each name before comparing versions. A later registry cannot
win by publishing a higher version while the first source answers for that name.
See [source selection](registry/README.md#precedence-and-conflict-resolution)
for failure handling and explicit overrides.

## 5. Adapter contract

[AgentAdapter](packages/core/src/ports/agent-adapter.ts) is the extension point.
Detection evidence decides automatic selection. The combination of kind, scope and
location context determines a target. Unsupported kinds and excluded agent IDs
produce install warnings. Validation checks all declared compatible adapters, even
when the user selected only one target. See [adding an agent](CONTRIBUTING.md#adding-an-adapter).

## 6. Lock file

Project installs maintain a sorted `skills` mapping in `skills.lock`. Version 1
records `version`, `registry`, `resolved`, `integrity`, `agents` and `dependencies`
per name. The latter maps dependency names to exact versions. Global installs
use receipts without a project lock.

A bare request uses the version pin. A version or range written on that request
takes precedence over the pin. The resolver also uses existing pins for transitive
dependencies. A same-version fetch must match the recorded hash. The CLI still
selects registries and target agents for each invocation. The recorded location
is provenance, and the lockfile does not store package bytes.

This repository's [index builder](scripts/build-registry-index.mjs) publishes one
version per package in each revision. For long-lived pins, retain a registry revision
or mirror serving those versions. See [install examples](packages/cli/README.md#versions-and-lockfiles).

## 7. Dependency resolution

The [resolver](packages/core/src/domain/resolver.ts) collects constraints per name
and revisits choices that no longer satisfy them. It picks the highest eligible
version satisfying all constraints. Deprecated versions require an exact constraint.
An unavailable name or unsatisfied range can be dropped when all constraints on it
are optional. A required conflict or dependency cycle fails resolution.

The solver orders dependencies before their dependents and uses sorted names to
break ties. It does not backtrack through earlier choices to search for another
solution. `--no-deps` bypasses dependency expansion.

With `--with-suggests`, the [second resolution](packages/core/src/application/resolve-suggestions.ts)
fixes the original roots to the registry and version that supplied each suggestion.
Only suggestions from explicitly requested roots become additional requests.
Reciprocal suggestions are valid because they add no dependency edges. A missing
requested suggestion or incompatible range fails the expanded plan.
See [examples and reporting](packages/cli/README.md#direct-suggestions).

## 8. CLI behavior

The [CLI reference](packages/cli/README.md) covers selection, previews and update
notices. The CLI maps domain failures to stable [error and exit codes](packages/cli/ERRORS.md).
A command can also report skipped targets or validation warnings without failing.
Check the per-target results in automation.

## 9. Publishing

[PublishSkill](packages/core/src/application/publish-skill.ts) validates strictly,
checks for duplicate versions when the registry is reachable, looks up required
dependency names and emits an index entry with computed integrity. An older
version or an unreachable collision check can produce a warning.

The repository's [catalog checks](CONTRIBUTING.md#catalog-validation) also verify
dependency ranges, declared references and description agreement. Maintainers
review source and the generated index together.

## 10. Configuration

[FileConfigStore](packages/node/src/config-store.ts) owns defaults, registry order
and agent settings. Configuration and cache are user-specific. A project lockfile
does not reconfigure either. See [configuration examples](packages/cli/README.md#registries-and-configuration).

## 11. Compatibility limits

- Names are flat. `@` and `/` are reserved. Use a registry qualifier for a specific source.
- Agent compatibility is selected by ID. The installer does not enforce `minVersion`.
- Configure `agents.codex.projectRoot` to override the project skills root.
  The global Codex path uses `CODEX_HOME` or its own `globalRoot` override.
