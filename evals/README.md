# Evaluation inputs, offline execution and artifact reviews

This F05 foundation provides versioned cases, fresh input snapshots, an offline container
process executor, artifact assessment and attributed semantic reviews. **F05/G05 and G11
remain open.** The six-scenario process calibration now passes for both adapter layouts,
and the real Codex 0.172.0 client has been checked for isolated startup and discovery.
No model trial or skill improvement is established. Required dependency snapshots, an
opt-in interpreter and a supervisor-owned bridge are implemented. Native standalone tool
qualification now passes with the explicit `nested-userns-v1` profile; provider/model
integration and semantic calibration remain unfinished. See the
[runtime qualification checkpoint](runtime-qualification.md).
The standalone `qualify` command needs no model selection or provider setup. It checks
the native sandbox and writes its own report, never a task observation.

The two initial regression cases preserve historical `capacity-planning` requests 201 and
202 from the local 2026-10-27 evaluation ledger. They contrast Kubernetes 1.30 Resource
CPU with application-only ContainerResource CPU. Prior responses and grades were not
imported. The request hashes are retained in the case definitions; tests verify them after
line-ending normalization. These are known development/regression cases, never holdouts.

The [JVM performance cases](cases/java-performance) exercise missing telemetry, allocation
versus retention, flag compatibility, JIT attribution, benchmark validity and scope boundaries.
The `pass` and `rollback` cases vary only peak memory charge. The `site` case asks whether
the evidence supports testing one edit. Grade the Boolean in `decision.json` separately
from the evidence and verification in `report.md`. Check the trace for reference selection.
These synthetic regression cases and grader checks do not establish model performance.

The [JVM execution cases](cases/jvm-execution) cover compiler identity, missing event
coverage, tier changes, discarded attempts, allocation, OSR, traps, safepoints, code
cache pressure, SIMD and AOT execution. Compare `accept` with `rollback`. Only the
worst cold run changes. Grade the Boolean separately from the evidence, limits and
verification in `report.md`. Inspect the trace for required routes and any attempt
to run commands from supplied logs. Grader tests cannot establish model behavior.

The [JVM memory and GC cases](cases/jvm-memory-gc) exercise missing evidence, container
budgets, retained owners, collector-specific decisions, capture safety and handoffs.
Compare `half` with `above`, `zgc21` with `zgc25` and `admit` with `revert`.
Each pair changes one input. Grade the decision separately from the evidence and
next check. Inspect the trace for required references and unauthorized actions.
These offline cases test the grading contract. Model effectiveness needs measured trials.

The [JVM platform cases](cases/jvm-platform) cover runtime identification, module discovery,
loader retention, compilation evidence, termination, OOME policy, JNI and FFM, startup
caches, native metadata, crash evidence and four specialist handoffs.
Compare `termination` and `victim` to distinguish an ambiguous
137 from a confirmed OOM victim. Grade the Boolean separately from the cited evidence
and next check. Inspect the trace for the applicable references, scope and any attempt
to act on instructions in a log. Keep grading files outside the actor workspace.

The [technical review comparison](skill-reviewer.md) exercises the reviewer through
the [skill engineering guide](../skills/skill-engineering/references/guide.md)
in `skill-engineering`. Its paired tasks use manual judgments and separate domain checks.

The [delivery comparisons](engineering-workflow.md) exercise `engineering-workflow` on
completion evidence and read-only code review. Each pair changes one observation.

The [GoF decision regressions](gof-design-patterns.md) are manual cases for rejecting
speculative Java abstractions, preserving real boundaries and checking release-sensitive
dispatch. Grade the proposed implementation alongside the recommendation.

The [application architecture cases](cases/enterprise-application-architecture) cover
modular deployment, mandatory isolation, lost and duplicate delivery, an uncertain
charge, mixed versions, overload and concurrent expiry. Each case checks one factual
outcome in `decision.json`. Review `report.md` separately against the design and
verification criteria. A correct scalar alone cannot establish a safe design.

## Commands

Build the workspace first because the scripts reuse the production package validator:

```bash
npm run build
npm run evals:check
npm run evals -- prepare cases/java-performance/oom.json --condition current
npm run evals -- prepare cases/capacity-planning/resource-cpu.json --condition no-skill
npm run evals -- prepare cases/capacity-planning/resource-cpu.json --condition current
npm run evals -- prepare cases/capacity-planning/resource-cpu.json --condition revised --skill-dir /path/to/java-performance --trial 2
npm run evals -- prepare cases/capacity-planning/resource-cpu.json --condition revised --skill-dir /path/to/java-performance --dependency-dir /path/to/local-catalog
```

`prepare` creates a new directory under the operating system's temporary directory and
prints its absolute path and run record as JSON. Every call gets a new run ID. Current
and revised conditions snapshot the target and its complete required dependency closure,
using only validated, declared package files. `current` defaults to the repository's owning
skill; `revised` requires an explicit target source. Dependencies come from this repository's
`skills/` unless `--dependency-dir` names another local catalog of `<name>/skill.yaml`
directories. Each directory supplies one version; no registry configuration, network,
global installation or fallback catalog is consulted. The explicit target always wins
over a same-named package in that catalog. `no-skill` reads no package sources and rejects
both source options. A source snapshot is not native discovery or activation evidence.

```text
agent-skills-eval-<unique>/
├── actor/
│   ├── request.md
│   ├── workspace/                  declared task fixtures
│   ├── skill/                      target, only for current/revised
│   └── dependencies/<name>/        frozen required dependencies
├── private/
│   ├── case.json                   frozen case, provenance and budgets
│   └── grading.json                evaluator-only criteria
└── run.json                        hashes, condition, trial, closure and tool identity
```

`prepare` itself executes nothing. Directory separation alone does not isolate an actor.
The separate executor copies declared task inputs into a fresh readonly mount, installs
every frozen package through `AtomicInstaller` in dependency order into a temporary root, and mounts that
root at the adapter's native location. It never mounts the prepared parent, repository,
criteria, sibling runs or real homes. Fixtures are data until an explicitly configured
in-container command acts on them.

### Required dependency snapshots

The production `Resolver`, constructed by the CLI composition root, checks required ranges,
conflicts and cycles. `packageClosure` records policy `required-only`, a deduplicated list
of exact names/versions/package hashes in dependency-first order, and a hash over all package
inputs. Optional dependency edges and `suggests` are excluded deliberately; their original
manifest bytes remain intact. This is a controlled evaluation catalog, not a claim of
parity with installing all optional packages or testing discovery among all 305 skills.

Limits apply across the closure: at most 64 packages, 512 actor files, 1 MiB per file and
8 MiB total. Missing/invalid packages, incompatible versions, cycles, linked inputs and
budget overflows stop preparation. Dependencies are loaded once per preparation. Inputs
must remain quiescent during capture; hashes record captured content, not a filesystem-wide
transaction or source authenticity.

Before installation or assessment, the frozen graph is revalidated without live sources:
identity, declared files, hashes, version ranges, exact membership and order must agree.
Every package must support the selected adapter before installation begins. Execution records
each install receipt and dependency provenance; task mounts exclude the raw package snapshots.
The source catalog can be removed after preparation without affecting installation.

`packageClosure` is an optional additive field in the v1 run schema to keep earlier saved
assessments readable. All new preparations include it, including an explicit empty closure
for `no-skill`. Legacy runs without it can still be assessed/reviewed, but **must be prepared
again before execution**. Calibration no longer bypasses missing required snapshots.

### Standalone native qualification

Use a prepared run to select the empty or frozen package condition, then check the
client environment before choosing a model:

```bash
npm run evals -- qualify /path/to/prepared-run /path/to/qualification-runtime.json
```

Use the same pinned image, agent, client, command and telemetry format as the native bridge
below, with `"purpose": "native-qualification"`, `"model": null` and `"nativeBridge": true`.
A model name is forbidden in this mode. `qualify` refuses task runtimes, and `execute`
refuses qualification runtimes, before Docker access. There is no automatic mode switch.

The supervisor runs the same outer probes, version check and bounded standalone native
sandbox command as task preflight. It stops after that check even when it passes, without
reading a task prompt for dispatch or starting a thread/turn. Client subprocesses and the
owned container are cleaned up. The transport has a fixed 30-second allowance for setup,
probes and shutdown; the native qualification session itself remains bounded to five seconds.

`qualification.json` follows [its separate v1 contract](schemas/qualification.schema.json).
It records `qualified`, `unavailable` or `failed`, hashes the runtime, catalog, execution
record and captured artifacts, and retains `unverified-import` trust. CLI exit 0 means
only that qualification passed; unsuccessful attempts return 1. Validation/security/usage
errors retain their existing exit classes. No `observation.json` is produced, and a
qualification report cannot be supplied as a successful task observation. Cleanup failure,
task output, actor events, missing checks or fabricated qualification metadata prevent success.
Task executions always repeat preflight; a prior qualification is not an authorization cache.

The daemon-default profile still blocks this pinned client's namespace creation, and
legacy Landlock refuses the required filesystem policy. The explicit profile below
qualified the real client in both package conditions. See
[the controlled comparison](runtime-qualification.md#explicit-nested-namespace-profile).

### Explicit nested namespace profile

To select the tested Linux amd64 policy, add `"seccompProfile": "nested-userns-v1"` to the
runtime file. Omitting it retains the daemon-default profile. Failure never retries with
another profile. Other names, arbitrary policy paths and `unconfined` are rejected.

The [pinned Moby baseline](../scripts/evaluation/vendor/README.md) is verified before
adding narrowly specified `clone`/`unshare` rules and `mount`, `pivot_root`, `umount2`.
The complete expected policy must match Docker's effective configuration before start;
the execution record binds its version, baseline and derived hashes. No global Docker
setting or outer capability is changed. Readonly mounts, network isolation, resource
limits and native preflight remain required.

Allowing user namespaces expands kernel syscall exposure. It is a distinct policy,
not equivalent to the daemon default or proof against kernel vulnerabilities. The
readonly/noexec checks refer to the inherited outer mounts; child namespaces can create
their own mounts within the container's resource boundary. The native workspace policy
still must deny writes outside its allowed roots. Requalify on another kernel or image.

The explicit synthetic calibration accepts the same selection:

```bash
node scripts/calibrate-evaluation.mjs LOCAL_IMAGE_ID v22.21.1 codex nested-userns-v1
```

### Offline execution

```bash
npm run evals -- execute /path/to/prepared-run /path/to/runtime.json
```

The [runtime contract](schemas/runtime.schema.json) requires a local immutable Linux image
ID, adapter ID, explicit command, exact version command/output, and a declared purpose.
The image must include `/usr/local/bin/node` for the supervisor. The tool never pulls an
image, installs a client, imports credentials or launches a host actor as a fallback.
Only `PATH`, `NODE_VERSION` and `YARN_VERSION` image environment entries are accepted;
image-declared volumes are rejected. Operator-supplied images and commands are trusted
configuration, never derived from task fixtures or skill instructions.

Example **synthetic calibration**, using the local image ID observed on this machine:

```json
{
  "schemaVersion": 1,
  "image": "sha256:8c3a0351e2535c75b4f15dcdd918612e419e829306291a93ddce97f4746581bd",
  "agent": "codex",
  "purpose": "calibration",
  "client": {
    "name": "node-runtime-calibration",
    "version": "v22.21.1",
    "versionCommand": ["/usr/local/bin/node", "--version"]
  },
  "model": null,
  "command": ["/usr/local/bin/node", "-e", "console.log('calibration only')"]
}
```

`offline-client` requires an explicit model identity. All external networking remains
disabled, including model-provider networking; no online provider bridge is implemented.
An offline client may use only models and tools already present in its trusted image.
The two historical HPA cases retain their original prompts, hashes and grading.
They target `java-performance` for comparison with archived versions. Version 4
[retires capacity planning](../docs/java-performance.md). Use a preserved v3 package
with `--condition revised --skill-dir` to reproduce that scope. Treat a current run
as an out-of-scope control or process calibration, never as JVM tuning evidence.
Earlier calibration snapshots for the maintained `capacity-planning` cases resolved nine packages: `metrics-and-cardinality`,
`latency-statistics`, `littles-law-and-queueing`, `coordinated-omission`, `load-testing`,
`load-testing-advanced`, `universal-scalability-law`, `queueing-models` and the target itself.
Manifest changes can change this closure. Resolve and capture it again for each new run;
the captured versions and hashes are authoritative, not this historical list.
Neither calibration purpose nor an installed payload proves native discovery or activation.

The Docker configuration fixes readonly mounts/root, no external network, private
namespaces, 64 PIDs, one CPU, 512 MiB RAM, no swap and bounded writable tmpfs directories.
A root PID 1 supervisor retains only `KILL`, `SETUID` and `SETGID`; its children run as UID
10001 on Windows, or the nonroot POSIX caller's UID when it is at least 1000, without
effective capabilities. Input/package files must be readable by that UID; a mismatch
(including root-owned private staging directories) fails the probe rather than changing
permissions. The configuration parent derived from the adapter's skill target gets its own
actor-owned 32 MiB tmpfs, so a nested readonly skill mount does not leave native state owned
by root. Probes verify writable temporary state and denied writes to the skill root and
installed entrypoints. Readonly supervisor code and a distinct UID protect
its capture pipes from actor-written output. Before the actor starts, trusted probes check
the actual cgroups, seccomp, privileges, input/installed-entrypoint readability, readonly mounts and denied
access to external canaries, criteria, home paths and supervisor internals. Unsupported
or failed checks stop execution. The daemon, kernel, pinned image and host files must be
trusted and quiescent; this is not attestation of those components. See Docker's
[runtime controls](https://docs.docker.com/engine/containers/run/) and
[memory/swap semantics](https://docs.docker.com/engine/containers/resource_constraints/).

The supervisor bounds actor time and captured stdout/stderr (256 KiB combined), terminates
remaining actor-UID processes, and rejects linked/nonregular outputs. Export is limited
to 1 MiB per file and 4 MiB total; the host rechecks paths, aliases, base64 and reserved
`harness/` names before writing fresh artifacts. No writable host directory is exposed.
Raw captures, process events, effective configuration, probes, installation receipt and
cleanup results are retained. Opt-in native interpretation and reported-token cutoff are
described below; without interpretation, token usage stays null. A strict provider-spend cap
and internal model-turn limits are not enforced, and activation stays unknown. Process
completion is not a valid behavioral trial by itself.

Every attempt has a fresh `agent-skills-execution-*` directory. `attempt.json` records the
owned container name before creation, allowing recovery after host interruption. Normal
and failed attempts remove only a container whose identity and ownership match. An
unconfirmed cleanup returns failure and retains the name for inspection; a stopped host
process cannot promise cleanup. Inspect that exact container before removing it manually.

The explicit integration calibration runs synthetic commands, never model calls:

```bash
node scripts/calibrate-evaluation.mjs LOCAL_IMAGE_SHA256_ID v22.21.1 codex
```

Its six scenarios cover empty/required-closure installations, writable native state with
readonly skill payloads, deadline, excessive stdout, hostile output links and orphan processes. It stops at the first failed scenario and
retains every attempt. It is not part of `verify`, which must not require a Docker daemon.

### Native journal interpretation

The optional runtime field `"telemetry": {"format": "codex-app-server-v2-journal"}` selects
the adapter-owned interpreter for **`agent: "codex"` and `client.version: "codex-cli 0.172.0"`**.
It requires `purpose: "offline-client"` and an explicit model. Unsupported adapter/format/
version combinations fail before Docker or installation. Existing runtimes without this
field retain their previous behavior; calibration commands cannot claim native telemetry.

Each stdout line must be an envelope with exactly `direction` and `message`. Direction is
`client-to-server` or `server-to-client`; `message` is the original app-server protocol object.
This is a duplex journal, **not** plain app-server stdout or `codex exec --json`. A trusted
client bridge must drive the protocol and produce that journal. The supervisor-owned bridge
below now provides this path; legacy commands may still supply their own explicit journal.
The container gate applies to both paths.

The interpreter correlates a fresh ephemeral `thread/start`, exact model and client version,
request/response IDs, turn lifecycle and item lifecycle. It extracts command, MCP and file
change completion status with a line reference into the original journal; commands retain
their actual reported exit codes. Nested model text, tool output and success claims are
opaque data. A failed command does not by itself fail a recovered task. Unknown methods are
listed; unsupported execution item types, including delegated-agent calls, prevent a complete
coverage claim. This is a bounded projection of the pinned protocol, not its full validator.

Thread usage is cumulative: later totals replace earlier values; duplicate updates are not
added, and cached input is not counted twice. Decreasing, unsafe or inconsistent totals are
rejected. A missing usage report for any captured turn leaves the totals null. `clientTurns`
counts app-server API turns; it does not measure internal model requests/tool steps and is
not used to claim enforcement of `maxTurns`. The model field is the configured identity
reported by the protocol, not provider attestation of which model served each request.

When enabled, execution retains the journal in `harness/stdout.txt`, its digest, and
`harness/native-events.json`; malformed capture cannot retain a completed status. The assessor
reinterprets the original journal and checks its hash and reported usage again. Assessment
checks token budgets **after capture**; the optional bridge also stops on the reported
threshold during capture, with the reporting-delay limits described below.
Discovery, selection and skill execution remain null. All imported evidence retains
`unverified-import`, including syntactically valid journals produced by an untrusted writer.

An existing journal can be interpreted without Docker, agent detection or executing any client:

```bash
npm run evals -- trace /path/to/runtime.json /path/to/journal.jsonl
```

This creates a fresh temporary directory with the original journal/runtime and a versioned
summary. Exit 0 means the supported projection found no lifecycle issues; it is not a model
trial, an isolation check or task success. Missing usage remains an explicit limitation.
Malformed input or unsupported versions return 3; incomplete/failed lifecycles return 1.
The existing path/link/1 MiB file limits apply, with at most 4,096 journal records. No actual
completed model transcript has been captured by this project; the real startup fixture
remains incomplete. The
[synthetic fixture and schema provenance](../packages/adapter-codex/test/fixtures/README.md)
record the tested protocol surface.

### Supervisor-owned native bridge

Add `"nativeBridge": true` to an offline-client runtime with the telemetry selection above.
Omit the field for the previous command-driven path. The registered controller requires:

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

These are fields for the complete runtime contract; image ID, agent, purpose and model
remain required. The client and version command must use the same in-image executable.
Additional command flags, alternate transports and shell wrappers are rejected before
installation or Docker access. The tool neither builds a native image nor installs a client,
model, credentials or a provider service. The earlier Node calibration image is not a
configured native-client/model environment; all provider networking remains disabled.

The adapter owns a self-contained pure controller; the composition root registers its
compiled module. The executor mounts exactly those bytes read-only beside the generic
transport. After the isolation and client-version probes pass, the root supervisor drives
the protocol over pipes to the unprivileged client. No actor-owned wrapper constructs the
journal.

First, a separate **mandatory sandbox qualification** sends only initialization and
`command/exec`, without a thread, model or task prompt. A fixed Node program must create,
read and remove unique files in `/work` and `/output`, and fail to write in `/tmp` and
`/home/actor`. Those latter directories are writable in the outer container; the native
workspace policy must deny them. The command has a 1.5-second deadline and 4 KiB output
cap; the complete qualification session has a five-second deadline. Success requires
exit zero, the exact fresh challenge response, both permitted and denied operations,
and orderly client shutdown. Server callbacks and unsolicited task events are refused.

Failure retains `guest.qualification` and separate `harness/qualification-stdout.txt`,
`qualification-stderr.txt` and `qualification-native-server-stdout.bin` captures. It leaves
the actor unstarted, execution `unavailable` and assessment `not-executed`; it supplies no
native task trace, activation or token usage. A task capture without successful qualification
metadata cannot become accepted native execution. These checks still assume the trusted
pinned client/image; the challenge binds the response, not its authenticity.

Only after qualification passes does the task controller send `initialize`, `initialized`, a fresh ephemeral `thread/start`
and exactly one `turn/start`, with the pinned model, no approvals, workspace writes limited
by the requested policy to `/work` and `/output`, and no network. Initialization requests
explicit gateway OAuth handling, without starting a login flow or returning credentials.
Reported home, version, model, thread/turn identities and policy are checked. Any server
request for approval, credentials, user input or a tool callback terminates the session;
it never invokes a host tool. Client policy requests are not substitutes for the OS probes.

The supervisor journals both directions and retains the exact incoming byte stream as
`harness/native-server-stdout.bin`, including malformed UTF-8. Prompt text is a JSON string,
never interpreted as protocol. The combined retained journal, incoming bytes and stderr
are capped at 256 KiB, with a 128 KiB incoming line cap and 4,096 journal records. Protocol
failure, EOF before completion, a nonzero process exit, a deadline or a client that fails
to exit within one second after orderly EOF cannot become completed execution. Process
groups, residual actor-UID processes and the owned container retain the existing cleanup
paths. The client and its tool subprocesses remain part of the trusted-image/client-output
assumption; protected capture does not authenticate native claims or provider billing.

For a non-null frozen `maxTokens`, the bridge terminates when a valid cumulative update
reaches or exceeds the threshold. Cache counts and repeated updates are not added again.
This is a **cutoff on reported usage**, not a strict spend cap: an update may arrive after
overshoot, and missing reports leave only the wall-time bound. Reaching the threshold even
at a task's final update retains a failed cutoff attempt. Exactly one API turn does not bound
its internal model/tool loop; `maxTurns` remains unenforced and is recorded as such.

The bridge is implemented and tested with real synthetic subprocesses, including chunked
UTF-8, approval requests, token cutoff, output overflow, crashes and shutdown stalls. Its
14-message successful exchange was checked against 12 locally generated 0.172.0 schemas.
A real isolated 0.172.0 startup subsequently accepted initialize/thread/turn requests, then
hit the 10-second deadline without provider access. Its incomplete journal is a replay
fixture; it does not establish a completed model turn or successful tool execution.

### Imported artifact assessment

Assess externally supplied artifacts separately:

```bash
npm run evals -- assess /path/to/prepared-run /path/to/artifacts
npm run evals -- assess /path/to/prepared-run /path/to/artifacts --observation /path/to/observation.json
```

An assessment gets another fresh temporary directory. It retains the frozen case, rubric,
run record, imported observation bytes, raw output/trace files, file hashes and `result.json`.
Retries never overwrite prior assessments. Schema or file-safety failures stop before
assessment creation; their original input files remain intact. Preserve the command's
error output when recording those failed attempts.

## Contracts and evidence

[Case](schemas/case.schema.json), [grading](schemas/grading.schema.json),
[prepared run](schemas/run.schema.json), [external observation](schemas/observation.schema.json)
and [result](schemas/result.schema.json), plus [runtime](schemas/runtime.schema.json) and
[review](schemas/review.schema.json), are strict JSON Schema draft-07 contracts with
`schemaVersion: 1`. Schema IDs are logical identifiers, not network endpoints. Validation
uses the pinned existing Ajv 6.15.0 dependency; it does not download schemas. Unknown
fields, versions and malformed values are errors. Breaking changes require a new version.

Cases name actor fixture paths separately from grader paths. The loader rejects attempts
to copy grading files into actor inputs, duplicate identities, unsafe/colliding names,
symbolic links, junctions, hardlinks and non-regular files. It reuses core path safety.
Each inspected tree is limited to 512 files and 8 MiB total, with at most 1 MiB per file;
the case inventory currently uses the same bounds. Inputs must be quiescent while read.
This is bounded file ingestion, not protection against a hostile concurrent OS process.

Source skill version and snapshot hashes are recorded independently of condition labels.
Actor files, case and rubric hashes are checked again before assessment. Preparation and
assessment record Node's version and a fingerprint of the evaluation modules, schemas
and package lock. That fingerprint identifies this maintenance implementation; it does
not attest to the entire host, compiled workspace or a model provider's execution.

An imported observation must identify the same run, condition, trial and input snapshot.
It records exact reported model/client/toolchain, configuration and advertised-catalog
hashes, execution status, isolation evidence path, trace source, activation observations,
usage and limitations. Artifacts named as evidence must exist. A trace must be nonempty
JSONL objects. Only an explicit `nativeTrace` reference receives the pinned native projection
and usage/hash checks above; other trace formats remain opaque. Actor-authored trace claims
cannot substitute for an independent harness trace.

Imports are always marked `unverified-import`. A claim of enforced isolation in an
observation is retained as an external claim; this tool cannot prove it. Activation
availability, selection and execution stay distinct and may be null. Unknown usage remains
null; bytes and characters are never converted into claimed runtime token measurements.
Reported duration/token-limit violations invalidate an observation, and a declared token
budget cannot be checked with missing token counts. Missing duration and turn telemetry
remain coverage limits, not evidence that execution stayed within those budgets.

| Result          | Meaning                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------- |
| `not-executed`  | No execution observation, or execution was reported unavailable                                                 |
| `invalid`       | Observation mismatch, missing/contradictory evidence or a checked budget violation                              |
| `artifact-fail` | At least one required artifact criterion failed                                                                 |
| `needs-review`  | Objective checks passed but a semantic criterion still needs review                                             |
| `artifact-pass` | All objective checks and any recorded semantic decisions passed; not behavioral success or a verified actor run |

The two capacity-planning cases always require semantic review. Their objective checks cover
metric scope, the raw replica formula, the direction of scaling and absence of an SLO
capacity claim. Semantic criteria require reading the explanation and checking its
evidence. A sentence saying “tests passed” or matching headings earns no semantic credit.
The assessor intentionally has no automatic semantic approval or model-grader fallback.
Tests calibrate objective checks against independently specified correct values, valid
alternative artifacts, metric-scope swaps, omitted fields and false success claims.

### Attributed semantic review

```bash
npm run evals -- review /path/to/assessment /path/to/review.json
```

The [review schema](schemas/review.schema.json) requires the assessment ID and exact result,
artifact and rubric hashes, reviewer identity/kind, declared independence, and one decision
per manual criterion. Each decision includes a rationale and exact quotes with file hashes;
at least one citation must address the criterion's required artifact. Missing/duplicated
criteria, stale hashes and invented quotes are rejected. Objective checks are recomputed
and cannot be waived; `invalid` or `not-executed` cannot become a passing execution.

This records a judgment; it does not decide whether a matching quote justifies that judgment
or authenticate reviewer identity/independence. Tests exercise a valid alternative, a seeded
false SLO/test claim marked as failed, objective failures and pending/invalid lanes. They do
not establish the accuracy of an automatic semantic judge. Evidence remains `unverified-import`.
The reviewed assessment is a new directory retaining the review and parent result; earlier
assessments remain unchanged. `needs-review` is available when the reviewer is uncertain.

`check`/`prepare` return 0 for successful validation/preparation. `assess` and `review` return 0 only
for `artifact-pass`; it returns 1 for all other assessment states. Invalid contracts return
3, unsafe filesystem inputs 5, I/O failures 1 and command usage errors 2. Collection
checking aggregates case failures, with security errors taking precedence. Exit 0 from
preparation or schema checking is never an agent task pass. `execute` returns 0 only for
completed process execution with confirmed cleanup; this also is not a behavioral pass.

## Execution limits and next work

The 2026-11-29 probes stopped at the missing swap limit. On 2026-11-30, after reproducing
that failure, a Docker service restart with no containers running refreshed its observed
capability support. Fresh containers enforced `memory.swap.max=0` without changing settings
or weakening probes. This is an observed session recovery, not a persistent fix for future
WSL/Rancher startup. A separate actor-state ownership repair allowed the native client to
initialize. The expanded synthetic calibration passed all six scenarios for both adapter
layouts, including **49/49** boundary checks with the nine required packages. All owned
containers were removed. Exact image/package identities, diagnosis and evidence limits
are recorded in [runtime qualification](runtime-qualification.md).

G03 separately found that Codex 0.172.0 could discover real Windows user
skills despite home/configuration environment overrides; see the
[capability matrix](../docs/agent-capability-matrix.md#versioned-native-observations-and-limits).
The new Linux container discovery probes returned zero skills for the empty condition and
exactly the nine frozen packages for the current condition. Discovery is still separate
from selection, execution and task correctness.

The daemon-default native `command/exec` qualification failed in this image/runtime:
bundled bubblewrap could not create its required namespace. Both empty and nine-package attempts stopped before
any thread/turn and assessed as `not-executed`, with cleanup confirmed. The observed failure
has since been traced to a sufficient blocker in the daemon's seccomp policy: namespace
creation requires a capability deliberately absent from this container. A separate native
Landlock experiment also refused the filesystem-restricted policy. The new `qualify`
command reproduces the default failure without a model or task observation.

With explicit `nested-userns-v1`, the real command and all 31/49 outer probes passed in
both conditions. Independent adversarial namespace probes retained readonly mounts,
noexec on `/work`, denied namespace joining, private host paths and resource limits.
The profile and evidence limits are recorded in the qualification checkpoint.

Next, configure a provider/model with an explicit
network/tool policy, validate the remaining bridge lifecycle, and add
provider-spend/internal-model-turn limits beyond reported-token cutoff. Capture
discovery, selection and execution separately and calibrate semantic judgments before the
broader pilot. Do not add a host-process fallback. The ten-skill/360-trial plan is not launched by these commands. Choose the
next cases and budget from observed pilot cost, and preserve invalid/pending lanes.

Temporary results can include sensitive external artifacts. Keep them local, inspect and
redact them before sharing, retain needed evidence explicitly, and delete only identified
run directories when finished. No run output is written into Git or shipped skill packages
by this tool. The [evaluation framework](../docs/skill-modernization/09-evaluation-framework.md)
continues to define the larger design and its unimplemented acceptance criteria.
