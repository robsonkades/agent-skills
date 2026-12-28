# agent-skills

Install and manage versioned skills for **Claude Code** and **Codex**. Each package
contains instructions and supporting files. The CLI resolves dependencies, checks
package integrity and writes the layout each agent expects.

[Choose a skill](SKILLS.md) · [CLI reference](packages/cli/README.md) · [Author a package](packages/core/FORMAT.md) · [Contribute](CONTRIBUTING.md)

The catalog has five packages. Choose [`architecture`](skills/architecture/SKILL.md)
for design decisions, [`database`](skills/database/SKILL.md) for SQL,
[`development`](skills/development/SKILL.md) for delivery and skill authoring,
[`java`](skills/java/SKILL.md) for Java and the JVM, and
[`spring-boot`](skills/spring-boot/SKILL.md) for Boot 4 services.
[Upgrading from a previous catalog?](SKILLS.md#migrating-from-an-older-catalog)

## Install your first skill

Use Node.js **22.18.0 or newer**, npm and Git. The default registry is this Git
repository. Run the examples inside the project where you want the skill.

Start with a preview. This example targets Codex and works even if automatic
detection finds no agents.

```bash
npx @jvm-expert/agent-skills install java --project --agent codex --dry-run
```

Check the version, registry and destination. A preview can refresh the registry cache.
It leaves the agent directory and `skills.lock` unchanged.

```bash
npx @jvm-expert/agent-skills install java --project --agent codex
npx @jvm-expert/agent-skills list --project
```

Look for `java` under Codex in the list. The project now has
`.agents/skills/java/SKILL.md`, a generated `agents/openai.yaml`
inside that directory and a `skills.lock` at the project root.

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

```bash
npx @jvm-expert/agent-skills search profiling
npx @jvm-expert/agent-skills info java
npx @jvm-expert/agent-skills install java spring-boot --project --agent codex --dry-run
npx @jvm-expert/agent-skills update java --project --agent codex --dry-run
npx @jvm-expert/agent-skills uninstall java --project --agent codex --dry-run
```

Review each plan before dropping `--dry-run`. Each catalog skill works independently.
Name every package you want to install.

For a team project, commit `skills.lock` and document the install command with the
package names and target agents. Teammates can repeat that command while the pinned
versions are available. [Version selection and lockfiles](packages/cli/README.md#versions-and-lockfiles)
explains how to change a pin.

## Documentation

| I want to…                                                  | Read                                                                                          |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Choose a package or replace an old name                     | [Skill catalog](SKILLS.md) and [migration checklist in Portuguese](SKILLS.md#migração)        |
| Configure agents or automate the CLI                        | [Commands, options and configuration](packages/cli/README.md)                                 |
| Diagnose a failure                                          | [Error and exit codes](packages/cli/ERRORS.md)                                                |
| Share a package                                             | [Package format](packages/core/FORMAT.md) and [registry protocol](registry/README.md)         |
| Check what the installer protects or report a vulnerability | [Security policy](SECURITY.md)                                                                |
| Work on the repository                                      | [Contributor guide](CONTRIBUTING.md), [architecture](ARCHITECTURE.md) and [design](DESIGN.md) |
| Evaluate a skill                                            | [Evaluation workflow](scripts/evaluation/README.md)                                           |

[Release history](CHANGELOG.md) · [Apache-2.0](LICENSE)
