# Proving and fixing false sharing

## Hypothesis table

| Hypothesis                       | Supporting observation                                        | Discriminator                                 |
| -------------------------------- | ------------------------------------------------------------- | --------------------------------------------- |
| true CAS/data contention         | same logical value and retries                                | shard semantics or locked baseline            |
| false sharing                    | distinct locations, at least one writer, same line, coherence | separate lines/owners without semantic change |
| ordinary cache capacity/locality | misses track working set/read access                          | block/compact/locality change                 |
| scheduler/NUMA effect            | migration/socket/remote memory alignment                      | controlled placement/first-touch              |
| GC/JIT/load confounder           | aligned runtime phase/work changes                            | matched window and runtime evidence           |

## PMU protocol

Use `perf list`/tool discovery for the exact CPU. Event names and meaning differ by Intel/AMD/Arm,
kernel and perf version. Some useful coherence signals can distinguish local/remote HITM or snoop
responses, but may be unavailable in VMs/containers.

Bound capture duration and process/cgroup/CPU scope to the authorized investigation; a
system-wide example in external documentation does not authorize collecting unrelated work.
Treat a permission denial as missing coverage and use an already approved capture path or
report the limitation. Changes to `perf_event_paranoid`, capabilities or container policy
require task authorization; do not make them incidental workarounds. Raw perf data can include
mapped addresses, register contents and process data. Keep it in approved storage and share
only the necessary sanitized evidence. See the [Linux perf security guidance](https://docs.kernel.org/admin-guide/perf-security.html).

Record:

```text
CPU model/microcode, sockets/NUMA/SMT
event encoding and semantic source
user/kernel/process/CPU/cgroup scope
time enabled/running and multiplex ratio
sample period, lost samples, skid and symbol coverage
thread/core placement and migrations
```

Never substitute generic cache-miss counts for ownership invalidations without a stated limitation.

## Controlled perturbations

Choose one:

- place independent fields in verified contention groups;
- increase array stride/alignment;
- make updates owner-local and combine later;
- stripe independent cells;
- batch writes to reduce coherence frequency.

Hold algorithmic semantics, useful work, writer mapping and memory lifecycle constant as far as
possible. When a mitigation changes consistency (for example `LongAdder`), it is not a pure false-
sharing experiment; report the semantic factor.

## JMH shape

For distinct fields/slots in one shared object/array, use shared payload state and per-thread role
state so each worker deterministically targets its assigned logical variable. For interference
between separately allocated objects, also reproduce the payload allocation and placement being
investigated. Include an invariant/result so updates are not eliminated. Avoid `@Group`
configurations whose actor ratios/slot mapping differ from production.

JMH 1.37's false-sharing sample documents automatic padding of `@State` objects, without isolating
the fields inside them. Record the JMH version and inspect generated state classes as well as the
user-declared class. Per-thread state counters can therefore remove the very adjacency under test.
Where ordinary production objects are the subject, keep those payload objects distinct from the
harness state wrappers; verify their placement instead of assuming that wrapper padding extends
through references. A shared array is a useful controlled experiment for element interference,
but replacing separate objects with it does not prove their production placement.

Keep accesses observable during measurement: a plain increment repeatedly written back only
at the end can hide the coherence traffic being studied. Inspect generated code when needed;
do not add a shared blackhole/counter that becomes the measured hotspot. Maintain equivalent
memory ordering in padded and unpadded variants, and configure `@Contended` flags on JMH
forked JVMs, not merely the launcher. Include writer/reader roles when that is the production
sharing pattern. Validate final values after workers finish through a proper handoff.

Run topology blocks:

```text
same physical core/SMT siblings
different cores same socket
different sockets/NUMA nodes
container cpuset/quota configuration
```

Not every environment permits reliable pinning. Record actual placement and report uncertainty.

Retain per-role results in reader/writer experiments. An aggregate operations/s score can hide a
regression in the production-critical role; changing actor ratios also changes the experiment.

## Result criteria

For a narrow contract/layout question, stop when the relevant guarantee and its target limits
are established. Reuse comparable existing measurements; new JMH/PMU runs are warranted when
they resolve an actual attribution or mitigation decision. A negative or inconclusive result
can justify keeping the baseline or choosing the next discriminator.

The stronger claim “false sharing materially caused the regression” requires:

- verified independent variables and same-line placement in baseline;
- supported coherence evidence consistent with writer invalidation, or explicit limitation;
- a separation/ownership change reduces coherence/retry CPU in the same operation;
- useful throughput/tail/CPU per operation improves across relevant topology;
- correctness/consistency are unchanged or the change is explicit;
- footprint/allocation/GC/locality do not create a worse production trade.

## Troubleshooting

```text
@Contended shows no layout change
  -> EnableContended/RestrictContended, annotation group, fork flags, wrong JDK, metadata
layout changes but performance does not
  -> not false sharing, insufficient write rate/topology, other bottleneck
performance improves but coherence counter does not
  -> changed alignment/locality/codegen/work; investigate before attribution
only cross-socket regression
  -> remote coherence/NUMA/placement; production scheduler topology matters
padding causes GC/cache regression
  -> ownership/batching/striping alternative or keep baseline
```

## Authoritative references

- [Linux false sharing](https://docs.kernel.org/kernel-hacking/false-sharing.html) — writer/reader interference and mixed lock/data cases; its native layouts are examples, not Java layout guarantees.
- [Linux perf security](https://docs.kernel.org/admin-guide/perf-security.html)
- [Linux perf list/stat documentation](https://man7.org/linux/man-pages/man1/perf-stat.1.html)
- [OpenJDK JMH](https://github.com/openjdk/jmh)
- [JMH 1.37 false-sharing sample](https://github.com/openjdk/jmh/blob/1.37/jmh-samples/src/main/java/org/openjdk/jmh/samples/JMHSample_22_FalseSharing.java)
  — harness state padding and reader/writer topology; its commented JDK 8 annotation is not a
  current-JDK compilation recipe.
- [OpenJDK JOL](https://github.com/openjdk/jol)
