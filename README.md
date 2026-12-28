# agent-skills

Install and update versioned skills for **Claude Code** and **Codex**. The CLI
checks package integrity, writes each agent's layout and records project versions
in `skills.lock`.

[Skill catalog](SKILLS.md) · [CLI reference](packages/cli/README.md) · [Releases](https://github.com/robsonkades/agent-skills/releases) · [Migração em português](SKILLS.md#migração)

## Choose a skill

Each of the five skills works on its own. Choose by the decision you need to make.

| Package                                        | Example request                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [`architecture`](skills/architecture/SKILL.md) | Should we split this service? Check ownership, event delivery and recovery after a failed write.       |
| [`database`](skills/database/SKILL.md)         | Explain a slow PostgreSQL query and decide whether the read benefit justifies a new index.             |
| [`development`](skills/development/SKILL.md)   | Review a pull request, plan a rollback or evaluate whether an agent skill selects the right procedure. |
| [`java`](skills/java/SKILL.md)                 | Diagnose a JVM memory spike, a virtual thread bottleneck or a flaky Testcontainers test.               |
| [`spring-boot`](skills/spring-boot/SKILL.md)   | Trace a Spring Boot 4 transaction through a proxy or verify an MVC endpoint and its OpenAPI contract.  |

**Upgrading from the 16-skill catalog?** Search for the former name and install
its replacement once. For example, `java-performance` and `jvm-memory-gc` both
map to `java`. [Check the migration table before removing old installs](SKILLS.md#migrating-from-an-older-catalog).

## Install your first skill

Use Node.js **22.18.0 or newer**, npm and Git. The default registry is this Git
repository. Run the examples inside the project where you want the skill.

If you already have the CLI installed, `npx` can reuse that version. To run the
CLI from the five-skill release without changing your global installation, use
`npx @jvm-expert/agent-skills@2.5.0` in place of `npx @jvm-expert/agent-skills`.
Check the selected version with `--version`.

Start with a preview. This example targets Codex and works even if automatic
detection finds no agents.

```bash
npx @jvm-expert/agent-skills install java --project --agent codex --dry-run
```

Check the version, registry and destination. A preview can refresh the registry cache.
It leaves the agent directory and `skills.lock` unchanged.

```bash
npx @jvm-expert/agent-skills install java --project --agent codex
npx @jvm-expert/agent-skills list --project --agent codex
```

Look for `java` under Codex. Check these files in the project root.

```text
.agents/skills/java/SKILL.md
.agents/skills/java/agents/openai.yaml
skills.lock
```

## Choose where to install

| Agent       | Selector         | Project skills    | Global skills by default |
| ----------- | ---------------- | ----------------- | ------------------------ |
| Claude Code | `--agent claude` | `.claude/skills/` | `~/.claude/skills/`      |
| Codex       | `--agent codex`  | `.agents/skills/` | `~/.codex/skills/`       |

Replace `--project` with `--global` to share the skill across repositories.
Omit `--agent` to target detected agents, or use `--agent all` for all enabled adapters.
Run `npx @jvm-expert/agent-skills agents` to inspect detection.

The Claude Code adapter also installs commands and workflows as single files.
See the [adapter capabilities](packages/core/FORMAT.md#projection-contract) for supported metadata.

## Find and maintain skills

Search accepts topics and former names. Use the package name from the result
with `info`, `install` and `update`. To install several skills, list them before
`--agent`. For example, preview Java and Spring Boot for both agents together.

```bash
npx @jvm-expert/agent-skills search java-performance
npx @jvm-expert/agent-skills info java
npx @jvm-expert/agent-skills install java spring-boot --project --agent claude codex --dry-run
```

To change the original Codex installation, preview the update or removal
and review the paths before dropping `--dry-run`.

```bash
npx @jvm-expert/agent-skills update java --project --agent codex --dry-run
npx @jvm-expert/agent-skills uninstall java --project --agent codex --dry-run
```

The npm version identifies the **CLI**. Each **skill** has its own version in
the [catalog](SKILLS.md#packages). Use `npx @jvm-expert/agent-skills --version`
to check the CLI and `list --project` to check installed skills.

For a team project, commit `skills.lock` and document the install command with the
package names and target agents. Teammates can repeat that command while the pinned
versions are available. [Version selection and lockfiles](packages/cli/README.md#versions-and-lockfiles)
explains how to change a pin.

## Documentation

| I want to…                                                  | Read                                                                                                   |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Replace an old name                                         | [Upgrade checklist](SKILLS.md#migrating-from-an-older-catalog) and [topic map](registry/MIGRATIONS.md) |
| Configure agents or automate the CLI                        | [Commands, options and configuration](packages/cli/README.md)                                          |
| Diagnose a failure                                          | [Error and exit codes](packages/cli/ERRORS.md)                                                         |
| Share a package                                             | [Package format](packages/core/FORMAT.md) and [registry protocol](registry/README.md)                  |
| Check what the installer protects or report a vulnerability | [Security policy](SECURITY.md)                                                                         |
| Work on the repository                                      | [Contributor guide](CONTRIBUTING.md), [architecture](ARCHITECTURE.md) and [design](DESIGN.md)          |
| Evaluate a skill                                            | [Evaluation workflow](scripts/evaluation/README.md)                                                    |

[Release history](CHANGELOG.md) · [Apache-2.0](LICENSE)
