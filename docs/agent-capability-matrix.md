# Installed metadata capability matrix

Snapshot: **2026-11-29**, G03/F03 implementation, Windows, Node v25.6.1. This matrix
describes the adapters' current projection contract. Host support and preservation by
this package manager are separate facts. An upstream feature is not automatically a
supported package field.

## Sources and evidence levels

- [Claude Code skills documentation](https://code.claude.com/docs/en/skills), inspected
  on the snapshot date, documents invocation controls, tool permissions and additional
  fields such as `context`, `agent`, `model` and `hooks`.
- [OpenAI skills documentation](https://learn.chatgpt.com/docs/build-skills), inspected
  on the same date, documents presentation, `policy.allow_implicit_invocation` and tool
  dependencies in `agents/openai.yaml`. Its presentation fields include `brand_color`,
  which the current adapter does not project.
- Local binaries identified themselves as **Claude Code 2.1.261** and
  **codex-cli 0.172.0**. Version/help probes succeeded. These identify the clients;
  they do not prove behavior for every documented field.
- [Claude adapter tests](../packages/adapter-claude/test/adapter.test.ts) and
  [Codex adapter tests](../packages/adapter-codex/test/adapter.test.ts) inspect projected
  documents and validation issues. [CLI integration tests](../packages/cli/test/cli.test.ts),
  under `installed metadata compatibility`, inspect files written by `AtomicInstaller`
  with isolated configuration and no native agents on `PATH`.

The catalog inspected at this checkpoint contains 305 skills, all with only `name` and
`description` in their entrypoint frontmatter and none shipping `agents/openai.yaml`.
The new rejection cases are fixtures; no current catalog policy loss was established.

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

Adapters return issues through the existing `AgentAdapter.validate` contract. No new
port, write path, public `ASK_*` code or exit-code category is introduced.

| Rules                                                             | Severity and purpose                                                                                    |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `claude.frontmatter.unsupported`, `codex.frontmatter.unsupported` | Error: a frontmatter field would disappear; unknown fields are not presumed harmless                    |
| `claude.frontmatter.omitted`, `codex.frontmatter.omitted`         | Warning: known descriptive fields would disappear                                                       |
| `codex.metadata.unsupported`                                      | Error: authored sidecar capability or interface value is outside the projection contract                |
| `codex.metadata.type`                                             | Error: source metadata or interface is not a mapping                                                    |
| `codex.metadata.yaml`                                             | Error: invalid YAML, duplicate keys, unsupported tags or excessive alias expansion                      |
| `codex.metadata.path`                                             | Error: a differently cased sidecar name could alias the generated file on a case-insensitive filesystem |
| `codex.metadata.regenerated`                                      | Warning: authored interface presentation is replaced                                                    |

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

## Versioned native observations and limits

| Client              | Executed observation                                                                                                                                                                                                                                                                                           | What remains unverified                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Codex 0.172.0       | A fixture installed through the real package-manager CLI under temporary `CODEX_HOME/skills` was returned by app-server `skills/list`. It exposed the authored frontmatter short description and generated display name, short description and default prompt. The protocol schema came from that same binary. | Icon rendering, implicit/explicit invocation, policy enforcement, dependency availability, full-catalog discovery and other client versions |
| Claude Code 2.1.261 | `--version` and `--help` succeeded. Installed skill and command metadata are covered by package-manager integration tests.                                                                                                                                                                                     | Native parsing/selection and runtime enforcement of those fields; help did not expose a supported offline skill-inspection command          |

The Codex discovery probe was **not fully isolated for reads**: despite temporary
`HOME`, `USERPROFILE`, `CODEX_HOME`, configuration and application-data variables, it also
listed skills under the Windows user's real `.agents/skills`. The process was stopped
after the listing. Its positive observation for the temporary fixture is useful, but it
is not evidence of hermetic native discovery. No model request or skill execution was
issued. Future behavioral probes need a separately verified host-isolation boundary;
environment overrides alone did not establish one for this client/version.

Repository tests remain hermetic through their existing CLI helper and do not launch
either native client. The native probe did not change adapter roots or install into the
real agent directories. Temporary logs are identified in the
[continuity record](skill-modernization-context.md); the observations above are the
durable record if those logs are removed.

Validation is based on the adapter contract, not detected client versions. A missing or
unknown client version therefore does not bypass loss diagnostics, and a successful
projection is not a compatibility certification. Existing parsed minimum-version fields
remain outside this change; enforcing known-compatible, known-incompatible and unknown
version outcomes is tracked separately as G13/F07. Linux/macOS, other versions and
behavioral model trials were not exercised by the G03 checkpoint above.

### Isolated Linux continuation — 2026-11-30

After qualifying the container and repairing ownership of its temporary native state,
Codex 0.172.0 `skills/list` returned zero skills for an empty installation and exactly the
nine frozen packages for the current `capacity-planning` closure. Both lists had zero
parsing errors, and no real user skills were visible. This supports discovery of those
packages in the tested Linux image, not full-catalog discovery or selection/execution.

The real client's initialization and ephemeral thread/turn startup were also captured;
the turn remained incomplete without provider access and was killed at the deadline.
The subsequent standalone native command probe failed at bubblewrap namespace creation,
before its command body ran. The native bridge now checks this before a model task and
retains failure as an unavailable runtime. Model behavior and the
bundled-system-skill policy remain pending. Follow-up inspection identified the daemon's
seccomp namespace restriction; the pinned client's legacy Landlock backend also refused
the required filesystem policy. The standalone `evals qualify` command now records these
environment checks without selecting a model or generating a task observation.
With the explicit `nested-userns-v1` per-container profile, real standalone tool
qualification subsequently passed in both conditions, with 31/49 outer checks. The
daemon-default control still failed. The profile expands kernel syscall exposure, is
limited to the tested amd64 policy and never selected automatically. This qualifies
the fixed tool probe only; it does not establish skill selection or model behavior.
The synthetic process calibration passed both adapter layouts; no native Claude client
was run. See [image identities and evidence limits](../evals/runtime-qualification.md).
