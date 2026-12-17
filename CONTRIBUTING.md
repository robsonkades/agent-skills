# Contributing

Thanks for helping. There are three common kinds of contribution, and they need different
things from you.

- **A new skill** — see [Contributing a skill](#contributing-a-skill).
- **A new agent adapter** — see [docs/adding-an-agent.md](docs/adding-an-agent.md).
- **A change to the tool itself** — read on.

---

## Getting set up

```bash
git clone https://github.com/robsonkades/agent-skills.git
cd agent-skills
npm install
npm run verify
```

`npm run verify` runs the local integration checks below:

| Step       | Command                    | What it catches                                                                            |
| ---------- | -------------------------- | ------------------------------------------------------------------------------------------ |
| Build      | `npm run build`            | Type errors across all seven packages                                                      |
| Boundaries | `npm run check:boundaries` | An import that violates the dependency rule                                                |
| Lint       | `npm run lint`             | Style and correctness rules                                                                |
| Format     | `npm run format:check`     | Formatting drift                                                                           |
| Registry   | `npm run registry:check`   | Full package validation, then index freshness, dependency ranges and description agreement |
| Versions   | `npm run check:versions`   | A skill whose contents changed without its `version` moving                                |
| Tests      | `npm run test:only`        | Everything else                                                                            |

Requires Node 22.18 or newer. Tests run TypeScript sources directly via Node's native type
stripping, so there is no separate test build step.

### Catalog validation

After `npm run build`, use `npm run catalog:check` to validate every package under
`skills/` without generating the registry. For an isolated catalog, use
`npm run catalog:check -- <catalog-directory>`. This calls the production loader and
validator with strict manifest parsing and the adapters registered in the CLI composition
root. It does not load user configuration, detect agents, install packages or execute
workflow entrypoints.

Every immediate directory is checked, including incomplete packages. Top-level links are
reported as security errors rather than silently omitted or followed. An empty catalog is
an error. Unloadable packages do not stop diagnostics for the remaining entries. Each package
gets a result with rule identifiers, locations and available fixes, followed by totals.

Warnings remain warnings: for example, a missing declared reference is reported without
turning every incomplete resource declaration into a validation error. The existing registry
policy still rejects description drift when generating or checking the index. Validation
errors exit with code 3, security exceptions with 5, infrastructure failures with 1, and
invalid invocation with 2. When package failures are mixed, security takes precedence over
infrastructure failures, which take precedence over validation errors.

Both registry modes call the same full catalog gate before checking or writing the index.
Consequently, `npm run verify` and CI's existing `registry:check` step run it once; a second
catalog step is unnecessary. The registry's dependency, suggestion and routing checks remain
additional gates. Passing these structural checks does not establish agent activation or
behavioral reliability.

## Repository layout

```
packages/
  core/            domain model, application services, ports — no I/O, no agents
  node/            Node implementations of the infrastructure ports
  registry/        local, git and http registries + precedence-aware federation
  installer/       atomic installation, path safety, archive extraction
  adapter-claude/  Claude Code adapter
  adapter-codex/   Codex adapter
  cli/             commander CLI and the composition root
skills/            the skills this repository publishes
registry/          the generated registry index
docs/              format, protocol and adapter documentation
```

Read [ARCHITECTURE.md](ARCHITECTURE.md) before a structural change. The short version:

- **`core` depends on nothing** that does I/O. It may not import `node:fs`, `node:path`, or
  any agent. `npm run check:boundaries` enforces this.
- **Agent-specific behaviour belongs in an adapter.** If you find yourself adding
  `if (agent === 'codex')` anywhere outside `packages/adapter-codex`, the design is telling
  you something.
- **Only `AtomicInstaller` writes into an agent's skill directory.** Adapters describe a
  layout; they never perform file operations. This is what keeps atomicity and path safety in
  one reviewed place.

## Making a change

1. **Open an issue first** for anything beyond a bug fix, so the design discussion happens
   before the code.
2. **Write the test first** when fixing a bug. A bug fix without a test that fails before it
   is a bug waiting to come back.
3. **Keep the diff focused.** One logical change per pull request.
4. **Run `npm run verify`** before pushing.

### Tests

- Domain and application logic is tested with fakes for every port —
  `@jvm-expert/core/testing` provides an `InMemoryFileSystem` and doubles for the rest. These
  tests need no disk and no network.
- Filesystem behaviour that a fake cannot prove — atomic rename, permissions — is tested
  against a real temp directory created with `fs.mkdtemp`, and always cleaned up.
- Security rules are tested with hostile fixtures, not happy paths. If you add a rule, add the
  input that would have exploited its absence.
- CLI tests spawn the real binary with `AGENT_SKILLS_HOME`, `CLAUDE_CONFIG_DIR` and
  `CODEX_HOME` pointed at a temp directory, so they can never touch your own agent config.

Tests must pass on Linux, macOS and Windows. Be careful with path separators, and never assume
a case-sensitive filesystem.

### Commits

[Conventional Commits](https://www.conventionalcommits.org):

```
feat(installer): reject hardlinks during extraction
fix(resolver): honour lockfile pins for transitive dependencies
docs(readme): explain registry precedence
```

Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `build`, `ci`.
A `!` after the type, or a `BREAKING CHANGE:` footer, marks a breaking change.

Commit messages should explain _why_. The diff already shows _what_.

## Contributing a skill

Skills live in `skills/<name>/` and are published through the registry index.

```bash
npm run agent-skills -- create my-skill --directory skills
# write SKILL.md
npm run agent-skills -- validate skills/my-skill --strict
npm run registry:build
```

What makes a skill worth merging:

- **The description is the routing signal.** Agents choose a skill from its name and
  description alone. Say what it covers _and when to use it_ — and, when it is easily confused
  with a neighbour, what it does not cover.
- **It changes what the agent does.** Generic advice the model already follows is noise that
  costs context. Include what is non-obvious, specific, or easy to get wrong.
- **Detail lives in `references/`.** `SKILL.md` is loaded whenever the skill is selected;
  references are read on demand. Keep the entrypoint short and route to the rest.
- **It is agent-neutral.** Do not write "when using Claude Code…". If an agent genuinely needs
  presentation metadata, that belongs in `agentOverrides`, which adapters allowlist.
- **`scripts/` is never executed by this tool.** It ships as data for the agent to run
  deliberately.

Check the [installed metadata capability matrix](docs/agent-capability-matrix.md) before
adding host-specific frontmatter or `agents/openai.yaml`. Validation rejects fields that
would be silently lost and warns when descriptive metadata is omitted or presentation is
regenerated. It checks all declared compatible adapters, even when installation selects
one agent. `agentOverrides` remains presentation-only; upstream support for a field does
not imply that the current adapter preserves it. Test installed output as well as source.

**Bump the version in `skill.yaml` for any change to a published skill**, following semver:
a reworded rule is a patch, new coverage is a minor, removing or inverting guidance is a major.

This is not a nicety. A published version is immutable, because integrity is a hash over the
package contents: editing a skill without bumping it breaks lockfile verification for anyone
pinned to the old hash, and hides the change from anyone who already installed that version.
`npm run check:versions` — part of `verify` — compares every package against the last committed
`registry/skills.yaml` locally and fails the build if one changed without moving. This default
checks uncommitted edits only: after committing a regenerated index, use an independent base.

### Evaluation cases

Maintain regression requests and fixtures outside shipped skill packages under `evals/`.
Run `npm run evals:check` after editing them; the root test suite also checks the maintained
corpus and calibrates the artifact assessor. `npm run evals -- prepare ...` freezes actor
inputs separately from criteria, and `assess` checks imported outputs without executing an
agent. Preparation freezes required dependencies from the local catalog (or an explicit
`--dependency-dir`), with exact versions/hashes and dependency-first installation order.
Optional edges and suggestions are excluded by declared policy. Legacy preparations without
a closure must be prepared again before execution. Neither structural checks nor an `artifact-pass` result establishes behavioral
success. `execute` checks an offline container boundary and preserves process captures;
`review` records hash-linked semantic judgments without waiving objective failures.
`qualify` uses a `native-qualification` runtime with a null model and stops after the
native sandbox probe. Its separate report does not establish task execution or replace
preflight on future runs; do not pass it as a model observation.
An explicit runtime `seccompProfile: nested-userns-v1` qualifies the pinned native command
on the tested Linux amd64 environment. It expands kernel syscall exposure and never
replaces the default automatically. Keep the vendored Moby bytes intact; policy changes
require a new profile version, adversarial checks and updated evidence.
The Docker integration calibration is explicit and separate from `verify`; all six scenarios
passed locally for both adapter layouts on 2026-11-30, including writable native state and
readonly installed skills. Opt-in Codex 0.172.0 journal
interpretation and offline `evals -- trace RUNTIME_FILE JOURNAL_FILE` are available; the
supervisor-owned native bridge is opt-in and has synthetic subprocess tests plus a replay of
real isolated offline startup and native command qualification. Provider/model qualification and strict
spend/model-turn limits remain pending; reported-token cutoff cannot prevent reporting-delay
overshoot. Preserve each fixture's synthetic or observed provenance; none establishes a
completed model trial. See the
[evaluation workflow](evals/README.md) for contracts, commands and result meanings.

### Version-check baselines

After building, select either a Git revision or a saved registry from a trusted base/release:

```bash
npm run check:versions -- --base-ref v1.13.0
npm run check:versions -- --base-registry /path/to/base-registry.yaml
```

The options are mutually exclusive. File paths resolve from the current working directory;
Git references resolve in this repository and are pinned to a commit before reading
`registry/skills.yaml`. Output identifies the resolved commit, or the file path and its hash.
A supplied file works without Git history. Supplying the candidate's own generated registry
does not provide an independent check; obtaining a trusted baseline remains the caller's job.

When `GITHUB_ACTIONS=true`, the same command (including inside `npm run verify`) selects an
independent base automatically unless an explicit option is supplied:

| Event                             | Registry baseline                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `pull_request`                    | The event's `pull_request.base.sha`, against the checked-out candidate (normally the test merge commit)                  |
| Branch `push`                     | The event's `before` SHA, covering every commit in that push                                                             |
| Tag `push` or `workflow_dispatch` | The nearest `v[0-9]*` release tag on the first-parent history starting at `HEAD^`; its suffix must be a semantic version |

Release selection excludes every tag on the candidate commit and tags reachable only through
merged side branches. This uses [Git's first-parent tag search](https://git-scm.com/docs/git-describe).
The event inputs follow [GitHub's event payloads](https://docs.github.com/en/webhooks/webhook-events-and-payloads).
Both workflows fetch complete history and tags with
[`actions/checkout`'s `fetch-depth: 0`](https://github.com/actions/checkout/blob/v5/README.md).
CI runs the version gate explicitly; release verification reaches it through `verify`.

Unavailable commits/files, absent registry paths, malformed or empty baselines, missing
integrities, duplicate entries and automatic selection in shallow clones fail the check.
CI also rejects a Git baseline resolving to `HEAD`. New branches with an all-zero `before`
SHA, first releases without a prior tag and unsupported events require a deliberately supplied
independent base; they never silently fall back to `HEAD` or skip. A force-push base may need
an explicit fetch even with complete reachable history. The checker itself never fetches.

The baseline protects the package/version pairs it contains. New pairs pass and are counted
separately; this is not a complete historical publication ledger. A same-version content
change retains exit code 1, invalid invocation returns 2, and package loading preserves the
existing validation/security exit codes. These checks neither install skills nor load agent
configuration.

## Releasing

Maintainers only.

1. Update [CHANGELOG.md](CHANGELOG.md).
2. Bump versions across the workspace (all seven packages move together).
3. Tag `v<version>`; the release workflow publishes to npm with provenance.

## Code of conduct

Be decent. Assume good faith, critique the work rather than the person, and remember that the
person on the other end of a pull request is doing this voluntarily.

## Licence

By contributing you agree that your contribution is licensed under
[Apache-2.0](LICENSE).
