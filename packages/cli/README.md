# @jvm-expert/agent-skills

Manage skills for Claude Code and Codex from one CLI. Requires Node.js 22.18.0 or newer
and Git on `PATH` for the default [registry](https://github.com/robsonkades/agent-skills).

```bash
npx @jvm-expert/agent-skills agents
npx @jvm-expert/agent-skills install java --project --agent codex --dry-run
```

Run the second command inside a repository and remove `--dry-run` to install.
The examples below use the shorter command available after
`npm install -g @jvm-expert/agent-skills`. You can also replace `agent-skills` with
`npx @jvm-expert/agent-skills` throughout.

## Commands

Use `agent-skills <command> --help` for the exact syntax. Angle brackets indicate
required arguments and square brackets indicate optional ones.

| Command                     | Purpose                                                  | Options                                                                        |
| --------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `agents`                    | Show detection evidence for each adapter                 | —                                                                              |
| `doctor`                    | Check the environment, registries and installations      | `--offline` skips registry connectivity checks                                 |
| `search <query>`            | Search names, keywords and descriptions                  | `--registry`, `--limit` (default 25)                                           |
| `info <skill>`              | Inspect metadata, versions and installation state        | `--registry`                                                                   |
| `install <skill...>`        | Resolve and install one or more packages                 | `--registry`, `--with-suggests`, `--no-deps`, `--force`                        |
| `update [skill...]`         | Update named packages or all managed packages in scope   | `--registry`, `--major`, `--with-suggests`, `--force`                          |
| `uninstall <skill...>`      | Remove managed packages by name                          | `--force`                                                                      |
| `list`                      | List managed and unmanaged installations                 | Agent and scope filters                                                        |
| `create <name>`             | Scaffold a package                                       | `--kind`, `--directory`, `--description`, `--license`, `--author`, `--dry-run` |
| `validate [path]`           | Check a package directory, defaulting to the current one | `--strict` rejects unknown manifest fields                                     |
| `publish [path]`            | Validate and print a registry entry                      | `--registry` selects the version collision check                               |
| `registry list`             | Show registries in precedence order                      | —                                                                              |
| `registry add <name> <url>` | Save a registry in user configuration                    | `--kind`, `--ref`, `--first`, `--untrusted`                                    |
| `registry remove <name>`    | Remove a registry from configuration                     | —                                                                              |

Global options include `--json`, `--verbose`, `--quiet`, `--no-color`,
`--no-update-check`, `--help` and `--version`. The HTTP client also accepts
`--allow-insecure` for development. Prefer HTTPS.

## Find a package

Search accepts a topic or a former skill name. Quote multiword queries. In the
[official catalog](https://github.com/robsonkades/agent-skills/blob/main/SKILLS.md),
these searches return `development`, `java` and `database` first, respectively.

```bash
agent-skills search PR --limit 1
agent-skills search java-performance --limit 1
agent-skills search "query plans" --limit 1
agent-skills info java
```

Use the returned name for installation. For example, `java-performance` is a
search keyword for `java`. An existing installation under the old name needs
an [explicit migration](https://github.com/robsonkades/agent-skills/blob/main/SKILLS.md#migrating-from-an-older-catalog).
If you configured multiple sources, add `--registry <name>` to check one of them.

Since 2.5.0, the CLI gives an exact keyword priority over a match inside a package name.
If `PR` returns `spring-boot` first, check `agent-skills --version`. You can try
the new ranking without replacing an existing CLI.

```bash
npx @jvm-expert/agent-skills@2.6.0 search PR --limit 1
```

## Targets and scope

`install`, `update`, `uninstall` and `list` accept `--agent`, `--global`,
`--project` and `--project-root <path>`. Place package names before `--agent`,
which accepts multiple values. Use `--agent claude codex` to select both explicitly.

| Agent ID      | Alias          | Global skill root                                 | Project skill root |
| ------------- | -------------- | ------------------------------------------------- | ------------------ |
| `claude-code` | `claude`       | `$CLAUDE_CONFIG_DIR/skills` or `~/.claude/skills` | `.claude/skills`   |
| `codex`       | `openai-codex` | `$CODEX_HOME/skills` or `~/.codex/skills`         | `.agents/skills`   |

For changes, automatic selection requires strong detection evidence, such as an
executable or an agent configuration directory. `--agent all` selects every enabled
adapter even without detection. A specific ID or alias selects that adapter explicitly.
`list` defaults to all adapters and both scopes where available.

Project discovery walks up to the closest `.git`, `skills.lock`, `.claude`, `.agents`
or `.codex` marker and stops before the home directory. For changes, the default is
project scope only when the discovered root contains `skills.lock`, `.claude/skills`
or `.agents/skills`. Otherwise the default is global. Set `--project` on a first
project install or give a directory explicitly with `--project-root`.

Claude Code also accepts `kind: command` and `kind: workflow` under `commands/<name>.md`
and `workflows/<name>.js` in its configuration directory or the project's `.claude`.
The Codex adapter skips these kinds with a warning.

## Versions and lockfiles

The npm package and the installed skills have independent versions. Check the
CLI with `agent-skills --version`, published skill versions with `info java`
and installed versions with `list --project`.

```bash
agent-skills install java spring-boot --project --agent claude
agent-skills install "java@^5.1.0" --project --agent claude --dry-run
agent-skills update java --project --agent claude --dry-run
agent-skills update --major --project --agent claude --dry-run
```

- `install` accepts `[registry:]name[@version-or-range]`. A bare name uses the project
  pin when present. An explicit range, version or `@latest` overrides that name's pin.
- `skills.lock` records versions, registries, resolved locations, integrity hashes,
  agents and dependencies. To repeat an installation, supply the names and agents
  again. The registry must still serve the selected versions. Use `--registry <name>`
  to restrict the source. A changed hash at the same version stops the install.
- `update` uses `^installed-version` by default, including the narrower compatibility
  ranges for `0.x`. `--major` allows selection across those boundaries.

## Direct suggestions

The five official skills are independent. With this catalog the examples below
select only `architecture`. Other registries can declare direct suggestions.

```bash
agent-skills install architecture --with-suggests --project --agent codex --dry-run
agent-skills update architecture --with-suggests --project --agent codex --dry-run
```

`--with-suggests` adds direct suggestions from the named packages and resolves
their dependencies. If A suggests B and B suggests C, requesting A adds B.
Request B explicitly to include its suggestion C. The flag applies to one command.
It requires names on `update` and conflicts with `install --no-deps`.

An update can add a new suggestion even when the named package is already current.
New suggestions respect project pins. Installed ones follow the usual update range.
A later unnamed `update` includes installed packages without looking for new suggestions.
Removing the original package leaves the others installed.

Use `--registry` to restrict all lookups. A registry prefix on one name selects only
that package's source. An unavailable or incompatible requested suggestion fails
resolution. In `update --json`, inspect `additions` and `suggestedBy` for new packages
and their origins, then `results`, `skipped` and `warnings` for each target.

## Preview and remove

```bash
agent-skills list --project
agent-skills uninstall java --project --agent claude --dry-run
```

On `install`, `update` and `uninstall`, `--dry-run` leaves packages, receipts and the
lockfile unchanged. Registry lookups can still use the network and update caches.

Back up local work before replacing a directory. Install and update refuse unmanaged
destinations or changes to tracked files unless you use `--force`. Replacement swaps
the whole package, including any extra files you added. Uninstall preserves modified
tracked files unless forced and skips unmanaged packages. Review `skills.lock` after
a project uninstall, which removes the named entries even if another agent still
has a copy.

## Registries and configuration

```bash
agent-skills registry list
agent-skills registry add company https://git.example.com/team/skills.git --ref main --first
agent-skills search profiling --registry company
agent-skills registry remove company
```

Replace the example URL with your registry. The first reachable registry containing
a name supplies its versions. A qualified reference such as `company:java`
selects the source for that name. `--registry company` also restricts unqualified
dependency lookups. See the [registry protocol](https://github.com/robsonkades/agent-skills/blob/main/registry/README.md).

The CLI reads `~/.agent-skills/config.json`. Set `AGENT_SKILLS_HOME` to move the
entire configuration and cache directory. Omitting `registries` selects the official
Git registry. An empty array disables all registries.

```json
{
  "schemaVersion": 1,
  "agents": {
    "claude-code": { "enabled": true },
    "codex": { "enabled": true }
  },
  "cache": { "ttlSeconds": 3600 }
}
```

Each agent also accepts `globalRoot` and `projectRoot`. Use absolute paths to the
skills directories themselves. These options leave commands and workflows in their
usual locations.

## Update notices

In an interactive terminal, `list`, `search`, `info`, `agents` and online `doctor` can
offer CLI and skill updates. `install` and `update` check only the CLI. You can defer a
notice for 24 hours or skip that release. The CLI stores these choices in `updates.json`
under its configuration directory. After a successful CLI self-update, rerun the
original command.

Use `--no-update-check` or `AGENT_SKILLS_NO_UPDATE_NOTIFIER=1` to disable notices.
They are also disabled in CI, redirected sessions, JSON or quiet mode, dry runs
and offline diagnostics.

## Authoring and automation

```bash
agent-skills create team-review
agent-skills validate team-review --strict
agent-skills publish team-review
```

Edit the generated files before sharing them. `publish` prints metadata for review
without uploading files or editing the registry. See the
[package format](https://github.com/robsonkades/agent-skills/blob/main/packages/core/FORMAT.md).

For automation, check the exit status and use `--json` for structured results.
Exit codes distinguish generic failures (1), usage (2), validation (3), resolution (4),
security (5) and missing agents (6). See the
[error reference](https://github.com/robsonkades/agent-skills/blob/main/packages/cli/ERRORS.md)
for recovery steps.
