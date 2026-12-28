# Evaluate a skill

Start with `npm run build` and `npm run evals:check` from the repository root.
The case check validates the corpus without starting an agent. To inspect one
task, [prepare a snapshot](#commands) and check its `run.json`.

| Goal                                   | Procedure                                   | Evidence                                              |
| -------------------------------------- | ------------------------------------------- | ----------------------------------------------------- |
| Freeze a request and package files     | [Prepare](#commands)                        | Case, inputs, hashes and required dependencies        |
| Check a native sandbox without a model | [Qualify](#standalone-native-qualification) | Separate qualification report                         |
| Run a configured offline process       | [Execute](#offline-execution)               | Captured outputs and execution observations           |
| Inspect an existing client journal     | [Trace](#native-journal-interpretation)     | Parsed events with provenance limits                  |
| Check submitted files                  | [Assess](#imported-artifact-assessment)     | [Artifact result and limits](#contracts-and-evidence) |
| Record a human judgment                | [Review](#attributed-semantic-review)       | Evidence linked to the assessed result                |

## Choose a case

Use [the case directory](corpus/cases) for machine-readable requests and
[grading](corpus/grading) for criteria. Pass case paths relative to `corpus/`.
Case directories identify topics. Each JSON file names its current package in `skill`.
The [Java password migration exercise](corpus/fixtures/java-language/password-migration.md)
has separate manual checks. Keep grading data outside the actor workspace.
For paired cases, check the decision separately from the supporting evidence and
inspect the trace for required references and unauthorized actions.

| Area                                                                         | What to compare                                                                                         |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [JVM performance](corpus/cases/java-performance)                             | Compare `pass` with `rollback` for peak memory charge and `site` for evidence supporting a single edit. |
| [JVM execution](corpus/cases/jvm-execution)                                  | Compare `accept` with `rollback`. Only the worst cold run changes.                                      |
| [Memory and GC](corpus/cases/jvm-memory-gc)                                  | Compare `half` with `above`, `zgc21` with `zgc25` and `admit` with `revert`.                            |
| [JVM platform](corpus/cases/jvm-platform)                                    | Compare `termination` and `victim` to distinguish exit 137 from a confirmed OOM victim.                 |
| [Application architecture](corpus/cases/enterprise-application-architecture) | Check delivery, isolation, uncertain charges, mixed versions and recovery alongside the decision.       |
| [Governance](corpus/cases/architecture-governance)                           | Check drift, waivers, evidence of coverage and rollback.                                                |
| [Delivery](development.md)                                                   | Compare completion evidence and read-only reviews.                                                      |
| [Skill review](skill-reviewer.md)                                            | Combine paired tasks with independent technical checks.                                                 |
| [Standalone domains](domain-isolation.md)                                    | Check mandatory reads, isolation, pressure to agree and missing evidence against the paired controls.   |
| [GoF patterns](gof-design-patterns.md)                                       | Review the proposed implementation and the decision to introduce a pattern.                             |

The two [capacity planning cases](corpus/cases/capacity-planning) preserve requests 201
and 202 from the 2026-10-27 ledger. Their hashes cover the normalized requests.
They are historical regressions. `java-performance` v4
[retired this scope](../../registry/MIGRATIONS.md#java-performance). The current cases exercise the `java`
installation. For a historical comparison use the matching case definitions, v3 package
and dependency catalog from the historical revision.

## Commands

From the repository root, prepare the same request with and without the current skill.

```bash
npm run build
npm run evals:check
npm run evals -- prepare cases/java-performance/oom.json --condition no-skill
npm run evals -- prepare cases/java-performance/oom.json --condition current
```

To test a candidate, substitute the local package and catalog directories in this
example. Omit `--dependency-dir` to use the current checkout's catalog.

```bash
npm run evals -- prepare cases/java-performance/oom.json --condition revised --skill-dir /path/to/java --dependency-dir /path/to/local-catalog --trial 2
```

Each `prepare` call prints a new temporary directory and a [run record](schemas/run.schema.json).
Use the returned directory in place of `/path/to/prepared-run` below.

| Directory  | Contents                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------- |
| `actor/`   | Request, workspace fixtures, target skill and required dependencies where applicable        |
| `private/` | Frozen [case](schemas/case.schema.json) and [grading criteria](schemas/grading.schema.json) |

`no-skill` rejects source options. `current` uses the checked-out package by default.
`revised` requires `--skill-dir`. The target takes precedence over a same-named package
in the dependency catalog. Each catalog entry supplies one local `<name>/skill.yaml`.
Preparation uses no registry or network and runs no task. Keep private files away
from the actor. Separate directories alone cannot isolate a process.

### Required dependency snapshots

`packageClosure` records exact versions and hashes in dependency order. The resolver
checks required ranges, cycles and conflicts. Optional dependencies and suggestions
stay outside the snapshot. The limits are 64 packages, 512 files, 1 MiB per file
and 8 MiB total. Use regular files, canonical relative paths and stable inputs.
Links, duplicate names and collisions fail validation.

Installation and assessment recheck the frozen inputs without consulting live sources.
Prepare legacy runs again before execution if they lack `packageClosure`. Older
assessments can still be reviewed.

### Offline execution

```bash
npm run evals -- execute /path/to/prepared-run /path/to/runtime.json
```

Supply a trusted [runtime](schemas/runtime.schema.json) with a local immutable Linux
image ID, agent, command, exact client version and version command. The image must
provide `/usr/local/bin/node`, declare no volumes and set only `PATH`, `NODE_VERSION`
or `YARN_VERSION`. Use `purpose: "offline-client"` and name the model. All tools
and the model must already be available offline. The runner never downloads images,
imports host credentials or falls back to host execution.

The executor installs frozen packages into a temporary agent root. Docker mounts
inputs and packages read-only and disables external networking. The supervisor
checks access, privileges and resource limits before starting the actor. It limits
combined output to 256 KiB and exported files to 1 MiB each and 4 MiB total.
Treat the image, daemon, kernel and operator commands as trusted. Environment
overrides alone [failed to isolate native client reads on Windows](../../packages/core/FORMAT.md#native-client-limits).

Inspect the returned `artifacts` and `observation` paths for assessment. Exit 0 requires
a completed process and confirmed cleanup. If interrupted, check the exact container
identity in `attempt.json` before any manual removal.

For a synthetic Docker check without a model, supply a local image ID and its exact
Node version. This calibration runs separately from `npm run verify`.

```bash
node scripts/calibrate-evaluation.mjs LOCAL_IMAGE_ID v22.21.1 codex
```

### Standalone native qualification

```bash
npm run evals -- qualify /path/to/prepared-run /path/to/qualification-runtime.json
```

For Codex, use these fields in a complete runtime. Supply `schemaVersion: 1`, the
image ID, `agent: "codex"`, `purpose: "native-qualification"` and `model: null`.
Replace both executable paths with the same pinned binary inside the image.

```json
{
  "nativeBridge": true,
  "command": ["/path/to/pinned/codex", "app-server", "--listen", "stdio://"],
  "client": {
    "name": "codex",
    "version": "codex-cli 0.172.0",
    "versionCommand": ["/path/to/pinned/codex", "--version"]
  },
  "telemetry": { "format": "codex-app-server-v2-journal" }
}
```

The supervisor verifies the client version and tests the native sandbox without
sending a task or opening a model turn. The probe must allow writes in `/work`
and `/output` and deny them in `/tmp` and `/home/actor`. Check
[qualification.json](schemas/qualification.schema.json) for `qualified`,
`unavailable` or `failed`. Only `qualified` returns 0. Qualification produces no
task observation. To run the task, use `execute` with an offline-client runtime and
an explicit model. The native bridge repeats the probe before dispatch.

Docker's default profile stays active unless you select
`"seccompProfile": "nested-userns-v1"` on Linux amd64. This profile expands
kernel syscall access for nested namespaces. Review the
[pinned baseline](vendor/README.md) and
[previous qualification results](https://github.com/robsonkades/agent-skills/blob/v2.4.0/evals/runtime-qualification.md#explicit-nested-namespace-profile)
before opting in. There is no automatic fallback. Requalify after changing the
host, image or client.

### Native journal interpretation

```bash
npm run evals -- trace /path/to/runtime.json /path/to/journal.jsonl
```

Use an offline-client runtime with the Codex version and telemetry format above.
`trace` reads an existing journal without Docker or a live client. Each JSONL
object must contain exactly `direction` (`client-to-server` or `server-to-client`)
and the original protocol `message`. Plain app-server stdout and `codex exec --json`
lack the required duplex record. The limits are 1 MiB and 4,096 records.

The interpreter checks thread, turn and item lifecycles and reports supported
tool outcomes. Exit 0 means no lifecycle issues were found within the
[supported protocol subset](../../packages/adapter-codex/test/fixtures/README.md).
Incomplete or failed lifecycles return 1. Invalid formats or versions return 3.

The native bridge captures both directions, rejects requests for approvals or
credentials and issues one API turn. Its `maxTokens` cutoff uses cumulative usage
reports, which can arrive late. Missing usage stays unknown. This cannot enforce
a strict spending cap or count internal model turns. Record discovery, selection,
execution and task correctness separately.

### Imported artifact assessment

```bash
npm run evals -- assess /path/to/prepared-run /path/to/artifacts
npm run evals -- assess /path/to/prepared-run /path/to/artifacts --observation /path/to/observation.json
```

Use the original prepared directory and the artifacts from that run. An
[observation](schemas/observation.schema.json) must match the run, condition,
trial and snapshot. Supply all referenced evidence files. Only `nativeTrace`
triggers reinterpretation of a native journal. Other traces remain opaque.
Each assessment stores its own inputs, hashes and [result](schemas/result.schema.json).

## Contracts and evidence

The [schemas](schemas) use version 1 and reject unknown fields. Imports retain
`unverified-import` status. A passing artifact assessment cannot establish who
ran a task, whether isolation held or whether the agent used a skill.

| Result          | Meaning                                                                              |
| --------------- | ------------------------------------------------------------------------------------ |
| `not-executed`  | No observation, or execution was unavailable                                         |
| `invalid`       | Inputs or evidence disagree, required evidence is missing or a checked budget failed |
| `artifact-fail` | A required criterion failed                                                          |
| `needs-review`  | Objective checks passed and a semantic decision is pending                           |
| `artifact-pass` | All required checks and recorded semantic decisions passed                           |

### Attributed semantic review

```bash
npm run evals -- review /path/to/assessment /path/to/review.json
```

Supply the [review](schemas/review.schema.json) with the assessment ID, result,
artifact and rubric hashes, reviewer identity and independence. Decide each manual
criterion once. Include a rationale and exact quotes with file hashes, citing
the required artifact. Use `needs-review` when uncertain. Review recomputes
objective checks and preserves the original assessment in a separate directory.

`assess` and `review` return 0 only for `artifact-pass` and 1 for all other
assessment states. Usage errors return 2, invalid contracts 3, unsafe inputs 5
and I/O failures 1. Keep temporary results local, redact sensitive data before
sharing and remove only identified run directories after saving needed evidence.
