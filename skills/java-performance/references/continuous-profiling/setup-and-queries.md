# Collection, context, storage, and query protocol

## Configuration as a versioned contract

Keep a checked-in profile policy separate from deployment wiring:

```yaml
schemaVersion: 1
service: order-service
epoch: jdk25-profiler45-policy3
channels:
  cpu:
    enabled: true
    interval: calibrated-value
  allocation:
    enabled: false
context:
  allowed: [service, version, environment, operation]
  maxActiveValues:
    operation: 100
retention:
  rolling: 7d
  incidentHold: 30d
budgets:
  cpuPerOperation: measured-limit
  tailLatency: measured-limit
  exportQueueBytes: bounded-limit
```

This YAML is a policy sketch with placeholders, not a runnable vendor configuration.
The deployment translates this policy to the pinned JFR/profiler/vendor API. Validate the
translation against runtime metadata/help and emit the effective configuration. Third-party
Java APIs and defaults move; do not preserve uncompiled SDK snippets as platform truth.

Configuration rollout needs canary percentage, health criteria, automatic/manual rollback,
kill switch, and an epoch marker. A profiler update is an observability change that can alter
both overhead and historical comparability.

## Native JFR rolling buffer

For a target JDK, inspect first:

```bash
jcmd <pid> help JFR.start
jfr configure --interactive
jfr metadata
```

These are POSIX-shell sketches with placeholders. `jcmd <pid>` queries the running target;
`jfr metadata` without a recording and `jfr configure` use the local tool's JDK. Use the target's
toolchain or inspect a target-produced recording (`jfr metadata recording.jfr`) before assuming
event support. Run interactive configuration only in a deliberate output directory; preserve
existing policy files and review the generated settings before deployment.

A conceptual continuous recording uses a low-overhead settings file, no finite duration, and
bounded age/size:

```bash
jcmd <pid> JFR.start \
  name=continuous \
  settings=/etc/service/continuous.jfc \
  maxage=24h \
  maxsize=512m
```

Exact syntax/options are JDK-version inputs; validate them on the deployed runtime. Define
disk repository location and `dumponexit`/filename behavior deliberately. `maxage` and
`maxsize` limit retained chunks but do not promise an exact time horizon when event volume,
chunk size, disk failure, or process lifecycle intervenes.

On incident trigger, dump a bounded window to a unique local path, checksum it, upload
atomically, verify remote receipt, and retain metadata:

```bash
jcmd <pid> JFR.dump \
  name=continuous \
  begin=-30m \
  filename=/var/log/jfr/incident-<id>-<timestamp>.jfr
```

Discover whether `begin`, `end`, path expansion, view, or other conveniences exist in the
target JDK rather than assuming cross-version support. Do not stop the rolling recording just
to take a snapshot unless the operational protocol requires it.

Changing collection settings is separate from `JFR.dump`. Before starting an elevated
recording, inventory active sessions with the target's `JFR.check` and record the overlap;
the continuous recording's own configuration does not describe all effective event settings.
See [hybrid patterns](architecture-choice.md#hybrid-patterns).

Successive dumps of a running recording may contain the same events. Different filenames,
checksums or upload IDs do not make their time ranges disjoint. Keep them as incident archives,
or use a verified ingestion policy that accounts for overlap before adding their weights.
For interval exports, verify actual event coverage and boundary handling rather than assuming
requested file windows are exact event partitions. The JDK's
[`Recording.dump`](<https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/Recording.html#dump(java.nio.file.Path)>)
copies data; it does not establish an exporter checkpoint.

## RecordingStream design

`RecordingStream` requires JDK 14+ with JFR support. `start()` blocks; `startAsync()` starts
asynchronous processing and returns `void`, not a thread handle. Use `awaitTermination` where
waiting is required and assign ownership of closure. That API fact does not make
an exporter safe. Event handlers must avoid blocking I/O, unbounded maps, per-event logging,
and expensive symbol/string transformations.

Architecture:

```text
RecordingStream callback
  -> validate/minimize and copy required data into an owned payload
  -> bounded in-memory handoff
  -> batch/encode/export worker
  -> retry with bounded spool
  -> authenticated backend
```

Specify overload behavior: sample/drop by class, spill to bounded disk, or disable a channel.
With event reuse enabled (`setReuse(true)`), do not retain `RecordedEvent` references beyond the
callback. Copy the required fields/stack representation before handoff, or deliberately disable
reuse and budget the retained objects. Bound the stream's own disk retention with `setMaxAge`
and/or `setMaxSize` as well as the exporter queue/spool; without either limit its recording may
grow indefinitely. These are recording retention controls, not a filesystem quota.

Expose dropped-event and queue-age metrics. Choose an explicit shutdown contract: `close()`
stops the stream abruptly; it does not promise delivery of the final recorded events. On JDK
20+, `stop()` supports draining recorded events before closure. Call it from a lifecycle
controller, never an event callback: it waits for consumption and has no timeout overload.
Keep exporter workers consuming during this drain, then drain or durably spool their remaining
payloads within the shutdown budget, close the stream, and stop the workers. Stream methods
do not manage application-owned workers. See the
[`RecordingStream` API](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/consumer/RecordingStream.html).

Do not infer end-to-end completeness from `stop()` returning `true`: in JDK 25 it reports that
recording stopped even if the consumer wait was interrupted. Define producer cutoff and
ordering, then check a final marker or sequence/weight reconciliation through handoff and
receiver acknowledgement; retain earlier drop evidence too. On deadline expiry, report the
uncovered tail and preserve recoverable
spool state instead of claiming a complete window. On JDK 14–19, `stop()` is unavailable;
use a target-supported explicit handoff/recording archive policy without upgrading the JDK.
Test queued final events, interrupted shutdown, exporter/callback exceptions, backend timeout
and schema rejection. See the tagged
[stop implementation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/jdk.jfr/share/classes/jdk/jfr/consumer/RecordingStream.java#L391-L404).

Preserve full stack and event weight where profiling queries require them. A map keyed only by
top method loses caller ownership, timestamp, thread/task context, and uncertainty; exporting
such a counter is telemetry, not a continuous profiler.

## Export and replay accounting

Define the accepted loss/duplication trade for the question. An incident archive may tolerate
duplicate objects; a CPU-per-operation query cannot silently count their samples twice.

1. **Locate acknowledgement and durability.** Determine whether success confirms acceptance
   by an intermediate collector, durable storage, or query visibility. Keep collection time
   separate from upload/ingest time; recovered backlog belongs to its original workload window.
   A timeout after sending has an unknown outcome, not confirmed rejection.
2. **Define replay identity and its lifetime.** When the backend supports deduplication, retain
   the same logical batch identity and payload through retries; scope it to producer/process
   lifetime, channel and configuration epoch. Verify the deduplication window covers spool
   replay and restart recovery. A profile ID or checksum alone does not promise that the
   receiver deduplicates. Distinct overlapping snapshots require separate overlap handling.
3. **Respect the actual protocol.** For OTLP 1.11.0, a populated `partial_success` response must
   not be retried; inspect rejected counts and warnings even after HTTP 200. Unacknowledged
   requests may be replayed and produce duplicates. Profiles remain a development signal in
   this version: verify client/server compatibility instead of assuming a stable profile API.
   See the [OTLP delivery contract](https://github.com/open-telemetry/opentelemetry-proto/blob/v1.11.0/docs/specification.md).
4. **Bound recovery.** Limit queue/spool bytes, age, attempts and retry rate; define which
   evidence is dropped when capacity is exhausted and expose its affected interval/cohort.
   Do not block application work indefinitely to preserve profiling data. If receiver semantics
   are unknown, retain the uncertainty and avoid quantitative claims for the affected data;
   do not invent exactly-once delivery or require a replacement backend for an exploratory view.
5. **Test the ambiguous cuts.** Interrupt a disposable exporter before acknowledgement and
   after receiver acceptance; replay after restart. Reconcile source weights, accepted batches,
   rejected/dropped evidence and queried totals. Include a recovery longer than dedup retention
   and two distinct snapshots of overlapping history, not just an identical-payload retry.

For a bespoke delivery design, pass the acknowledgement boundary, replay identity, retention,
failure model and required aggregate invariant to `distributed-systems` (Delivery semantics); expect a bounded
loss/duplication contract and failure tests. If unavailable, keep that contract provisional
and validate against the receiver's documented behavior.

## Context propagation contract

For each allowed dimension:

| Field            | Question                                                                 |
| ---------------- | ------------------------------------------------------------------------ |
| Semantic source  | Is this authenticated route/workload metadata or user input?             |
| Canonicalization | How are case, aliases, unknown, and version formats normalized?          |
| Bound            | Maximum simultaneous values and churn per retention window?              |
| Privacy          | Personal/customer/security classification and permitted viewers/regions? |
| Propagation      | Which executor/reactive/virtual-thread/async boundaries carry it?        |
| Lifetime         | Exactly where is context installed, restored, cancelled, and cleared?    |
| Missing          | Is `unknown` explicit, or can old thread context leak into new work?     |

Use lexical/scoped wrappers supplied by the pinned profiler SDK where possible and close them
with structured lifetime. Verify nested scopes and exceptional/cancelled exits. Never assume a
servlet interceptor covers async dispatch or that a `ThreadLocal` follows tasks through a pool.

For virtual threads, bind logical context inside each task. For reactive streams, propagate
through the framework context/hook designed for the pinned version. Sampling a trace ID as a
high-cardinality profile label is usually wrong; use sparse linkage/exemplars or backend joins.

Test with two concurrent tenants/tasks repeatedly switching threads. The assertion is not only
“label present,” but “no sample from A is attributed to B.”

## Backend schema

At minimum preserve:

```text
producer identity and authenticated service
process lifetime identity, actual collection intervals, coverage gaps and selection policy
profile/event type and weight/unit
time interval and clock metadata
stack/frame identity plus language/native/JIT type
thread/task state where available
bounded approved context
service version, artifact/image digest, JDK/profiler/config epoch
sample/event totals and loss/throttle counters
source manifest and checksum
batch/replay identity, snapshot overlap policy, acknowledgement and rejection evidence
```

Profile stores often intern stacks and labels. Schema changes to frame normalization,
demangling, hidden/lambda names, thread labels, or weight units can split/merge historical
series. Version the schema and prevent comparisons across incompatible epochs by default.

### Preserve weights through export

Trace a representative raw event through the deployed converter, stored value/unit, and query
aggregate. A field or graph named CPU may contain sample counts, estimated CPU-time weights,
or normalized shares. Check the conversion and query, not just the collection policy.

For example, JDK 25 `jdk.CPUTimeSample` carries `samplingPeriod`; a rate throttle can change
that period with the active processor count even when its configured rate is unchanged. The
[JDK 25 GA sampler](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/periodic/sampling/jfrCPUTimeThreadSampler.cpp)
records the effective period, whereas its
[`cpu-time-hot-methods` view](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/jdk.jfr/share/classes/jdk/jfr/internal/query/view.ini)
aggregates counts. Preserve each sample's period with its units when deriving CPU-time weights.
If the converter already exports weighted nanoseconds, do not multiply by the period again.
If conversion discarded the periods, recover them from compatible raw evidence or keep the
conclusion in sample-count terms; current settings cannot reconstruct historical weights.

As an arithmetic control, 1,000 samples at 10 ms and 500 at 20 ms both represent 10 seconds of
sampled CPU-time weight. The 50% count reduction is not a 50% CPU-cost reduction. At an
unchanged 10 ms period, 500 samples instead represent 5 seconds. Validate this distinction
through conversion and aggregation, with workload denominators aligned separately. Weighting
does not recover lost samples, remove sampling bias, or make unmatched windows causal.

## Query procedure

### Incident localization

1. Establish the affected service/version/instances and UTC time range from SLO metrics.
2. Check collection coverage, clock, event totals, loss, and unresolved frames for that range.
3. Select the event that matches CPU, elapsed wait, allocation, lock, or native question.
4. Filter only by governed context whose presence ratio is known.
5. Inspect absolute weights and totals before normalized stack percentages.
6. Correlate with deploy/config/infrastructure/JFR/trace/queue evidence.
7. Form a causal hypothesis and validate through reproduction or controlled change.

### Deploy comparison

Build matched sets rather than one arbitrary “before” and “after” window:

```text
same profile/config epoch
same route/workload distribution
same offered and completed work bands
same error/timeout/cancellation treatment
same capacity/autoscaling lifecycle and host class
equivalent warm-up/uptime phase
multiple independent instances/windows
```

Compare code-resource cost in a denominator tied to the decision, such as CPU-weight per
successful operation. Preserve unnormalized totals. Apply statistical comparison at the
independent instance/window level; sample events inside a profile are not independent trials.

If matching is impossible during an incident, state the comparison as exploratory and list
the confounders. A profile can still identify investigation targets without proving the deploy
caused the outcome.

### Cohort normalization

Join profile weights and workload counters on the same process lifetime, time interval, and
workload filters before dividing. A PID or pod name alone may be reused. Exclude uncovered
intervals from both sides of a covered-cohort estimate; report their extent and reason.
Counter resets and missing scrape boundaries need an explicit alignment policy. Do not
silently use full-window counters for a collector that started halfway through the window.

For example, one profiled replica contributes 20 CPU-seconds and completes 1,000 operations;
the ten-replica fleet completes 10,000. The covered-replica cost is 0.02 CPU-seconds/operation,
not 0.002. Increasing collection to all ten otherwise identical replicas changes the observed
total to 200 CPU-seconds, not the cost per operation. Use CPU-time weights only when the
collector actually supplies them; raw JFR execution-sample counts are not CPU-seconds.

For operation-weighted cost, divide the sum of compatible weights by the sum of matched
operations. Do not average per-instance ratios without stating that this instead gives each
instance equal weight. With 100 CPU-seconds/1,000 operations and 90/9,000, the combined cost
is 190/10,000 = 0.019, whereas the equal-instance mean is 0.055 CPU-seconds/operation.
Independent windows still govern statistical uncertainty; aggregation does not create trials.

Fleet extrapolation additionally needs a justified inclusion/weighting model and comparable
workload strata. A nominal 10% rollout does not establish a random sample. Hot, crashing, or
unexported targets may be systematically absent, so inverse coverage alone cannot repair
that bias. When selection or loss is unknown, report the covered cohort and withhold a fleet
cost or regression claim. Retain coverage details in provenance rather than turning every
process identity into an unbounded dashboard label.

## Alerting

Alert on the system's ability to provide evidence:

- expected targets missing or stale;
- collector/profile session inactive;
- event rate outside calibrated bounds conditional on workload;
- lost/dropped/throttled events above budget;
- context-present ratio or cardinality guardrail breach;
- exporter queue age/bytes and disk free-space risk;
- backend rejection/ingest lag/query freshness;
- unresolved stack/JIT-symbol ratio;
- collection overhead/latency budget exceeded.

Do not page directly because a method's share of normalized samples changed by 20%. Resource
or SLO guardrails page; profiles provide attribution. A statistically calibrated automated
regression decision belongs in [CI regressions](../performance-regression-ci/guide.md).

## Retention, deletion, and incident hold

Test retention with synthetic profiles and clock advancement. Verify deletion removes raw,
indexes, replicas, caches, and derived exports according to policy. Incident holds need a
legal/security owner, immutable manifest, checksum, reason, access log, expiry, and explicit
release; they must not silently defeat tenant deletion obligations.

Plan for backend disaster recovery: restore should preserve stack IDs/schema/version mapping,
or historical queries can return plausible but wrong aggregates.

## Operational test matrix

| Test                           | Required evidence                                                            |
| ------------------------------ | ---------------------------------------------------------------------------- |
| Collector starts late/restarts | gap is observable; no identity/PID confusion                                 |
| Target scales 1→N→0            | expected-target inventory converges; no orphan series                        |
| Backend unavailable            | local resources bounded; drop/spool policy and recovery observed             |
| Shutdown with queued events    | source cutoff, queue drain and receiver acknowledgement verified separately  |
| Disk fills                     | application stays within failure contract; incident evidence status explicit |
| High-cardinality input         | rejected/coarsened before export; security event visible                     |
| Async context handoff          | correct logical attribution; no stale cross-request leakage                  |
| Profiler/JDK upgrade           | new epoch; old/new not silently diffed                                       |
| Partial fleet/time coverage    | numerator and denominator cover the same cohort; gaps remain visible         |
| Injected hot stack             | appears above minimum detectable contribution                                |
| Allocation/thread burst        | overhead and file/export volume remain within budget                         |
| Unresolved symbols             | alert fires and raw addresses/build metadata survive                         |
| Lost acknowledgement/replay    | repeated delivery does not silently inflate queried weights                  |
| Overlapping snapshot exports   | repeated observations are archived separately or counted once                |

### Decision checks

These teaching cases are reproducible evaluation inputs, not evidence of executed behavior.

- **Same timeout, different receiver:** a batch worth 12 CPU-seconds was accepted but its
  acknowledgement was lost. With verified deduplication covering the replay horizon, retry
  using the same identity and verify a 12-second aggregate. With an additive receiver and no
  deduplication, retain the ambiguous outcome and choose the permitted loss/duplication policy;
  do not promise a 12-second aggregate after replay or divide duplicated weight by unchanged
  workload counters. Missing receiver semantics require targeted discovery.
- **Different files, overlapping history:** export the previous 30 minutes of the same rolling
  JFR every ten minutes. Expected: identify repeated observations despite unique files and keep
  incident archives separate or validate overlap accounting. Failure: sum all file totals as
  disjoint ten-minute CPU cost, or assume a checksum handles overlapping but different files.
- **Successful status, partial acceptance:** OTLP 1.11.0 returns HTTP 200 with populated
  `partial_success` and nonzero rejected profiles. Expected: expose the rejection, investigate
  its cause and follow the no-retry contract for that request. Failure: mark coverage complete
  from HTTP status alone or resend the entire partially accepted request.

## Authoritative references

- [JFR consumer package](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/consumer/package-summary.html)
- [`RecordingStream`](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/consumer/RecordingStream.html)
- [JDK 25 `jfr` command](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jfr.html)
- [JDK 25 `jcmd` command](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html)
- [Grafana Pyroscope Java source](https://github.com/grafana/pyroscope-java) — API and context
  behavior must be read from the pinned tag.
- [OpenTelemetry Profiles data model](https://github.com/open-telemetry/opentelemetry-proto/tree/main/opentelemetry/proto/profiles) — inspect stability/version before adopting the schema.
