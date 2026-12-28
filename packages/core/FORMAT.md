# Skill package format

A package is a directory named after its manifest's `name`. It contains `skill.yaml`
and one entrypoint. The CLI supports three kinds.

| `kind`            | Entrypoint    | Installed shape                 | Adapters           |
| ----------------- | ------------- | ------------------------------- | ------------------ |
| `skill` (default) | `SKILL.md`    | `<name>/` with supporting files | Claude Code, Codex |
| `command`         | `COMMAND.md`  | `<name>.md`                     | Claude Code        |
| `workflow`        | `WORKFLOW.js` | `<name>.js`                     | Claude Code        |

## Create a package

In a working directory, start with one of these commands. Use the
[CLI setup instructions](../cli/README.md) if the command is unavailable.

```bash
agent-skills create team-review
agent-skills create review-branch --kind command
agent-skills create review-steps --kind workflow
```

The skill scaffold includes `references/notes.md`. Replace its sample text or remove
the file and its declaration if the skill needs no references. Edit the entrypoint
and manifest together, then check the package.

```bash
agent-skills validate team-review --strict
agent-skills publish team-review
```

`publish` prints a candidate registry entry. To contribute here, follow
[the catalog workflow](../../CONTRIBUTING.md#contributing-a-skill).

## Minimal skill

A working `team-review/skill.yaml` can contain just the package identity and license.

```yaml
schemaVersion: 1
name: team-review
version: 0.1.0
description: Review a change for missing regression tests before opening a pull request.
license: Apache-2.0
```

The corresponding `team-review/SKILL.md` contains the same name and description.

```markdown
---
name: team-review
description: Review a change for missing regression tests before opening a pull request.
---

# Review regression coverage

Read the diff and identify the behavior each changed branch affects.
For each uncovered branch, give a concrete input, expected result and test location.
Distinguish tests you ran from tests you recommend.
```

To ship supporting material, declare the entrypoint and additional files in
`skill.yaml`. Directory paths ending in `/` include their contents recursively.

```yaml
files:
  - SKILL.md
  - skill.yaml
  - references/
```

## Manifest fields

[Manifest schema 1](src/domain/manifest.ts) requires `name`,
`version` and `description`. Unknown top-level keys produce warnings in ordinary
manifest parsing and errors in `validate --strict` and `publish`.

| Field                  | Meaning and constraints                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `schemaVersion`        | Positive integer. Defaults to `1`. Newer unsupported formats fail.                                                                                                 |
| `name`                 | 2–64 lowercase ASCII letters, digits and single internal hyphens. Must match the directory and entrypoint. [Reserved names](src/domain/skill-ref.ts) are invalid.  |
| `version`              | Exact semantic version. If the entrypoint declares a version, both must match.                                                                                     |
| `description`          | Nonempty string describing when to use the package. Fewer than 10 characters produces a warning.                                                                   |
| `kind`                 | Selects the entrypoint and installed shape shown above.                                                                                                            |
| `license`              | SPDX identifier. Omission produces a warning.                                                                                                                      |
| `keywords`             | List of search terms.                                                                                                                                              |
| `authors`              | List of names or objects with `name` and optional `email` and `url`.                                                                                               |
| `homepage`             | Project URL.                                                                                                                                                       |
| `repository`           | URL or object with `url` and optional `type` and `directory`.                                                                                                      |
| `compatibility.agents` | List of IDs or objects with `id` and optional `minVersion`. An absent or empty list allows all adapters. Only the ID filters install targets.                      |
| `files`                | Relative paths. Defaults to the entrypoint and manifest. An explicit nonempty list must include the entrypoint. The directory loader always includes the manifest. |
| `dependencies`         | List of required `{ name, version }` pairs. Versions are semver ranges.                                                                                            |
| `optionalDependencies` | Same shape. The resolver can omit packages with only optional constraints when no version is available.                                                            |
| `suggests`             | List of companion names without ranges. Included on request with `--with-suggests`.                                                                                |
| `capabilities`         | Informational strings. They grant no permissions.                                                                                                                  |
| `integrity`            | Optional digest. `publish` reports a mismatch with the computed value and uses the computed digest in its output.                                                  |
| `signatures`           | Reserved array. The CLI does not authenticate signatures.                                                                                                          |
| `agentOverrides`       | Presentation settings keyed by agent ID. Adapters allowlist the supported keys.                                                                                    |

The directory loader skips `.git`, `node_modules`, `.agent-skills` and `.DS_Store`
during directory walks. Keep paths relative to the package and use forward slashes.
A missing declared resource can produce a warning. Verify that all referenced files
are present in the distributed package.

## Entrypoints and metadata

Markdown entrypoints begin with YAML frontmatter containing `name` and
`description`. Keep detailed instructions in the body or linked files. A description
mismatch produces a validation warning and blocks this repository's index build.
Installed Markdown uses the manifest description.

### Skills

Validation checks each compatible adapter. For example, a Claude-only invocation
setting can fail validation for Codex even when installing only into Claude Code.
Limit `compatibility.agents` if a package requires a specific adapter.

Codex generates `agents/openai.yaml` from defaults and manifest overrides.
For example, add this to the sample manifest to customize the display name.

```yaml
agentOverrides:
  codex:
    interface:
      display_name: Team Review
      short_description: Check regression coverage before opening a pull request
```

The [capability matrix](#projection-contract) lists the
accepted fields, warnings for lost descriptive metadata and errors for unsupported
settings.

### Commands

`COMMAND.md` contains a user-invoked prompt. Claude Code uses the filename for the
installed command name. Keep the name in source for validation. For example, the
entrypoint for `review-branch` could read as follows.

```markdown
---
name: review-branch
description: Review the current branch against a chosen base.
argument-hint: '[base-branch]'
---

Compare the current branch with $ARGUMENTS and report uncovered behavior changes.
```

### Workflows

The first statement in `WORKFLOW.js` must export a literal `meta` object. Its
`name` and `description` identify the package. The parser reads that object without
executing the script. Computed values, function calls and template strings are
invalid inside `meta`.

```js
export const meta = {
  name: 'review-steps',
  description: 'Review the current branch for missing regression tests.',
  phases: [{ title: 'Review' }],
};

phase('Review');
await agent({
  description: 'Check regression coverage',
  prompt: 'Read the branch diff and identify behavior changes without regression tests.',
});
```

The Claude adapter checks for nondeterministic calls such as `Date.now()`,
`Math.random()` and `new Date()`, disallowed control characters and invalid phase
lists. Each phase needs a string title. The workflow installs verbatim.
Both workflows and commands warn about additional package files that cannot be
installed with a single-file target.

## Dependencies and suggestions

Use `dependencies` for prerequisites, `optionalDependencies` for versioned
companions that can be absent and `suggests` for optional follow-up tasks.
A list cannot include duplicates or the package itself.

```yaml
dependencies:
  - name: java
    version: ^5.0.0
optionalDependencies:
  - name: database
    version: ^4.0.0
suggests:
  - architecture
```

This repository checks backticked references to other catalog packages in Markdown.
Declare each destination in one of the three fields, including references in tables.
The index builder checks published ranges and rejects cycles through required or
available optional dependencies. Suggestions can be reciprocal. See the
[direct suggestion examples](../cli/README.md#direct-suggestions).

## Integrity

The [digest algorithm](src/domain/integrity.ts) hashes the neutral
package before adapter projection. Each hash is `sha256-` followed by a Base64-encoded
SHA-256 digest.

1. Sort files by relative path using string comparison.
2. Hash each file's bytes. In `skill.yaml`, exclude top-level lines matching
   `^integrity:\s` so the field can contain its own package's digest.
3. For each file, concatenate the path, a NUL byte and its hash string.
4. Join the records with LF, append a final LF and hash the resulting UTF-8 bytes.

Formatting and comments generally change the digest. Bump the package version
before rebuilding the index for changed content. See the
[security policy](../../SECURITY.md) for the limits of integrity checks.

## Projection contract

`skill.yaml` remains authoritative for identity, description and distribution settings.
Source `name`, `description`, `version` and `license` do not trigger loss warnings merely
because the installed entrypoint uses the manifest or omits distribution information.
Existing identity/description agreement checks still apply.

| Agent and kind            | Source                                                                                          | Installed result                                                  | Validation outcome                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Claude skill              | Manifest name, description, license                                                             | Corresponding `SKILL.md` fields                                   | Existing manifest rules                                                                      |
| Claude skill              | `allowed-tools`, `user-invocable`, `disable-model-invocation`                                   | Preserved in `SKILL.md`, including `false`                        | Accepted by projection checks; existing tool-field type check still applies                  |
| Claude command            | Manifest description; `argument-hint`, `allowed-tools`, `model`, `disable-model-invocation`     | Preserved in `<name>.md`; filename supplies the command name      | Accepted by projection checks                                                                |
| Claude skill or command   | `metadata`, descriptive `compatibility`                                                         | Omitted                                                           | Warning naming the field                                                                     |
| Claude skill or command   | Any other frontmatter key                                                                       | Not projected                                                     | Error naming the field; examples include `context`, `agent`, `hooks`, and `model` on a skill |
| Claude workflow           | `WORKFLOW.js`                                                                                   | Existing byte-copy projection                                     | Existing workflow rules; no frontmatter-loss check                                           |
| Codex skill               | Manifest name, description                                                                      | `SKILL.md` fields                                                 | Existing manifest rules                                                                      |
| Codex skill               | Frontmatter `metadata` mapping                                                                  | Preserved; missing `short-description` receives a derived default | Non-mapping source is an error; retained metadata is not execution policy                    |
| Codex skill               | Descriptive `compatibility`                                                                     | Omitted                                                           | Warning naming the field                                                                     |
| Codex skill               | Other frontmatter keys                                                                          | Not projected                                                     | Error, including Claude invocation/tool controls and unknown future fields                   |
| Codex skill               | `agentOverrides.codex.interface`                                                                | Generated `agents/openai.yaml.interface`                          | Existing allowlist and string-value checks                                                   |
| Codex skill               | Authored sidecar `interface` with supported string fields                                       | Replaced by manifest overrides or defaults                        | Warning even when the authored values happen to match                                        |
| Codex skill               | Authored sidecar `policy`, `dependencies`, other top-level keys or unsupported interface fields | Not projected                                                     | Error; `brand_color` is currently outside the adapter's allowlist too                        |
| Codex command or workflow | Any source                                                                                      | No supported destination                                          | Existing unsupported-kind outcome; no skill projection-loss checks                           |

The five supported Codex interface keys are `display_name`, `short_description`,
`default_prompt`, `icon_small` and `icon_large`. Source-only presentation should move
into that manifest override. Missing packaged icon files still produce the existing
warning. Skill bodies and supporting files follow the existing projection; Claude's
single-file kinds retain their existing extra-file warnings.

The documented Claude `allowed-tools` mechanism grants permissions for specified tools;
it is not a denylist or a sandbox. Preserving that field does not establish isolation.
Invocation controls concern selection and visibility, not authority to override the
host's permissions or the user's instructions. Codex policy and tool dependencies have
no equivalent supported override in this package manager. Supporting them requires a
separate contract decision, implementation and host evidence.

## Loss diagnostics and failure behavior

Adapters report issues through `AgentAdapter.validate`.

| Rules                                                             | Severity and purpose                                                                                     |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `claude.frontmatter.unsupported`, `codex.frontmatter.unsupported` | Error — a frontmatter field would disappear. Unknown fields are not presumed harmless                    |
| `claude.frontmatter.omitted`, `codex.frontmatter.omitted`         | Warning — known descriptive fields would disappear                                                       |
| `codex.metadata.unsupported`                                      | Error — authored sidecar capability or interface value is outside the projection contract                |
| `codex.metadata.type`                                             | Error — source metadata or interface is not a mapping                                                    |
| `codex.metadata.yaml`                                             | Error — invalid YAML, duplicate keys, unsupported tags or excessive alias expansion                      |
| `codex.metadata.path`                                             | Error — a differently cased sidecar name could alias the generated file on a case-insensitive filesystem |
| `codex.metadata.regenerated`                                      | Warning — authored interface presentation is replaced                                                    |

Sidecar parsing uses the existing YAML dependency without executing source contents;
conversion bounds alias expansion. Validation reports independent field issues together.
The path diagnostic only checks aliases of this adapter's reserved metadata filename;
general path safety remains owned by the existing core implementation.

Package validation checks every registered adapter covered by the manifest's declared
compatibility, including when installation selects only one target. Empty compatibility
means all registered adapters. Selecting `--agent claude` does not make an inaccurate
Codex compatibility declaration valid. Narrow the declaration if the package genuinely
supports fewer agents; remove a required control only after redesigning its behavior.

`validate --json` exposes rule IDs, locations, messages and hints. Install failures use
the existing `ASK_INVALID_PACKAGE` renderer and exit **3**; warnings remain nonfatal.
Dry runs and `--force` use the same validation. Integration fixtures demonstrate that a
rejected multi-agent reinstall leaves both existing payloads and receipts unchanged.
Direct callers of the low-level installer must still honor its validation precondition.

## Native client limits

The [Claude](../adapter-claude/test/adapter.test.ts) and
[Codex](../adapter-codex/test/adapter.test.ts) tests check installed files and
validation rules. A successful projection does not prove native discovery,
invocation or enforcement. The installer checks adapter IDs and ignores `minVersion`.

On Windows, Codex 0.172.0 listed a temporary fixture and also read skills from
the real user profile despite environment overrides. Run native probes inside
a separately verified isolation boundary. Claude Code 2.1.261 was checked only
for help and version output. The [versioned observations](https://github.com/robsonkades/agent-skills/blob/v2.4.0/docs/agent-capability-matrix.md#versioned-native-observations-and-limits)
and [Linux qualification record](https://github.com/robsonkades/agent-skills/blob/v2.4.0/evals/runtime-qualification.md)
document the limits of those tests.
