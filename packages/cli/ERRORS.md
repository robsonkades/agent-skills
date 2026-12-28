# Error codes

Use the process exit status in automation. [Domain errors](../core/src/domain/errors.ts)
have stable `ASK_*` identifiers. The CLI prints those errors on stderr, including
when `--json` is selected. Argument parsing failures can exit with 2 without an
`ASK_*` identifier. `validate --json` can return a report with `ok: false` and
individual issues on stdout.

## Exit codes

| Exit | Meaning               | First check                                   |
| ---- | --------------------- | --------------------------------------------- |
| 0    | Success               | Check warnings and skipped destinations       |
| 1    | General failure       | Read stderr or the failed `doctor` checks     |
| 2    | Usage                 | Run `agent-skills <command> --help`           |
| 3    | Validation            | Check the package or lockfile                 |
| 4    | Resolution            | Inspect registry order and published versions |
| 5    | Integrity or security | Stop and investigate the source               |
| 6    | No agent detected     | Run `agent-skills agents`                     |

## Usage

### `ASK_USAGE` · exit 2

Check required names, options and the project root. `install` requires at least one
name. Choose one scope. For a new directory without project markers, specify
`--project-root <path>`. `update --with-suggests` needs names and
`install --with-suggests` cannot use `--no-deps`.

## Package format · exit 3

### `ASK_INVALID_MANIFEST`

Check `skill.yaml` syntax and the required `name`, `version` and `description`.

### `ASK_INVALID_PACKAGE`

Check the [package layout](../core/FORMAT.md), including the entrypoint for its kind.
Run `agent-skills validate <path> --strict` to inspect validation issues.

### `ASK_INVALID_SKILL_NAME`

Use 2–64 lowercase ASCII letters, digits and single internal hyphens. Avoid
[reserved names](../core/src/domain/skill-ref.ts).

### `ASK_INVALID_VERSION`

Use an exact semantic version for the manifest version. Check any dependency
ranges and quote ranges containing spaces on the command line.

### `ASK_UNSUPPORTED_SCHEMA`

The package, index or lockfile requires a newer format reader. Check
`agent-skills --version` and upgrade the CLI through its original installation method.

### `ASK_LOCKFILE_INVALID`

Restore a known-good `skills.lock` or repair its malformed fields. Back up the file
before regenerating it. Reinstalling without pins can change selected versions.

### `ASK_PUBLISH_REJECTED`

Check strict validation, whether the target already lists that version and whether
configured registries supply each required dependency name.

## Resolution · exit 4

### `ASK_SKILL_NOT_FOUND`

No selected source supplied the name. Check `agent-skills registry list`,
`agent-skills doctor` and `agent-skills search <query>`. For retired names, see the
[migration guides](../../SKILLS.md#migrating-from-an-older-catalog).

### `ASK_VERSION_NOT_FOUND`

Check `agent-skills info <name>` for available versions. When selecting a release
with `info`, use an exact version or `@latest`.

### `ASK_DEPENDENCY_CONFLICT`

No published version satisfies all active constraints. Compare the listed
requirements with `skills.lock` and the registry's available versions. A single
unavailable pin can also cause this error. Restore the relevant registry revision
or review a new version selection with `--dry-run`.

### `ASK_DEPENDENCY_CYCLE`

Follow the reported cycle and remove a dependency edge. Move a relationship
to `suggests` only when the other package is genuinely optional.

## Registries

### `ASK_REGISTRY_NOT_FOUND` · exit 1

Check the qualifier or `--registry` name against `agent-skills registry list`.

### `ASK_REGISTRY_UNAVAILABLE` · exit 1

Check connectivity, authentication and Git availability. An explicit registry
request can fail even if other sources are healthy. Unqualified lookup can skip
a failing source. Run `agent-skills doctor` to check each registry.

### `ASK_REGISTRY_INVALID_INDEX` · exit 1

The index is missing, malformed or lacks the appropriate package location.
Check the [registry protocol](../../registry/README.md) or contact its maintainers.

### `ASK_REGISTRY_DUPLICATE` · exit 1

Registry names must be unique. Inspect the existing entry before adding another.

## Security · exit 5

Stop before retrying. Preserve the error, source and expected and actual hashes
where available. See the [private reporting process](../../SECURITY.md#reporting-a-vulnerability).

### `ASK_INTEGRITY_MISMATCH`

The payload differs from the index digest or an HTTP registry supplied a different
package name or version. Verify the registry and release with its maintainer.

### `ASK_LOCKFILE_MISMATCH`

The bytes for a locked version changed. Restore the original release or obtain
a reviewed replacement under a new version. Updating to the same version still
checks the recorded hash.

### `ASK_UNSAFE_PATH`

A path violates the [shared path rules](../core/src/domain/path-safety.ts).
Check for escaping, absolute, reserved or otherwise unsafe names.

### `ASK_UNSAFE_ARCHIVE`

The archive has an unsupported entry type, duplicate path or excessive size,
entry count or compression ratio. Inspect its source and rebuild it from trusted files.

### `ASK_INSECURE_TRANSPORT`

The HTTP client rejected the URL. Use HTTPS for remote registries and payloads.

## Agents · exit 6 or 1

### `ASK_NO_AGENT_DETECTED` · exit 6

Check `agent-skills agents` and enabled adapters. Select a target explicitly
with `--agent claude` or `--agent codex` if detection lacks strong evidence.

### `ASK_UNKNOWN_AGENT` · exit 1

Use a registered [agent ID or alias](README.md#targets-and-scope).

### `ASK_AGENT_INCOMPATIBLE` · exit 1

This code represents incompatible agents. The install command normally reports
excluded agents and unsupported package kinds as skipped targets with warnings.

## Installation · exit 1

### `ASK_ALREADY_INSTALLED`

This code represents an existing installation. A normal repeat install of the same
unmodified version reports `unchanged`.

### `ASK_NOT_INSTALLED`

Check `agent-skills list` for a managed installation under the requested name,
agent and scope. An unmanaged directory cannot be removed through the CLI.

### `ASK_MODIFIED_INSTALL`

Install or update found an unmanaged destination or a changed or missing tracked
file. Back up local work before using `--force` to replace the destination.
Uninstall normally preserves modified tracked files and reports them.

### `ASK_INSTALL_FAILED`

A filesystem operation prevented installation, for example a cross-device rename.
Check the destination, any reported backup path and earlier targets in the command.
Compare installed versions with the lockfile before retrying.

## Filesystem · exit 1

### `ASK_PERMISSION_DENIED`

Check directory permissions and files held open by other processes. Use project
scope if the global destination is unwritable.

### `ASK_IO_ERROR`

Check the reported path, available disk space and metadata. Run
`agent-skills doctor --offline` to inspect local state.

## Internal · exit 1

### `ASK_INTERNAL`

[Open an issue](https://github.com/robsonkades/agent-skills/issues) with the
command, CLI version and redacted diagnostic output. Report possible vulnerabilities
privately.
