# Evidence from a running system

## What each source can answer

| Source             | Answers                                                     | Cannot answer                                     | Volatility          | Cost to collect                  |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------------- | ------------------- | -------------------------------- |
| Logs               | What the code decided to say happened, with correlation ids | Anything nobody logged; state between statements  | Retained            | Low                              |
| Metrics            | Rates, saturation, latency distribution, when it started    | Which request; why                                | Retained            | Low                              |
| Traces             | Recorded operations, timing, attributes and span events     | Uninstrumented work; requests absent from capture | Sampled             | Low, if sampling caught it       |
| Thread dump        | Captured thread stacks and supported lock information       | Past execution; threads omitted by the mechanism  | **Lost on restart** | Target/thread-count dependent    |
| Heap dump          | Captured objects and reference graph                        | Allocation history without other evidence         | **Lost on restart** | Potential long pause, large file |
| JFR recording      | Configured events/samples over the retained window          | Disabled, thresholded or unsampled observations   | Rolling buffer      | Settings/workload dependent      |
| Database state     | Snapshot-visible data; supported activity/lock state        | Full history of writes and rolled-back attempts   | Mutating            | Query/isolation dependent        |
| Deployment history | What changed and when                                       | Whether the change is the cause                   | Retained            | Free                             |

Restarting discards live thread and heap state. It can also lose buffered events. Choose
mitigation and capture order from the incident's impact, authority and recovery budget.

For database evidence, record the endpoint (primary/replica), query interval, isolation/snapshot
and visibility permissions. An absent row can reflect a stale snapshot, replica lag, filtering,
deletion or an unsuccessful write; the capture alone does not distinguish them. Activity and
lock views can expose in-flight work even when table contents do not. For example,
[PostgreSQL 17 snapshot rules](https://www.postgresql.org/docs/17/transaction-iso.html) distinguish
statement and transaction snapshots; verify the actual engine's semantics before reconstructing
a timeline. Use retained audit/transaction evidence when available rather than inventing history
from current contents.

## Collection order during an incident

When choosing a live capture/mitigation sequence is the main task, use `java-performance` (Incident evidence).
Pass the fault signature, affected targets, existing artifacts, customer impact and authorized
recovery deadline; request a bounded capture plan with collection failures recorded. If unavailable,
use the budget-aware fallback below and state any missing coverage. Artifact analysis remains with
the relevant specialist; no handoff extends the incident's recovery budget.

Before any live action, verify authority for the operation and target. For a single JVM,
replace `<pid>` with its verified positive numeric process ID in the tool's PID namespace.
Recheck the instance and start time before collection, especially after a restart. With
`jcmd`, PID `0` targets all available JVMs and a main-class selector can match several.
If identity or scope is uncertain, skip the command and use existing evidence.

Choose cheap, relevant evidence within the incident budget. Adapt this sequence as needed.

1. **Note the time and the deploy version.** Free, and irreplaceable later.
2. **Thread evidence**, when relevant — repeated captures a few seconds apart can show persistence,
   but unchanged stacks do not alone prove no progress. `jcmd <pid> Thread.print` has medium
   documented impact depending on thread count. On virtual-thread workloads, choose a supported
   dump mechanism with the needed coverage; traditional thread dumps omit virtual threads.
3. **Metrics screenshot or query** for the window, before dashboards roll off.
4. **One node out of rotation, left running**, if the cluster can spare it. This may reduce
   traffic-induced effects, but it does not freeze state: GC, background jobs, timeouts and caches
   continue, and draining can destroy the reproduction. Capture or record that change deliberately.
5. **Heap dump** only if the symptom is memory and you have accepted the pause:
   `jcmd <pid> GC.heap_dump /approved/path/incident-<id>.hprof`. A filename is required. This is
   a high-impact operation; by default it requests full GC unless `-all` is specified, and dump
   size is not exactly live-set size. Inspect target help, disk headroom and supported options;
   route detailed collection decisions to `jvm-memory-gc` (Heap dumps).
6. **Then mitigate** — restart, roll back, shed load — only when the service-impact budget permits
   this collection sequence. Safety, data integrity, and incident command can require mitigation at
   step 1; record the evidence traded away.

If the cluster cannot spare a node, skip retaining an instance out of rotation; do not drain
capacity needed to serve traffic. Existing telemetry or a bounded, relevant capture may still
fit the authorized impact and recovery budget. If collection would exceed that budget or delay
required mitigation, mitigate first and record which evidence was traded away.

Command examples contain placeholders; paths are on the target host and must be writable by the
target JVM. Check `jcmd <pid> help <command>` with compatible tools. Preserve identity, time range,
configuration and raw artifacts securely; dumps/logs may contain credentials or personal data.
Copy an existing rolling JFR window before it expires when relevant, rather than assuming a new
recording can recover history. JFR contents and overhead depend on enabled events/settings.

Before ruling out a cause from **zero JFR events**, verify the target event exists, is enabled,
and covers the operation and retained time window. Check duration thresholds, sampling/throttling,
reported data loss and analysis filters; an enabled event is not necessarily a complete census.
Missing stack traces are a separate coverage gap: inspect stack settings before inferring that a
particular caller was absent. For example, the OpenJDK 25 default JFC throttles
`jdk.ObjectAllocationSample` and `jdk.JavaExceptionThrow`, and thresholds `jdk.JavaMonitorEnter`.
Reuse a known qualifying event as a positive control, or reproduce one in an isolated/bounded
experiment when needed. A positive control checks the collection path, not completeness. If
coverage remains unknown, report the empty result without claiming the operation never happened.
Detailed event selection and JFC configuration belong to `java-performance` (Advanced JFR).

## Reading the sources against each other

Correlate independent sources to test hypotheses; two agreeing signals can still share a confounder.

- **Latency up, CPU flat, threads waiting** → compare sampled stacks with lock ownership,
  pool queues and downstream timing. Check that captures cover the affected work. Idle workers
  can wait normally and a single stack cannot establish duration or cause. Use
  `java-concurrency` (Concurrency diagnostics) for deeper investigation.
- **Latency up, CPU up, allocation up** → increased work, load/mix or GC are candidates. Normalize
  by completed work and combine GC logs with allocation/CPU evidence (java-performance).
- **Errors on one node only** → compare telemetry coverage, routing, traffic mix and data
  partitions as well as configuration, image version and hardware against a healthy peer.
- **Errors start exactly at a deploy** → the deploy is the leading hypothesis, not proof. Compare
  config, traffic, dependency, and infrastructure changes on the same boundary. Roll back when it
  is safe, reversible, and likely to reduce impact; do not roll back an irreversible migration or
  known-incompatible contract blindly.
- **Errors start with no deploy** → data, traffic, time, or a dependency's own change. Work the
  "what changed" table in `method.md`.
- **Time inside one span with no children** → local work, missing/dropped instrumentation or
  propagation failure are candidates. Inspect retained attributes/events and correlate with
  profiles/logs before choosing an additional span; instrumentation is a diagnostic improvement,
  not proof of a functional fix.

## What the logs will not tell you

Logs record selected observations. A gap may locate investigation work, but buffering, dropped
records, missing correlation or earlier corruption can put the initiating fault elsewhere.

When a fault falls in that gap, resist adding a hundred log lines to production. Prefer:

- reproducing in an environment where a debugger or a fuller log level is acceptable;
- a JFR recording whose enabled events and resolution cover the suspected exception, allocation
  or wait; inspect settings and measured overhead before increasing event volume;
- one carefully chosen structured log line at the boundary, shipped deliberately, with the
  correlation id (java-performance (Structured logs)).

## After the incident

A supported cause should account for the observed timing and distribution across nodes and
customers, including comparable unaffected cases. Distinguish when the fault began from when
it became visible: a newly enabled alert may expose an older defect. Explain earlier behavior
only where historical coverage supports it; otherwise record the unknown interval and remaining
contradictions. Write down the evidence and explanation while they are fresh.

Then: where feasible the reproduction becomes a regression test at the narrowest level that reproduces it
(java-testing-strategy (Test strategy)). For a remaining evidence gap, identify which observation would distinguish
the unresolved causes; first check existing coverage, retention and correlation. Add a targeted
metric, span or log field only when its diagnostic value justifies its cost. Record targeted follow-up;
do not claim recurrence is prevented merely because a test or dashboard was added.

Sources: [JDK 25 jcmd command impact and syntax](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html)
and [JEP 444 thread-dump coverage](https://openjdk.org/jeps/444). Trace contents follow the
[OpenTelemetry span and event model](https://opentelemetry.io/docs/concepts/signals/traces/#spans).
Event coverage examples follow the
[OpenJDK 25 default JFC](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/jdk.jfr/share/conf/jfr/default.jfc).
Verify the deployed JDK's behavior and active settings rather than assuming its configuration
matches this template.
