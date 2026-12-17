# Container budget

## The arithmetic that creates OOM-kill risk

```
Limit: 2 GB.  -Xmx = 2 GB.

Peak cgroup charge can approach:
  resident heap up to 2 GB + 256 MB Metaspace + 128 MB code cache
  + resident stacks/native/internal/file pages ≈ 2.5 GB > limit → OOM-kill risk
```

The heap is a _share_ of the consumption, not the consumption. Budget every region and
leave headroom.

## The arithmetic, worked

Start from one explicitly identified cgroup limit and a conservative simultaneous charge
budget. Units below are MiB (2^20 bytes), matching JVM `m`; Kubernetes `Mi` is distinct from
`M`. These are illustrative assumptions, not a measured universal non-heap allowance:

```
Limit                                    2048 MiB
Tracked non-heap capacity allowance        520 MiB (validated against residency/peaks)
Additional native resident allowance       100 MiB (maps/allocator evidence, no double count)
Other cgroup charges                        50 MiB (file/tmpfs/kernel/other processes)
Uncertainty/recovery headroom               100 MiB
                                         --------
Remaining candidate heap ceiling           1278 MiB
Rounded-down trial choice                  1248 MiB → -Xmx1248m
Equivalent percentage if detected limit is 2048 MiB: 60.9375%
```

NMT committed can inform a conservative capacity envelope, but is not resident usage; do
not obtain the extra 100 MiB by subtracting NMT committed from RSS. The tracked allowance must
include all relevant categories and be remeasured at the candidate heap/thread settings.
Identify container versus pod/ancestor scope: a sidecar in a sibling cgroup is not normally
charged to the application container's leaf limit, but can contribute at a shared ancestor.

A finite leaf limit does not remove ancestor constraints. For each applicable finite limit,
subtract the simultaneous allowances inside that scope, counting each domain once. The heap
candidate must fit every scope: use the smallest remaining ceiling, not merely the smallest
nominal limit. For example, these illustrative MiB allowances include the same application
and other leaf charges in both rows, plus a sibling only in the ancestor:

| Scope            | Limit | App non-heap |    Other charges | Headroom | Candidate heap ceiling |
| ---------------- | ----: | -----------: | ---------------: | -------: | ---------------------: |
| Application leaf |  2048 |          512 |               64 |      128 |                   1344 |
| Shared ancestor  |  2048 |          512 | 64 + 256 sibling |      128 |                   1088 |

The shared ancestor constrains this example to 1088 MiB before alignment and workload
validation, even though the leaf also has a finite limit. Do not sum the two budgets or
subtract the sibling again from the leaf. This follows the cgroup v2
[hierarchical controller contract](https://docs.kernel.org/admin-guide/cgroup-v2.html#what-is-cgroup).

If the effective limit or JVM-detected memory is unknown, pass the deployment limits, live
flags, PID/start identity and cgroup path/controller evidence to `jvm-platform` (Container limits); the
needed result is the applicable capacity scope and detected memory value. If that skill or
access is unavailable, keep the subtraction symbolic and identify the missing read. A cgroup
v2 leaf's `memory.max=max` does not exclude an ancestor constraint or establish a safe workload
budget. Do not substitute a Kubernetes request, host RAM or a guessed percentage for that decision.

Choose `-Xms` separately from startup, residency/uncommit and SLO evidence; equality with
`-Xmx` is not implied by this capacity arithmetic. The percentage is derived from the
subtraction, never chosen first. In Windows Temurin 25.0.3 startup probes with `-XX:MaxRAM`
standing in for detected memory, defaults selected 1024 MiB from 4096 MiB, 128 MiB from
512 MiB, 100 MiB from 200 MiB and 512 MiB from 2048 MiB. These are observed points, not a
universal 128 MiB floor or fixed transition. `MinRAMPercentage` sizes the **maximum heap
on small-memory systems**, not `-Xms`. In that same build, `MaxRAM=200m` with
`MaxRAMPercentage=10` still selected 100 MiB; `MaxRAM=2g` with the same percentage selected
206 MiB after alignment. A percentage alone does not guarantee the calculated ceiling.

Verify the effective `MaxHeapSize` with the candidate flags and target build/collector,
then validate the actual deployment's detected memory and workload fit. The synthetic probes
below do not test cgroup detection. Prefer a disposable reproduction with matching resource
configuration for new JVM launches: a second JVM in a pressured cgroup adds its own heap,
native and diagnostic overhead and can trigger a kill. Near a hard limit, first use available
telemetry, logs and bounded OS/cgroup reads; even attach clients need overhead allowance.
Do not copy a large application `-Xms` or pre-touch setting into an incident probe.

Run these small ergonomics probes only where their additional footprint is acceptable:

```bash
java -XX:MaxRAM=200m -XX:MaxRAMPercentage=10 -XX:+PrintFlagsFinal -version
java -XX:MaxRAM=2g -XX:MaxRAMPercentage=10 -XX:+PrintFlagsFinal -version
# Fixed ceiling: on the verified build this selects 20 MiB, overriding percentage sizing.
java -XX:MaxRAM=200m -XX:MaxRAMPercentage=10 -Xmx20m -XX:+PrintFlagsFinal -version
```

Use explicit `-Xmx` when a fixed ceiling is required, and inspect the effective value for
alignment/other constraints. For percentage sizing, inspect the small-memory rule and
effective flags rather than assuming `MaxRAMPercentage` always wins.
See [JDK 25 heap ergonomics](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/runtime/arguments.cpp)
(`Arguments::set_heap_size`) for the ordering. The remainder of the identified cgroup
budget covers native memory, file/kernel charges, other processes in that scope and
headroom. Derive a higher percentage only from measured peaks; at 90% of 2048 MiB, about
205 MiB remains for all of these charges before heap alignment, which may or may not fit.
What the JVM detects from the cgroup, and every ergonomic derived from it, is
jvm-platform (Container limits); what the cgroup charges beyond RSS is Linux diagnostics.

The GC line deserves its own measurement: the collector's native structures scale with
heap size _and_ GC thread count. An isolated Windows Temurin 25.0.3 startup/exit probe with
`-Xms512m -Xmx512m -XX:+UseG1GC` reported about 79.1 MiB NMT GC committed with
`-XX:ActiveProcessorCount=24` (18 parallel GC workers), versus 46.5 MiB with a count of 2
(2 workers). These are controlled startup observations; attribute individual allocations and
production peaks separately. The upstream G1 design delivered in JDK 26
includes two card tables ([JEP 522](https://openjdk.org/jeps/522), status checked 2026-11-30;
about 0.2% of heap each under its described sizing).
The second replaces another auxiliary structure, so measure the net GC-native footprint
change rather than assuming an unconditional additional 0.2% over the previous release.

## Measuring, not estimating

```bash
# NMT must be enabled at start — it cannot be turned on for a running process
java -XX:NativeMemoryTracking=summary -jar app.jar

# Substitute a PID verified against process start time, command and namespace.
# Check `jcmd <pid> help` for command availability on the deployed build.
jcmd <pid> VM.native_memory summary
```

```
Total: reserved=4096MB, committed=968MB

-  Java Heap (reserved=2048MB, committed=512MB)   ← governed by -Xms/-Xmx
-  Metaspace (reserved=128MB, committed=64MB)    ← non-class metadata (illustrative)
-      Class (reserved=1056MB, committed=76MB)   ← class-space/category accounting; inspect nested lines
-     Thread (reserved=135MB, committed=14MB)     ← illustrative stacks; 131 threads
-       Code (reserved=247MB, committed=48MB)     ← code cache
-         GC (reserved=72MB,  committed=72MB)     ← card table, remembered sets
-   Compiler (reserved=6MB,   committed=6MB)      ← JIT workspace
-     Symbol (reserved=22MB,  committed=22MB)     ← symbol and string tables
```

This is an abbreviated schematic, not a complete summable NMT report; categories and nested
metadata breakdowns vary by build. Do not add a nested subtotal again to top-level totals.

Two readings this makes immediate and no heap dashboard offers: NMT `reserved` is virtual
address accounting, while `committed` is memory the JVM has made accessible—not proof that
every page is resident or currently charged. Reconcile category totals with process RSS/PSS,
cgroup `memory.current`/`memory.stat` and untracked native/file pages. Container sizing is
decided by their measured peaks and overlap, not one committed ratio.

The JDK Troubleshooting Guide's own figure for NMT is a 5–10% performance cost plus two
machine words per `malloc` block; `detail` mode records call sites and costs more. Measure
the overhead on your own workload before enabling `detail` in production.

Growth is attributed with a diff, not with two screenshots:

```bash
jcmd <pid> VM.native_memory baseline
# ... wait for the growth to happen ...
jcmd <pid> VM.native_memory summary.diff        # per-region delta against the baseline
```

Without `jcmd` access, periodic JFR events such as `jdk.NativeMemoryUsage`,
`jdk.NativeMemoryUsageTotal`, `jdk.ResidentSetSize` and `jdk.ContainerMemoryUsage` (verify
presence, enablement and period on the exact JDK/settings) provide correlated series. They
do not make NMT committed, RSS and cgroup usage interchangeable. The two NMT events require
NMT to have been enabled at startup; enabling their JFR settings later does not activate NMT
([JDK 25 event implementation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/periodic/jfrNativeMemoryEvent.cpp)).
When NMT was off, use available process maps, RSS/cgroup and pool metrics, and label missing
category attribution as unknown. An empty NMT event stream does not mean zero native memory;
plan a restart with NMT only when that additional evidence is needed and a restart is feasible.

For the `direct` BufferPoolMXBean, compare `TotalCapacity` with `MaxDirectMemorySize` and
inspect `MemoryUsed` separately for backing-allocation accounting. On HotSpot 25.0.3,
`Bits.tryReserveMemory` enforces the capacity counter, while its memory-used counter records
the allocation size; alignment can make the latter exceed the configured capacity ceiling.
Neither counter measures RSS, and neither covers arbitrary JNI/FFM allocations. The
[BufferPoolMXBean contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.management/java/lang/management/BufferPoolMXBean.html)
also permits `MemoryUsed=-1` when unavailable; preserve that as unknown, not zero or a
negative budget allowance. Budget backing allocation and allocator overhead without adding
the same tracked bytes again under NMT. Use [Off-heap memory](../off-heap-memory/guide.md) for buffer ownership and sizing.
See the pinned [capacity check and counters](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/java.base/share/classes/java/nio/Bits.java)
and [direct-buffer allocation](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/java.base/share/classes/java/nio/Direct-X-Buffer.java.template).

On HotSpot 25, native allocations through `Arena.ofAuto()` share the `Bits` reservation
limit and direct-pool counters with `ByteBuffer.allocateDirect`. Native allocations through
confined, shared and global arenas do not use that reservation path; creating an
`asByteBuffer()` view does not add a reservation. Include automatic-arena demand in the same
direct-memory capacity budget, without counting it again as separate FFM memory; budget
other native paths separately. A direct-memory reservation failure therefore does not prove
that a `ByteBuffer` caller caused it. Choose arena kind from ownership and lifetime needs,
not to evade a limit. These are implementation-specific accounting rules: inspect the target
build and allocation path. See the pinned [arena selection](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/jdk/internal/foreign/ArenaImpl.java)
and [native-segment reservation and cleanup](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/jdk/internal/foreign/SegmentFactories.java).

## When RSS is bigger than NMT

NMT covers instrumented HotSpot allocation paths, not every native allocation made by the
JDK libraries, JNI code, allocator or mapped files. NMT committed and RSS are different
accounting sets; their difference is a clue, not an estimate of missing native bytes.

| Symptom                                                        | Possible cause                                                                                                        | How to distinguish                                                                                                | What to measure                                                                                                  | Likely remediation                                                                                                                                                                                                                                             |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resident/cgroup peaks track heap commitment and heap dominates | Heap policy may consume the budget, but NMT committed is not itself RSS                                               | Correlate heap committed/used, RSS/PSS and `memory.stat` at the same timestamps                                   | The arithmetic above with peak overlap                                                                           | Smaller/flexible heap, reduced state or larger limit according to SLO                                                                                                                                                                                          |
| NMT `Metaspace`/`Class`/`Code` rising, RSS follows             | Metaspace or code cache growth                                                                                        | `summary.diff` names the region                                                                                   | `VM.metaspace`, `Compiler.codecache`                                                                             | [Metaspace](../metaspace-internals/guide.md); jvm-execution (Code cache)                                                                                                                                                                                       |
| NMT `Thread` high                                              | Platform-thread count and stack reserve/commit                                                                        | `threads #N`, stack reserved/committed and actual RSS/PSS                                                         | Thread lifecycle, `-Xss`, native/Java call depth                                                                 | Bound platform threads; reduce `-Xss` only after stack-safety testing; virtual threads shift—not erase—memory                                                                                                                                                  |
| NMT `Other`/`Internal` rising                                  | Direct/Unsafe or JVM-internal tracked paths are hypotheses; category is build/path-specific                           | `summary.diff`, NMT detail sites and direct-pool trend; do not equate the category with one API                   | BufferPoolMXBean covers direct-buffer accounting, not arbitrary FFM/JNI                                          | [Off-heap memory](../off-heap-memory/guide.md)                                                                                                                                                                                                                 |
| RSS grows while NMT stays flat                                 | Already-committed heap/native pages becoming resident, mapped-file working-set growth, or untracked native allocation | Compare heap used/committed and per-mapping residency before attributing an anonymous mapping to a native library | `System.map`/`System.dump_map` (Linux, Windows, macOS on 25); Linux `smaps` RSS/PSS; platform residency counters | Identify the growing resident domain first; unchanged NMT does not prove a native leak. For untracked allocation evidence, inspect `VM.dynlibs`/`jdk.NativeLibrary` and route to [Off-heap memory](../off-heap-memory/guide.md) or jvm-execution (JNI and FFM) |
| RSS − tracked resident memory grows on glibc, many threads     | malloc arenas/fragmentation are one hypothesis                                                                        | Mapping/smaps plus allocator statistics; controlled trim response is evidence, not proof                          | Compare RSS/PSS, faults, CPU and latency at equal load                                                           | Experiment with arena/trim policy and measure contention/CPU; allocator behavior belongs to `jvm-platform` (Linux diagnostics)                                                                                                                                 |
| RSS flat, cgroup usage climbing                                | File/page cache, tmpfs, shared or kernel charges assigned to the cgroup                                               | `memory.stat` categories and PSI/events versus process mappings                                                   | `memory.current`, `memory.stat`, RSS/PSS and I/O/writeback                                                       | Bound/rotate output and provide headroom; a persistent volume preserves files but does not inherently avoid page-cache charging (`jvm-platform` (Linux diagnostics))                                                                                           |
| Mapped files large                                             | `FileChannel.map`, CDS/AOT archives, memory-mapped caches                                                             | `System.map`/`smaps` distinguishes virtual size, RSS/PSS, clean and dirty pages                                   | Resident/dirty bytes and writeback pressure—not mapping length alone                                             | Bound active mappings; clean pages are readily reclaimable, dirty pages require writeback and can still be reclaimed later                                                                                                                                     |

## Reserved, committed, used

| Number                  | Who reports it                                         | What it means                                                                 |
| ----------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------- |
| virtual size / reserved | `ps` `VSZ`, NMT `reserved` (different accounting sets) | address ranges; not physical residency and not directly additive              |
| committed               | NMT `committed`                                        | JVM-tracked range made accessible/committed; pages may still be nonresident   |
| used                    | JMX, Micrometer, dashboards                            | logical occupancy inside a managed pool; meaning is pool-specific             |
| resident                | `ps` `RSS`, `smaps` RSS/PSS                            | current process-resident pages; shared-page accounting needs care             |
| cgroup charged          | `memory.current` / `memory.stat`                       | anon, file and other charges against the cgroup limit; not simply process RSS |

Linux `VmHWM` is a historical RSS high-water mark, not current residency. Reading it beside
NMT or `memory.current` at one timestamp does not show that their peaks overlapped or when
that RSS peak occurred. Keep it as peak evidence; use current RSS/PSS and a correlated time
series to test overlap ([Linux `/proc` field definitions](https://docs.kernel.org/filesystems/proc.html)).

```bash
ps -o pid,rss,vsz,comm -p <verified-pid>
# On common Linux ps implementations RSS/VSZ are KiB; check the tool's units.
# VSZ includes reservations; memory cgroup limits constrain charges, not VSZ.
```

## Pre-deploy checklist

- [ ] Full budget summed by the arithmetic above: heap + Metaspace + code cache + stacks +
      direct + internal + GC structures + what NMT does not see + a margin, and the sum
      fits the limit — not a percentage picked first. Account for the collector's native
      structures and release changes, including JDK 26 G1's replacement of an auxiliary
      structure with a second card table; measure the net effect as described above.
- [ ] Fixed versus variable `-Xms` chosen from measured startup, residency, uncommit and SLO behavior
- [ ] `MaxMetaspaceSize` either justified as a fail-fast budget or deliberately omitted, with loader/class-space alerts
- [ ] Effective segmented code-cache sizes and peak/compiler events reviewed on the target build
- [ ] Platform-thread stack reservation and observed committed/resident peak budgeted; `-Xss × count` is an approximation, not a bound on all native stacks
- [ ] Direct-memory limit/pools measured, including automatic-arena allocations on HotSpot 25;
      confined/shared/global arena allocations, JNI and some Netty/no-cleaner paths need separate budgets
- [ ] Applicable leaf/ancestor limits and the target JVM's detected memory verified; an explicit
      deployment limit alone does not prove the ergonomic sizing denominator is correct

## In Kubernetes

- [ ] `-Xmx` or `MaxRAMPercentage` leaves room for every non-heap region
- [ ] Exact JDK vendor/update validated against the deployed cgroup version/controllers; do not rely only on a minimum major
- [ ] Alert on heap plus Metaspace/code, direct-buffer pools, platform-thread count, RSS/PSS and cgroup usage/events; JMX “nonheap” excludes important native domains
- [ ] Pod restarts correlated with `OOMKilled` versus `OutOfMemoryError` — they are
      different diagnoses with different fixes
