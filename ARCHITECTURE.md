# Architecture

## 1. What varies across agents

A single package can become a directory with generated metadata, a Markdown file or a
JavaScript file. Each agent has its own discovery rules and installation roots. Adapters
describe those differences. The resolver and installer share the rules for versions,
integrity, ownership and replacement across all targets.

See [Design](DESIGN.md) for the package, index and lockfile contracts.

## 2. Dependency rule

The CLI assembles the application in [container.ts](packages/cli/src/container.ts).
It supplies implementations of the [ports](packages/core/src/ports) that core services
use. The registry, installer, Node infrastructure and adapters each depend on core.
They have no workspace dependencies on each other.

```mermaid
flowchart TD
  cli --> core
  cli --> registry
  cli --> installer
  cli --> nodeRuntime["node"]
  cli --> claude["adapter-claude"]
  cli --> codex["adapter-codex"]
  registry --> core
  installer --> core
  nodeRuntime --> core
  claude --> core
  codex --> core
```

The arrows indicate imports between workspace packages. The
[boundary checker](scripts/check-boundaries.mjs) also restricts built-ins and
third-party dependencies. Core can use `semver` and `yaml`, but no Node built-ins.
Its [path helpers](packages/core/src/domain/posix-path.ts) keep package paths portable.
Adapters can use `node:path` for native paths. The Codex adapter also uses `yaml`.

## 3. Packages

| Workspace                                 | Responsibility                                                                |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| [core](packages/core)                     | Package model, validation, resolution, application services and ports         |
| [node](packages/node)                     | Filesystem, network, processes, archives, user configuration and terminal I/O |
| [registry](packages/registry)             | Local, Git and HTTP drivers and ordered lookup across registries              |
| [installer](packages/installer)           | Archive checks, staging, replacement, receipts and removal                    |
| [adapter-claude](packages/adapter-claude) | Claude Code detection and layouts for all three kinds                         |
| [adapter-codex](packages/adapter-codex)   | Codex detection, skill layout and generated presentation metadata             |
| [cli](packages/cli)                       | Command parsing, rendering and composition for `@jvm-expert/agent-skills`     |

This split lets an adapter depend on the core contract without bringing in Commander,
archive handling or registry drivers. All seven packages share a release version.

## 4. Ports

### 4.1 AgentAdapter

[AgentAdapter](packages/core/src/ports/agent-adapter.ts) separates detection, location,
projection and validation. Only detection needs access to the environment, filesystem
and commands. `locationFor` returns a root, shape and extension, or `undefined` for
an unsupported kind. `layoutFor` returns a plan of inline bytes and file copies.
`validate` reports agent-specific issues and `overrideKeys` limits presentation overrides.

Only `AtomicInstaller` writes the plan to an agent directory. An adapter can therefore
be tested with in-memory packages and fake detection evidence. New adapters need
[explicit registration](CONTRIBUTING.md#adding-an-adapter).

### 4.2 Registries and infrastructure

The [registry ports](packages/core/src/ports/skill-registry.ts) separate a single
source from a federation. The [resolution source](packages/core/src/application/resolution-source.ts)
translates an unqualified name or explicit registry into version and manifest lookups.

Node implements the [infrastructure ports](packages/core/src/ports/infrastructure.ts)
and [update ports](packages/core/src/ports/updates.ts). The CLI decides when to offer
interactive notices. `CheckUpdates` selects releases and `ApplySkillUpdates` sends
approved skill changes through the normal installation path.

## 5. Installation lifecycle

[InstallSkills](packages/core/src/application/install-skills.ts) coordinates the work.
[UpdateSkills](packages/core/src/application/update-skills.ts) derives version ranges
from managed installations and calls the same service.

1. Select agents and scope. Read `skills.lock` for project installs.
2. Resolve requested names, any selected suggestions and dependencies. Process
   dependencies before their dependents.
3. For each package, fetch its contents and compare the digest with the index when
   supplied and with any lock entry for the same version. Validate the package.
4. Skip incompatible targets with a warning. For each supported target, project the
   layout, check the destination and plan the files. Dry runs stop here for that target.
5. [AtomicInstaller](packages/installer/src/atomic-installer.ts) stages files under
   the target root. It moves an existing destination aside, renames the staged entry
   into place and attempts to restore the old entry if that rename fails.
6. Write `.agent-skills/receipts/<name>.json` under the target root. Directory installs
   also include a copy at `<name>/.agent-skills/receipt.json`. After processing the
   plan, a project install with results writes the updated lockfile.

The commit boundary is one package at one target. An interruption between renames,
a failed receipt or lockfile write, or a later package failure can require inspection.
Earlier successful replacements remain in place. Use `agent-skills list` and
`agent-skills doctor` to inspect the result before retrying.

## 6. Multi-registry precedence

The first registry that successfully reports a name supplies its candidate versions.
A higher version elsewhere cannot win that lookup. A failed lookup can let a later
registry answer. Use a qualified name or `--registry` when the source matters.
The [registry protocol](registry/README.md) covers caching, outages and pins.

## 7. Security model

The [shared path rules](packages/core/src/domain/path-safety.ts) apply across
package validation and archive extraction. The archive reader and extractor limit
untrusted data before staging. Receipts track the installed files separately from
the neutral package hash. See [security controls and limits](SECURITY.md).

## 8. Format versioning

Manifests and indexes use `schemaVersion`. Lockfiles use `lockfileVersion` and
receipts use `receiptVersion`. Keep additive fields optional. A breaking format
change requires a new version and a compatibility decision for existing readers.

## 9. Verification

Use [core test doubles](packages/core/src/testing) for domain logic, isolated real
directories for installation tests and the [CLI helper](packages/cli/test/cli.test.ts)
for end-to-end behavior. [Security fixtures](packages/installer/test/security.test.ts)
exercise hostile input. See [contributor checks](CONTRIBUTING.md#tests).

The [evaluation tools](scripts/evaluation/README.md) live outside the published packages.
They reuse validation, resolution and installation with isolated roots. Native trace
interpretation lives in the adapter. Runtime qualification and task results are
separate evidence.
