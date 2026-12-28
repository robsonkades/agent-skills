# Security Policy

## Reporting a vulnerability

**Do not open a public issue.**

Report privately through
[GitHub Security Advisories](https://github.com/robsonkades/agent-skills/security/advisories/new).

Please include what the issue is, how to reproduce it, and what an attacker gets. Include the CLI
version and affected registry or package. Redact credentials and private paths.

| Response                                              | Target         |
| ----------------------------------------------------- | -------------- |
| Acknowledgement                                       | 48 hours       |
| Initial assessment                                    | 5 working days |
| Fix or mitigation for a confirmed high-severity issue | 30 days        |

We will keep you informed, credit you in the advisory unless you prefer otherwise, and
coordinate disclosure timing with you.

## Threat model

A skill can influence an agent that has access to your repository and tools.
Review the instructions, scripts and source before enabling a package. The installer
copies package scripts as data and reads workflow metadata without executing the
workflow. An agent can later act on that content.

Integrity checks detect differences from a trusted digest. The CLI does not
authenticate authors or verify package signatures. A compromised source that can
change both a package and its index can supply matching hashes. A project lock
adds an independent check for the same version when the lockfile itself is trusted.

## Controls

| Area                                                                  | Behavior                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Package paths](packages/core/src/domain/path-safety.ts)              | Reject paths escaping the package, absolute and drive paths, UNC paths, Windows reserved names, alternate data streams, control characters and trailing dots or spaces.                                                                              |
| [Directory loading](packages/core/src/application/package-loader.ts)  | Check for symbolic links while walking package files. Default limits are 2,000 files and 32 MiB.                                                                                                                                                     |
| [Archive reader](packages/node/src/archive.ts)                        | Limit entry count, individual entry size and total expansion while reading.                                                                                                                                                                          |
| [Archive extraction](packages/installer/src/safe-extractor.ts)        | Accept regular files and directories. Reject links and duplicate file paths. Default package limits are 2,000 files, 32 MiB and a 200:1 compression ratio.                                                                                           |
| [HTTP driver](packages/registry/src/http-registry.ts)                 | Check the payload's name and version against the request. The [HTTP client](packages/node/src/runtime.ts) checks the requested URL and permits plaintext for loopback or with the explicit development override. Git sources use the Git executable. |
| [Installation](packages/core/src/application/install-skills.ts)       | Compare the [content digest](packages/core/FORMAT.md#integrity) with a supplied index hash and any lockfile hash for that version before installing the package.                                                                                     |
| [Replacement and removal](packages/installer/src/atomic-installer.ts) | Stage beside the destination, attempt rollback if the replacement rename fails and use receipt hashes to detect local changes.                                                                                                                       |

The [adversarial fixtures](packages/installer/test/security.test.ts) cover hostile
paths and archive entries. See the [installation lifecycle](ARCHITECTURE.md#5-installation-lifecycle)
for the limits of rollback.

## Operational precautions

- Review the selected source before installing. If a registry lookup fails, a later
  source can answer for the name. Use `--registry` to restrict unqualified lookups.
  Marking a registry `--untrusted` does not prevent installation.
- Keep local files outside managed package directories. Replacement swaps the entire
  destination. Receipts track only installed files. Back up changes before `--force`.
- Investigate [integrity failures](packages/cli/ERRORS.md#security--exit-5) before updating
  pins. Keep the original lockfile and the expected and actual digests.
- Treat `capabilities` as informational. Set actual permissions in the agent and
  its execution environment.

## Supported versions

The published support policy covers 1.x and excludes releases before 1.0.
The [release history](CHANGELOG.md) also lists 2.x releases. Report issues with
the exact affected version so maintainers can assess the relevant release line.
