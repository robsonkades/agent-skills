# Contributing

For a new package, start with [contributing a skill](#contributing-a-skill).
For an additional agent, follow [adding an adapter](#adding-an-adapter).
Read [Architecture](ARCHITECTURE.md) and [Design](DESIGN.md) before structural changes.

## Getting set up

Use Node.js 22.18.0 or newer, npm, Git and POSIX `awk` for the skill helper tests.
On Windows, make sure the Git for Windows `usr/bin` directory is on the test process's
`PATH` if `awk` is unavailable.

```bash
git clone https://github.com/robsonkades/agent-skills.git
cd agent-skills
npm ci
npm run build
node packages/cli/bin/agent-skills.mjs --help
```

## Making a change

1. For work beyond a bug fix, open an issue to discuss the design first.
2. Keep each pull request focused. Reproduce a bug with a failing test before fixing it.
3. Update relevant documentation and record user-visible changes under
   [Unreleased](CHANGELOG.md#unreleased).
4. Run `npm run verify` before pushing. It builds the workspace, checks package
   boundaries, lint, formatting, registry freshness and skill versions, then runs
   the tests. [CI](.github/workflows/ci.yml) also exercises multiple operating
   systems and Node versions and runs a CLI smoke test.

### Tests

```bash
node --test packages/core/test/resolver.test.ts
node --test packages/cli/test/cli.test.ts
npm run test:only
```

Node executes TypeScript tests with native type stripping. Keep relative imports
ending in `.ts` and use erasable syntax. Rebuild after editing another workspace
because package imports resolve to `dist`. `npm test` builds before running tests.

Use [core test doubles](packages/core/src/testing) for unit tests. Cover filesystem
behavior with disposable directories and security changes with
[hostile fixtures](packages/installer/test/security.test.ts).

**Isolate every CLI installation test and manual trial.** Use the
[CLI test helper](packages/cli/test/cli.test.ts) as a model. Point `HOME` and
`USERPROFILE` to a temporary home in the child process and put `AGENT_SKILLS_HOME`,
`CLAUDE_CONFIG_DIR` and `CODEX_HOME` beneath it. Use a separate temporary project
and a local registry. Clear executable lookup for detection tests. This keeps parent
directory discovery and installed agent binaries from influencing the result.

After changing Java or architecture examples, run the applicable checks from the
repository root with JDK 25. They compile and execute the examples separately from
the Node test suite.

```bash
node scripts/check-java-language-examples.mjs
node scripts/check-java-concurrency-examples.mjs
node scripts/check-distributed-systems-examples.mjs
```

### Commits

Use [Conventional Commits](https://www.conventionalcommits.org) and explain why
the change is needed. Examples include `fix(resolver): honor project version pins`
and `docs(cli): explain registry precedence`. Mark breaking changes with `!` or a
`BREAKING CHANGE:` footer.

## Contributing a skill

Start with the [catalog](SKILLS.md#choose-by-decision). Extend the existing owner
when a request changes a decision it already covers. Keep each official domain
usable as the only installed skill.

- Keep `SKILL.md` at 150 lines or fewer. Match the folder name and manifest
  description. Include concrete triggers and a `Do NOT use for` boundary.
- Give each required file a trigger and a read deadline. Follow local selectors
  down to the relevant guide, script or fixture. Resolve package paths locally.
  Exclude parent paths, sibling handoffs, dependencies and suggestions.
- Preserve fixture contracts and historical search terms. Give every keyword
  one owner. When moving a root rule, record its new local path or explain why
  it duplicates a retained rule or adds no decision.

Packages live under `skills/<name>/`. Start a new package from the repository root
after building the workspace.

```bash
npm run agent-skills -- create my-skill --directory skills
```

Edit `SKILL.md` and `skill.yaml` together. Explain when to select the skill and
what decision or action it changes. Link detailed guidance from the entrypoint
and include the supporting files in the manifest. Check the
[package format](packages/core/FORMAT.md) and [installed metadata](packages/core/FORMAT.md#projection-contract)
before adding agent-specific settings.

**Every edit to a published package requires a new version**, including formatting
changes. Use a patch for clarifications, a minor release for compatible additions and
a major release for removed or reversed guidance. Update any entrypoint version too.

Add new packages to [SKILLS.md](SKILLS.md) under the relevant category, following
the existing versioned heading format. Update the [migration map](registry/MIGRATIONS.md)
when consolidating packages. Then run the relevant checks.

```bash
npm run agent-skills -- validate skills/my-skill --strict
npm run skills:sync-versions
npm run registry:build
npm run verify
```

Use the actual package path when editing an existing skill. Review the generated
diff. Only the registry builder should write `registry/skills.yaml`.

### Catalog validation

`npm run catalog:check` validates the entire catalog without generating an index.
Pass `-- <catalog-directory>` for a separate catalog. The check uses strict parsing
and registered adapters without loading user configuration, installing packages
or running workflows. It reports each directory, including incomplete packages.
An empty catalog fails. Links at the catalog root are security errors.

For mixed failures, security (5) takes precedence over infrastructure (1) and
validation (3). Invalid invocation exits with 2. Warnings can still pass validation.

Both `registry:build` and `registry:check` also check description agreement, required
packages, published ranges, cycles, suggestions and declared Markdown references.
A successful catalog check alone cannot establish agent behavior.

After building the workspace and regenerating the index, run
`node --test scripts/domain-isolation.test.mjs` for the official catalog.
It checks both adapter layouts, local routes, keyword ownership and migration
names. Use the [paired prompts](scripts/evaluation/domain-isolation.md) to test
how an agent responds to missing evidence or pressure to agree. Keep these
observations separate from the automated checks.

### Evaluation cases

Keep cases, fixtures and grading criteria in the [evaluation corpus](scripts/evaluation/corpus)
outside distributed skills. Run `npm run evals:check` after changes. Use the
[evaluation workflow](scripts/evaluation/README.md#commands) to prepare, assess or
review a case. Container calibration and native qualification are separate steps.

For a catalog review, follow the [review procedure](skills/development/references/skill-engineering/review-and-modernization.md)
and [coordination rules](AGENTS.md#parallel-skill-reviews). `npm run audit:build`
writes a local inventory and change observations under `reports/audit/`. Reports
group skills by the headings in `SKILLS.md` and compare the working tree with `HEAD`.

### Version-check baselines

Locally, `check:versions` compares uncommitted edits with the registry in `HEAD`.
After committing, choose an independent base revision or a saved registry. For example,
to check the latest commit against its parent, use the first command below.

```bash
npm run check:versions -- --base-ref HEAD~1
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

## Adding an adapter

1. Verify the client's global and project paths, supported kinds, metadata and
   detection signals against a real binary in an isolated environment. Record the
   client version and OS. [Environment overrides can leave user data visible](packages/core/FORMAT.md#native-client-limits).
2. Follow [adapter-claude](packages/adapter-claude) to create `packages/adapter-<id>`.
   Update workspace dependencies, TypeScript project references, the CLI package,
   [boundary rules](scripts/check-boundaries.mjs) and [release order](.github/workflows/release.yml).
   Refresh the lockfile with `npm install --package-lock-only`.
3. Implement [AgentAdapter](packages/core/src/ports/agent-adapter.ts). Choose a stable ID,
   display name and aliases. Use ports for detection. Return `undefined` for unsupported
   locations and honor root overrides for skills. Keep `layoutFor` pure and leave all
   writes to [AtomicInstaller](packages/installer/src/atomic-installer.ts).
4. Allowlist overrides and report lost fields in `validate`. Register the adapter
   in [createValidationContext](packages/cli/src/container.ts). Update CLI help,
   [target paths](packages/cli/README.md#targets-and-scope) and the
   [metadata matrix](packages/core/FORMAT.md#projection-contract).
5. Test strong, weak and absent detection, every scope and kind, aliases, paths,
   deterministic output and rejected overrides. Use the [isolated CLI setup](#tests)
   to verify installation, updates, removal and unchanged receipts after failure.
   Run `npm run verify` and check that the new tests ran.

## Releasing

Maintainers update [the changelog](CHANGELOG.md), align all seven workspace package
versions and dependencies, refresh the lockfile and verify the release. Pushing a
matching `v<version>` tag triggers the [release workflow](.github/workflows/release.yml).
It verifies the build, publishes packages in dependency order with npm provenance
and extracts that version's changelog section for GitHub.

## Code of conduct

Assume good faith, be respectful and focus criticism on the work.

## Licence

By contributing you agree that your contribution is licensed under
[Apache-2.0](LICENSE).
