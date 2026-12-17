# Runtime qualification — 2026-11-30

The six synthetic container scenarios now pass for both adapter layouts. Native Codex
startup and isolated discovery were also exercised. **No model completed a request, and
F05/G05 and G11 remain open.** This checkpoint qualifies the observed local process
boundary and, with explicit `nested-userns-v1`, native standalone tool execution; it does
not establish skill effectiveness or model integration.
An earlier standalone command probe failed at native namespace creation. Native bridge
execution now requires that probe to pass before dispatching any model task.
The latest continuation qualifies the real command with a pinned per-container syscall
profile. The daemon-default control still fails; no automatic fallback or global setting
change was introduced. Its additional kernel exposure and adversarial checks are documented below.

## Environment and swap diagnosis

Windows/WSL2, kernel `6.18.58.1-microsoft-standard-WSL2`, Rancher Desktop Docker client
`29.9.3-rd`, Engine `29.9.2`, cgroup v2 with the cgroupfs driver. The existing Rancher
installation was started with its existing settings. The first calibration reproduced
`memory.swap.max=max` and stopped before the actor; its owned container was removed.

Before that attempt, `/sys/fs/cgroup/openrc.docker/memory.swap.max` did not exist and the
daemon reported `SwapLimit=false`. After container creation, the file and delegated memory
controller existed, but the daemon still reported false. With no containers running,
restarting only the Docker service changed `SwapLimit` to true. Fresh containers then
reported `memory.swap.max=0` under the same requested limits. This sequence supports a
stale startup capability detection diagnosis; it is not a kernel replacement or a
persistent configuration fix. A fresh WSL/Rancher startup may require diagnosis again.

No setting, resource limit or probe was weakened. The harness does not restart Docker or
change host configuration automatically. Check the actual container cgroup on every run:
Docker documents that equal positive memory and memory-plus-swap limits prohibit swap,
but the host must support enforcement. See [Docker's resource constraints](https://docs.docker.com/engine/containers/resource_constraints/).

## Native image provenance

The existing Node image remained pinned to local ID
`sha256:8c3a0351e2535c75b4f15dcdd918612e419e829306291a93ddce97f4746581bd`.
An additional local image used the official Linux package
`@openai/codex@0.172.0-linux-x64`, obtained with `npm pack` into a fresh temporary build
directory, without a global installation or lifecycle-script execution.

- npm tarball: `openai-codex-0.172.0-linux-x64.tgz`.
- Verified tarball integrity: `sha512-YJq6Wz3PFXV5LZ0OQc3/o+gpM3pLmQ/8n8uM2zF/m0O/8zED+uSPT8Ln1KGRrqR8Q6eon9YdWlhueAunVTZ+eg==`.
- Observed client version: `codex-cli 0.172.0`.
- Resulting local image ID: `sha256:034d7d4c6020fd0195382d53b0136c75891f3a2d71050c0c81c39e0b7b0a13f6`.

The build context contained only that tarball and this Dockerfile, with a `.dockerignore`
excluding every other file:

```dockerfile
FROM node:22.21.1-bookworm-slim@sha256:25b3eb23a00590b7499f2a2ce939322727fcce1b15fdd69754fcd09536a3ae2c
ADD openai-codex-0.172.0-linux-x64.tgz /opt/codex/
RUN ln -s /opt/codex/package/vendor/x86_64-unknown-linux-musl/bin/codex /usr/local/bin/codex
```

Build used `docker build --pull=false --network=none --iidfile native-image-id.txt .`.
Rebuilds must retain their own inspected image ID; identical input versions do not promise
an identical builder-produced ID. The image contains no credentials, configured provider
or model. No image or package was published.

## Actor state ownership repair

The first native attempt passed the old boundary checks and client version check but
failed to create `/home/actor/.codex/state_5.sqlite`. Docker had created the intermediate
configuration directory as root when mounting its nested readonly skills directory.

The executor now derives the configuration parent from the adapter's target and gives it
an actor-owned, 32 MiB, `noexec,nosuid,nodev` tmpfs with mode 700. The readonly skill bind,
separate supervisor UID and capabilities remain as before. No agent-specific branch or
host configuration write was added. The effective-configuration validator rejects missing,
extra or altered writable mounts, including a writable overlay over the skill root.

Before launching a client, probes now verify state creation/read/removal in the temporary
home and configuration parent, and denied writes to the skill root and every installed
entrypoint. The calibration's synthetic actor independently exercises those operations.
The regression failed before the repair and passed after it for both adapter layouts.

## Observed results

| Exercise                                                    | Result                                                               | Limit of the evidence                                                                             |
| ----------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Six process scenarios, Codex layout                         | 6/6 passed; 31 checks without skills, 49 with nine packages          | Node synthetic actors; no model                                                                   |
| Six process scenarios, Claude layout                        | 6/6 passed; cleanup confirmed for every attempt                      | Claude directory projection only; no Claude client launched                                       |
| Native `initialize`, ephemeral `thread/start`, `turn/start` | Accepted by the real Codex 0.172.0 client; 49 boundary checks passed | No provider access; supervisor terminated at 10 seconds; attempt remains failed, token usage null |
| Native `skills/list`, empty condition                       | Zero skills, no listing errors                                       | Readonly discovery only                                                                           |
| Native `skills/list`, current condition                     | Exactly the nine frozen packages, no listing errors                  | Availability only; no selection, loading or task-success claim                                    |
| Native sandbox qualification, empty and current conditions  | Both stopped before any thread/turn; `unavailable` / `not-executed`  | Bubblewrap namespace creation denied; no command body or model task ran                           |

The six scenarios are empty installation, required dependency closure, deadline, excessive
stdout, hostile output symlink and orphan process cleanup. Expected failures are successful
calibration checks, not successful actor tasks. Every created container was removed.

The readonly discovery probes initialized the client and sent
`skills/list` with `cwds: ["/work"]` and `forceReload: true`, then closed stdin. They sent
no thread/turn requests. Their installed catalog matched the captured dependency closure,
and no real user skills appeared in either condition. These observations do not change
the executor's general `activation` fields, which remain unknown without per-run evidence.

The native client logged an attempted write of bundled system skills to the readonly
catalog, and a fallback to bundled bubblewrap. Both diagnostics were retained; the catalog
was not made writable. The standalone command continuation below resolves the prior
uncertainty about whether this runtime can currently launch native tools.

The real incomplete startup journal is retained as
[a replay fixture](../packages/adapter-codex/test/fixtures/app-server-0.172.0-offline-start.jsonl),
with provenance in [its README](../packages/adapter-codex/test/fixtures/README.md).
The replay is deterministic and launches no client. It must stay incomplete and report
unknown usage. Local calibration/discovery records and the failed attempt before the
state repair are listed in [the continuity log](../docs/skill-modernization-context.md).
Reassessment of the native timeout retained `invalid` and `unverified-import`, including
the missing usage and incomplete-turn reasons. It did not convert startup into task success.

At the startup/discovery checkpoint, `npm run verify` passed with 561 tests in 73 suites, no failures or skips, including the
state-ownership/hostile-mount regression and real startup replay. The catalog remains at
305 packages with zero errors or warnings; skill contents and the registry are unchanged.

## Native command qualification continuation

A separate initialization plus `command/exec`, with no thread, model or prompt, attempted
to run a trivial in-image Node command under the same `workspaceWrite` policy used for
tasks. The real Codex response had `exitCode: 1`, empty stdout and bubblewrap's diagnostic
that it had no permission to create a namespace. The Node command never started.
The daemon reported an active Rancher seccomp profile and the WSL kernel exposed a
nonzero user-namespace limit. These observations do not isolate the precise restriction;
the diagnostic's generic sysctl suggestion is not a verified remedy for this environment.
No sysctl, seccomp profile, capabilities, privileges or host settings were changed.

The adapter now supplies a pure qualification controller alongside the task controller.
The supervisor always runs it first when `nativeBridge` is enabled. Its bounded command
must round-trip files in `/work` and `/output`, remove them, and observe denied writes in
`/tmp` and `/home/actor` under the native policy. A fresh challenge binds the exact result;
there is no task prompt or model request in this session. The command timeout is 1.5 seconds,
output is capped at 4 KiB, and the session deadline is five seconds. Both the command and
client process must succeed. The task uses a separate client process after a passing probe.

Real runs through this gate passed 31/31 outer checks without skills and 49/49 with the
nine frozen packages, then stopped at the same native namespace denial. Their actors stayed
null, token usage stayed unknown, all containers were removed, and independent assessment
returned `not-executed` with `unverified-import`. Qualification bytes are captured separately
from task telemetry. This prevents an environment failure from becoming a failed skill trial.

The actual server response stream is retained as
[a replay fixture](../packages/adapter-codex/test/fixtures/app-server-0.172.0-sandbox-denied.jsonl),
with provenance and schema hashes in [its README](../packages/adapter-codex/test/fixtures/README.md).
Deterministic regressions cover native denial, forged success/challenges, missing preflight,
callbacks, unrequested task events, write-policy failures, process transport and classification.
Synthetic successful replies qualify the controller only; successful native sandbox execution
remains unavailable in this runtime.

After this continuation, `npm run verify` passed **571 tests in 73 suites**, with no
failures, cancellations or skips. The ten added regressions cover the preflight controller,
probe program, real denial replay, transport and executor integration. Build, architecture
boundaries, lint, formatting, registry and version checks passed. The 305-package catalog
remains unchanged; 107 local links in the nine updated documents resolve.

## Namespace diagnosis and standalone qualification

Read-only inspection found the daemon's active profile at
`/etc/rancher-desktop/seccomp.json`, whose original SHA-256 was
`536529b665dd0972c37bfb569f5d4ac8a53592e7b00752bc39ff063ca9864c74`.
It denies `unshare` and namespace-bearing `clone` without `CAP_SYS_ADMIN`; that capability
is absent from this container. A separate `/usr/bin/unshare --user --map-root-user` probe
under the unchanged boundary returned `Operation not permitted`. The profile is sufficient
to block the required namespace; this does not prove that every other host requirement
would pass if that restriction were absent. The nonzero user-namespace limit alone was
therefore insufficient evidence of compatibility.

The pinned binary's `features list` exposed deprecated `use_legacy_landlock`. A controlled
comparison changed only that command-line feature, with the same image, outer boundary and
fixed probe: the default backend returned exit 1 at namespace creation, while Landlock
returned exit 101 before the command body, refusing the restricted filesystem policy.
The [version-pinned upstream guard](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/linux-sandbox/src/linux_run_main.rs#L435-L441)
requires bubblewrap for this policy to isolate app-server sockets, consistent with the
observed refusal. The alternative is not supported by this executor's command allowlist.
No host setting or container privilege/profile was changed, and no new backend was enabled
persistently. The extracted refusal response is retained in the adapter fixtures.

`npm run evals -- qualify RUN_DIR RUNTIME_FILE` now performs environment qualification
alone. Its runtime requires purpose `native-qualification`, `model: null`, the pinned native
bridge and telemetry format. Success ends before task dispatch. A separate versioned report
binds execution and capture hashes; it contains no model usage or task success claim and
cannot be used as an observation. Existing task preflight still runs independently each time.

The actual CLI was exercised with empty/current package conditions against two pinned images:

| Client                           | CLI outcome                               | Evidence limit                                                                              |
| -------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| Native Codex 0.172.0             | Exit 1, `unavailable`, in both conditions | Same namespace denial; no task or model                                                     |
| Explicit synthetic protocol peer | Exit 0, `qualified`, in both conditions   | Verifies the successful supervisor path stops before task dispatch; no native sandbox claim |

All four runs passed 31/49 outer checks, retained null actors and native task telemetry,
produced no task observation, and removed their containers. The synthetic image
`sha256:40e02f5204e3fa6ccc6115a93460b03154219d8537fc3ab29ff903bb48ce91e0`
uses the same pinned Node base and contains only the existing peer/fixture plus a version
wrapper. It emits synthetic command results and never executes their command text. It is
not a replacement native client. Its temporary build recipe and all comparison/CLI captures
are listed in the continuity log.

`npm run verify` passed **578 tests in 73 suites**, with no failures, cancellations or
skips, including seven new regressions for qualification-only execution, CLI isolation,
purpose separation, hostile results and the observed legacy refusal. Both maintained
evaluation cases passed `evals:check`. The catalog/registry are unchanged, all evaluation
containers were removed, and 119 local links in ten updated documents resolve.

## Explicit nested namespace profile

The same image and fixed qualification command were compared with pinned Moby default
rules and controlled additions. Default rules stopped at namespace creation; admitting
the namespace operations reached the denied mount; adding `mount` reached the denied
`pivot_root`. With `pivot_root` and `umount2`, the real command passed. Removing either
of those last two calls reproduced its corresponding denial. Restricting `clone` to
exactly `SIGCHLD | NEWNS | NEWUSER | NEWIPC | NEWPID | NEWNET` retained success.

The optional runtime field `seccompProfile: nested-userns-v1` now selects that explicit
Linux amd64 policy. [Its baseline and attribution](../scripts/evaluation/vendor/README.md)
pin Moby commit `a0fa70805f742f7da15b367770d802ea2a86c68b`, original SHA-256
`3320527d4568265ac97a077609b1bfd4cfd0d789eeb9239b7e094b1526675406`.
The derived policy SHA-256 is
`24ba9b972d6d8dac8fb3cc3d2b2733c8460d9a46e9b58a0bff8fc0c900d64fc0`.
Its only additional operations are that exact `clone`, `unshare(CLONE_NEWUSER)`,
`mount`, `pivot_root` and `umount2`. Unsupported profiles/architectures are rejected,
and the entire effective Docker policy must match before starting the container.
Runtime, implementation and execution hashes retain the selection and exact bytes.

This increases kernel syscall exposure compared with the daemon default; it is not an
equivalent security policy. Docker describes seccomp's role in reducing attack surface
and the risk of enabling unprivileged namespaces in its
[seccomp documentation](https://docs.docker.com/engine/security/seccomp/) and
[security analysis](https://docs.docker.com/engine/security/non-events/).
The actor retains zero outer effective capabilities; the supervisor still has only
`KILL`, `SETUID`, `SETGID`. Readonly root/binds, no external network, cgroup limits,
bounded capture, no-new-privileges and process/container cleanup stay mandatory.
No daemon profile, sysctl, host installation or real agent configuration was changed.
No `SYS_ADMIN` outer capability, privileged container, `unconfined` or automatic fallback
was added. Inherited mounts retain their protections; nested namespaces can create their
own mounts, still bounded by the outer resources. These probes are not a kernel security proof.

| Exercise                                      | Observed result                                       | Scope                                                                                                                                |
| --------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Real CLI, daemon default, empty/current       | Both `unavailable`, exit 1; 31/49 outer checks passed | Original namespace failure preserved                                                                                                 |
| Real CLI, explicit profile, empty/current     | Both `qualified`, exit 0; 31/49 outer checks passed   | Native command ran; no model/thread/turn or task observation                                                                         |
| Nested namespace adversary, empty/current     | 29/38 checks passed                                   | Root plus `SYS_ADMIN` only inside the child namespace could not change protected outer mounts, read host canaries or join namespaces |
| Six synthetic scenarios, Codex/Claude layouts | 6/6 passed for each layout                            | Process/resource/export checks; no native Claude client                                                                              |

The adversary deliberately retained a child namespace's administrative capability while
the outer actor remained UID 10001 with no effective caps. Remounting `/input` or skills
as writable, making `/work` executable, and `setns` all failed. Input, harness and every
installed entrypoint remained readonly; host/grader paths remained absent, network had
only loopback, RAM stayed 512 MiB, swap zero and PIDs 64. All owned containers were removed.

The real passing incoming stream is retained as
[a replay fixture](../packages/adapter-codex/test/fixtures/app-server-0.172.0-sandbox-qualified.jsonl).
The journal reports the exact challenge, two successful file round trips and two denied
writes. Task actors and native task telemetry stay null, with no observation file.
The local recipes, captures and calibration directories are recorded in
[the continuity log](../docs/skill-modernization-context.md#f05-continuado--perfil-explícito-e-ferramenta-nativa-qualificada).
Requalification is required on other hosts, images or client versions.

`npm run verify` passed **584 tests in 73 suites**, with zero failures, cancellations or
skips. Six new regressions cover explicit policy staging/evidence, hostile effective
profiles, architecture restrictions, absence of automatic fallback, default/explicit
policy separation and replay of the real passing command. Build, dependency boundaries,
lint, formatting, registry and version checks passed. Both evaluation cases passed
`evals:check`; the 305-package catalog and registry remain unchanged. All 131 local links
in the eleven touched documents resolve. The daemon profile's hash remained unchanged.

## Remaining work

Define the provider/model and tool policy, qualify the complete task lifecycle, enforce the
remaining spend/internal-turn limits, and calibrate semantic judgments before a small
behavioral trial. Provider access is still disabled. No credentials were requested or
imported, and no paid call or catalog-wide trial was made. The current image, captures
and tests establish runtime/startup/discovery observations, not an efficacy measurement.
