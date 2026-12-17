# Diagnosing per-segment exhaustion

Output shapes below are from Temurin 25.0.3 (`jcmd`, `jstat`, `jfr metadata`). The numbers in
the first block are illustrative; address-bound lines are omitted.

## Read every available heap line

```
jcmd <pid> Compiler.codecache

CodeHeap 'non-profiled nmethods': size=119168Kb used=54732Kb  max_used=54732Kb  free=64436Kb
CodeHeap 'profiled nmethods':     size=119168Kb used=118940Kb max_used=118940Kb free=228Kb
CodeHeap 'non-nmethods':          size=7488Kb  used=3102Kb   max_used=3102Kb   free=4386Kb
CodeCache: size=245824Kb, used=176774Kb, max_used=176774Kb, free=69050Kb
 total_blobs=8214, nmethods=6890, adapters=411, full_count=0
Compilation: enabled, stopped_count=0, restarted_count=0
```

The consolidated line is 176774/245824, about 71.9% — unremarkable. `profiled nmethods` is
118940/119168, about 99.8% — little headroom — while `non-profiled` sits at under half.
This ratio alone does not prove allocation failure: small methods may still fit. When a
request cannot fit or expand its preferred heap, it may fall back to `non-profiled`
(`segments-and-sizing.md`, "The allocation fallback"). Growth there beyond the expected
tier mix is a spill hypothesis; confirm with allocation diagnostics. Compilation stops only when the
applicable fallback also cannot satisfy the allocation. CPU and latency may then regress
because affected methods remain at a lower tier or interpreted; quantify that effect from
profiles and service metrics rather than assuming a fixed multiplier.

The last line is the single most direct one in the output. `Compilation: enabled` versus
`disabled (not enough contiguous free space left)`, and `stopped_count` / `restarted_count`
say whether the compiler has ever been stopped and whether it came back. `full_count` on the
`CodeCache:` line is the number of times any heap reported full.

`bounds` are `[low, high (committed), high_boundary (reserved)]` — the middle address moves as
the heap commits; the difference between the first and last is the reservation.

Three separate diagnoses hide behind "the code cache": one segment exhausted and spilling
while the aggregate looks fine, the cache genuinely full (a binary event with a log message),
and sustained pressure on the total (gradual degradation, a stream of `CodeCache GC` causes in
the GC log, and no warning at all).

## Symptom to cause

| Symptom                                                                                                                           | Candidate explanation                                                                                | Confirm or distinguish with                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `CodeHeap 'profiled nmethods' is full. Compiler has been disabled.` in stdout or the JVM log                                      | Allocation failed after applicable fallback; capacity, fragmentation or expansion failure            | Per-heap free/committed bounds, largest free block, requested size and `jdk.CodeCacheFull.codeBlobType`                  |
| `CodeCache is full. Compiler has been disabled.` (no heap name)                                                                   | Unsegmented cache; a sub-240 MB explicit reserve without `+SegmentedCodeCache` is one possible cause | One unnamed heap in `Compiler.codecache`; flags and `jdk.CodeCacheConfiguration` sizes                                   |
| GC log: `Pause Full (CodeCache GC Threshold)` on Parallel/Serial, `Pause Young (Concurrent Start) (CodeCache GC Threshold)` on G1 | Allocation crossed `SweeperThreshold`; the code cache requested the GC                               | `-Xlog:codecache=info` trigger lines; compiler-counter deltas; `unloading-and-gc.md`                                     |
| GC log: `(CodeCache GC Aggressive)`                                                                                               | Free ratio at or below the effective `StartAggressiveSweepingAt` threshold                           | Effective flag, time-aligned totals and reclaimed bytes; successful reclamation can avoid a compiler stop                |
| CPU up, no load change, dashboard "Code Cache" at ~70%                                                                            | Cache pressure is one possibility; ordinary compilation, GC or application work may explain CPU      | Per-heap trends, stop/restart deltas and CPU attribution; a healthy cache redirects diagnosis                            |
| Per-heap `used` oscillating by tens of MB with the compiler never disabled                                                        | Possible cold-code flushing/recompilation or class unloading churn                                   | Cold-code/unloading logs, class lifecycle and compilation rate; `jdk.JITRestart` is not expected without a compiler stop |
| `java.lang.OutOfMemoryError: Out of space in CodeCache for adapters` in an application thread                                     | Adapter allocation failed through all available fallback heaps                                       | Every heap, contiguous capacity, `adapters=` count and compiler-buffer demand                                            |
| `… Out of space in CodeCache for method handle intrinsic`                                                                         | Same heap, minted by `MethodHandle` / `invokedynamic` traffic (`systemDictionary.cpp`)               | Same; inspect compiled `LambdaForm` / `Invokers` entries with `Compiler.codelist`; validate analytics name coverage      |
| `Compilation: disabled` for minutes, `restarted_count=0`                                                                          | Recoverable stop without reclamation, disabled flushing/unloading, or permanent compiler shutdown    | `jcmd <pid> VM.flags -all`, including `UseCompiler`; preceding errors, analytics, unloading logs and later samples       |
| Long-running service degrades, cache "not full", `free` in the tens of MB                                                         | Fragmentation may prevent an allocation from fitting; non-cache causes also remain possible          | Failure reason/size, free blocks plus unused tail, expansion and fallback; CPU evidence for the service regression       |
| Allocation failing only for one large method                                                                                      | Same, or its generated nmethod is larger than any available block                                    | `jdk.CompilationFailure`, compiler logs, and analytics; `PrintCompilation` shows bytecode size, not nmethod size         |
| Java heap fine, reserve large, code-cache usage high, no warnings, latency creeping                                               | Evidence insufficient to attribute or exclude code-cache cost                                        | Per-heap trends, GC causes, compilation/tier history, `jdk.Deoptimization` and application CPU profiles                  |

## jstat -compiler

```bash
jstat -compiler <pid>
```

```
Compiled Failed Invalid   Time   FailedType FailedMethod
    6431      7       2    18.42          1  java.util.regex.Pattern compile
```

| Column                        | Counter (`jstat_options`)                  | Meaning                                                                                                                                         |
| ----------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `Compiled`                    | `sun.ci.totalCompiles`                     | Compilation tasks completed successfully since process start                                                                                    |
| `Failed`                      | `sun.ci.totalBailouts`                     | Compilations the compiler abandoned without producing code — method too large, an unsupported construct for that tier, or an internal heuristic |
| `Invalid`                     | `sun.ci.totalInvalidates`                  | Compiler task invalidation accounting; not a count of runtime deoptimizations                                                                   |
| `Time`                        | `java.ci.totalTime / sun.os.hrt.frequency` | Cumulative seconds spent compiling                                                                                                              |
| `FailedType` / `FailedMethod` | `sun.ci.lastFailedType` / `…Method`        | Compilation kind (normal/OSR/native, subject to counter flags) and last failed method; not tier                                                 |

The column is labelled `Failed`, and material calling it `Bailout` is quoting the counter
name, not the tool. A rising `Failed` with the same last method suggests repeated failures,
but intervening failures may have different identities. Use compilation IDs and failure messages
to establish the cause: compiler buffer or code installation exhaustion is not ruled out by
this counter. The method may retain a previously installed version, so inspect tier history
and CPU profiles before attributing interpreter cost. Use `jdk.Deoptimization` for runtime
deoptimization evidence, rather than equating it with `Invalid`.
The same compiler statistics are exposed in JFR as `jdk.CompilerStatistics` (`compileCount`,
`bailoutCount`, `invalidatedCount`, `nmethodsSize`, `nmethodCodeSize`).

## Compiler.CodeHeap_Analytics

`Compiler.codecache` reports totals. `Compiler.CodeHeap_Analytics` reports what is _in_ each
heap and exposes the free-block distribution needed to reason about contiguous capacity. It
acquires HotSpot locks while aggregating and its cost grows with cache contents; capture it on
demand, record duration on a production-sized JVM, and do not turn it into a polling metric.

```bash
jcmd <pid> help Compiler.CodeHeap_Analytics
# Syntax : Compiler.CodeHeap_Analytics  [<function>] [<granularity>]
# function : aggregate, UsedSpace, FreeSpace, MethodCount, MethodSpace, MethodAge,
#            MethodNames, discard  (STRING, default "all")
# granularity : smaller value -> more detail (INT, default 4096)

jcmd <pid> Compiler.CodeHeap_Analytics aggregate     # fresh snapshot before each FreeSpace
jcmd <pid> Compiler.CodeHeap_Analytics FreeSpace     # print from the snapshot
jcmd <pid> Compiler.CodeHeap_Analytics discard       # release the C-heap the snapshot uses
```

Print functions normally need a prior `aggregate` in the same JVM, otherwise they
answer `No aggregated data available for heap … Run function aggregate first.` `FreeSpace`
can also print this message after a successful aggregation when a heap has no reclaimed
free-list blocks; it does not establish zero allocatable space. `all` aggregates, prints all
sections and discards the snapshot. It holds the compilation/code-cache locks through printing
on 25.0.3+9; its output can exceed 1,500 lines even on an idle JVM. Capture it to a file only
when that detail is needed. A later print command needs a new aggregation.

On 25.0.3+9, standalone `MethodNames` is listed in help but only prints a refusal, even with
exit status zero: it is available only inside `all`. Verify actual name entries before counting
them. In an owned capture, `all` emitted name-section headers but omitted known live nmethods
that `Compiler.codelist` did list; an empty section did not prove their absence.
Use `jcmd <pid> Compiler.codelist` when the question concerns alive compiled methods. Its scope
does not include every runtime stub/adapter or methods that were never compiled.

On tested Temurin 25.0.3+9, `FreeSpace` is not a repeatable read of an unchanged snapshot.
`CodeHeapState::print_freeSpace` overwrites saved free-block lengths while calculating the
Free-Occupied-Free triples. A second `FreeSpace` without a fresh `aggregate` can therefore
report hypothetical coalesced space as already free. This changes the diagnostic data, not
the live allocator's blocks. Preserve the first output and command order; run `aggregate`
again before another `FreeSpace`. Timestamp the
aggregation when relating blocks to a failure; repeated printing alone establishes neither
reclamation nor a larger allocatable block. Recheck this implementation detail on another build.

What each section gives, per heap:

- **Global CodeHeap statistics** — `freeSpace`, `usedSpace`, `Tier1 Space`/`Tier2 Space` (the
  tool's names for C1 and C2 code), `Alive Space`, `not entrant`, `stubSpace`, each with a
  block count and a percentage of capacity. `not entrant` space that is large and stable is
  retired code not yet reclaimed; inspect unloading eligibility and surviving frames before
  attributing it to an absent GC.
- **Free blocks** — `Free space in CodeHeap '…' is distributed over N free blocks`, the
  **List of all Free Blocks** with each size, and the **Top Ten Free Blocks**. The first entry
  of the top ten is the largest reclaimed free-list block in that snapshot. Unused committed
  tail space and possible expansion are separate allocation sources, and fallback can use
  another heap. **Top Ten Free-Occupied-Free
  Triples** shows which occupied gaps, if freed, would coalesce into a large block — the
  tool's own estimate of what unloading could recover.
- **Largest Used Blocks** — the biggest nmethods by name, which is where to look when one
  huge C2 method (a generated dispatcher, a giant `switch`) is what keeps failing to fit.
- **Space usage & fragmentation** — a granule map of the heap, where a scattered pattern of
  `not entrant` and free granules is fragmentation made visible.
- **Method age by CompileID** — relative compilation order, not elapsed time, last execution
  or execution frequency. Young code can be normal warm-up or first-time compilation; old
  code can be retained but cold. Establish churn from repeated method identities and
  replacement/unloading over time, and establish a hot working set with execution evidence.
- **Method names** — names, tiers and states for the nmethods actually reported. Check the
  dispatch and coverage limits above before using this section to count `LambdaForm`, proxy
  or generated-class methods; a header alone is not a usable inventory.

The same report prints automatically at exit, and on the first full condition per heap, with
`-XX:+UnlockDiagnosticVMOptions -XX:+PrintCodeHeapAnalytics`.

## Logging

```bash
java -Xlog:codecache=info,gc:file=cc.log:time,uptime -jar app.jar

# The source of truth for tags on your build
java -Xlog:help 2>&1 | grep -o codecache
```

Lines worth knowing by sight on 25 (all reproduced):

| Line                                                                                     | Meaning                                                                                                  |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `ReservedCodeCache size 245760K changed to total segments size NonNMethod 7488K …`       | Startup ergonomics adjusted the total to fit the heaps (info)                                            |
| `Triggering threshold (T%) GC due to allocating A% since last unloading (…)`             | Code cache requested a GC                                                                                |
| `Triggering aggressive GC due to having only N% free memory`                             | Under `StartAggressiveSweepingAt`                                                                        |
| `Allocation rate: … cold gc count: N …`                                                  | Cold heuristic recalculated at an unloading                                                              |
| `Unknown code cache pressure; don't age code` / `No code cache pressure; don't age code` | First measurement, or no net usage increase/nonpositive interval; does not exclude allocation/free churn |
| `Code cache critically low; use aggressive aging`                                        | `cold_gc_count` forced to 2                                                                              |
| `Code cache is full - disabling compilation`                                             | `handle_full_code_cache` stopped the compiler                                                            |
| `CodeHeap '…' is full. Compiler has been disabled.` (warning level)                      | Printed once per heap; the next line names the flag to raise                                             |
| `Restarting compiler`                                                                    | Restart attempt; confirm current state and restarted counter                                             |

`-Xlog:compilation+codecache=debug` selects per-compilation heap dumps. Plain
`codecache=debug` matches only the exact single-tag set and misses them; `codecache*=debug`
also includes combined tag sets. Use a bounded capture with an output-size budget rather
than continuous high-volume diagnostics.

## JFR events

Event fields were checked against `jfr metadata` on 25.0.3; enablement and thresholds below
come from the 25.0.3+9 `default.jfc`, not from event metadata:

| Event                        | Default setting (`default.jfc`) | Use                                                                                                                                                                                                      |
| ---------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `jdk.CodeCacheStatistics`    | `everyChunk`                    | One sample per heap (`codeBlobType`, `unallocatedCapacity`, `entryCount`, `methodCount`, `adaptorCount`, `fullCount`) per chunk — a coarse series unless the period is set explicitly                    |
| `jdk.CodeCacheFull`          | on full                         | Fires when a heap is full **after** the fallback failed; `codeBlobType` names the heap originally requested, `fullCount` how many times                                                                  |
| `jdk.CodeCacheConfiguration` | `beginChunk`                    | Settled sizes: `reservedSize`, `nonNMethodSize`, `profiledSize`, `nonProfiledSize`, `expansionSize`, `minBlockLength`; zero profiled size also occurs in modes without profiling, so inspect flags/heaps |
| `jdk.JITRestart`             | on restart attempt              | `freedMemory`, `codeCacheMaxCapacity`; on 25.0.3+9 this event alone does not prove the compiler resumed — correlate state and counters                                                                   |
| `jdk.CompilerStatistics`     | periodic                        | `bailoutCount`, `invalidatedCount`, `nmethodsSize`, `nmethodCodeSize` — the `jstat -compiler` columns as a series                                                                                        |
| `jdk.CompilationFailure`     | disabled                        | When enabled: `failureMessage`, `compileId` — what the compiler said when a method did not fit or bailed out                                                                                             |
| `jdk.Compilation`            | threshold 1000 ms               | Tier and size for captured compilations only; `profile.jfc` uses 100 ms. Inspect effective threshold before estimating tier mix or rate                                                                  |

### Capture and sharing

Use an authorized target process and an existing protected directory writable by that JVM.
Choose the duration and event coverage for the question, and keep the recording and exports
under the incident's access and retention policy. The matching `profile.jfc` and `default.jfc`
enable `jdk.InitialEnvironmentVariable` and `jdk.InitialSystemProperty`; values can include
secrets. A narrower custom `.jfc` can reduce collection, but inspect effective settings and
overlapping recordings before relying on that boundary.

The example uses `profile` only when that broader collection is appropriate. Replace the
absolute paths below with approved locations visible to the target JVM and analysis tool;
wait for the bounded recording to finish before printing it.

```bash
jcmd <pid> JFR.start settings=profile duration=300s filename=/protected/incident/codecache.jfr
jfr print --events jdk.CodeCacheStatistics,jdk.CodeCacheFull,jdk.CodeCacheConfiguration,jdk.JITRestart /protected/incident/codecache.jfr > /protected/incident/codecache-summary.txt
```

`jfr print --events` selects the output view; it does **not** remove events from the `.jfr`.
Prepare and inspect the actual sharing artifact, such as a minimized text/JSON export,
redacting sensitive fields while preserving timestamps, heap identities and diagnostic
values needed for the question. Method names, paths and addresses in JFR, compilation logs
or analytics can also be sensitive. An event allowlist alone is not a sanitization guarantee,
and a reviewed export does not make the raw recording safe to share. Transfer raw recordings
only when their contents and destination are within the authorized scope.

For a real time series, set `jdk.CodeCacheStatistics#period=10 s` in a custom `.jfc` — the
default `everyChunk` is one sample per chunk rotation.

### JFR capture coverage

On the matching 25.0.3+9 templates, `profile.jfc` enables `jdk.Compilation` with a **100 ms**
duration threshold; `default.jfc` uses **1000 ms** and disables `jdk.CompilationFailure`.
Thus the profile command above captures slow compilations, not every compilation. Absence
of C1 events does not establish absence of C1 activity, and a recording with no failure events
does not exclude failures when that event was disabled. Inspect actual recording settings,
including overrides and overlapping recordings; the template alone records only the defaults.

For total rate, use timed deltas of `jdk.CompilerStatistics.compileCount` or `jstat -compiler`
from the same JVM and interval, allowing for sample boundaries. For tier mix, repeated-method
churn or compilation after a recovery transition, use adequate existing compilation logs or
a short capture with `jdk.Compilation` enabled and its threshold set to `0 ms`. Enable
`jdk.CompilationFailure` when failure reasons matter. Check coverage, data loss and capture
cost; neither an event count nor a lifetime counter is automatically an interval total.
Changing a capture's threshold changes its population, so do not compare raw event rates
across differently configured recordings as if the workload changed.

If complete capture is unavailable, preserve the tier/fallback hypothesis and use the
available aggregate rate and heap evidence; do not choose a segment split from sampled
long-running compilations alone.

## Continuous metrics

```
jvm_memory_used_bytes{area="nonheap", id="CodeHeap 'profiled nmethods'"}
jvm_memory_used_bytes{area="nonheap", id="CodeHeap 'non-profiled nmethods'"}
jvm_memory_used_bytes{area="nonheap", id="CodeHeap 'non-nmethods'"}
jvm_memory_max_bytes{area="nonheap",  id="CodeHeap 'profiled nmethods'"}
```

HotSpot exposes each memory pool through JMX, and Micrometer commonly preserves the pool name
in the `id` tag. Verify names and `max` semantics in the exporter/version actually deployed;
do not assume every JVM or registry produces these exact labels. Keep per-pool series and
correlate pressure with compiler state and GC causes instead of alerting on a sum alone.

## The adapter OutOfMemoryError

The `non-nmethods` heap does not fail like the other two. Adapters are created when a method
is linked (`Method::make_adapters`); when allocation and all available fallback heaps fail,
the linking thread throws `java.lang.OutOfMemoryError: Out of space in CodeCache for
adapters` — during initialisation it is `vm_exit_during_initialization` with the same text.
`MethodHandle` intrinsics fail the same way with `… for method handle intrinsic`
(`systemDictionary.cpp`). The stack trace points at whatever class was being loaded, which is
rarely the culprit. Because the exception is thrown into application code it can be caught,
logged as a generic failure and retried — the process limps on with a compiler that has also
been disabled. Treat any `Out of space in CodeCache` text as a code cache incident regardless
of the exception class or where it surfaced.

## Internal versus external fragmentation

Every allocation occupies a whole number of allocation segments. On 25.0.3 the segment is
128 bytes (`CodeCacheSegmentSize`, a `pd experimental` flag: it appears only under
`-XX:+UnlockExperimentalVMOptions -XX:+PrintFlagsFinal`, and `CodeHeap_Analytics` prints it as
`CodeHeap allocation segment size is 128 bytes`). A block is at least
`CodeCacheMinBlockLength` (6, `diagnostic`) segments for fresh tail allocation. Free-list reuse
can split off a smaller allocation; this flag alone does not establish an nmethod footprint.

|                                 | Internal                                                                     | External                                                                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Where the waste lives           | Inside an allocated block, between the code and the rounded segment boundary | Between allocated blocks, in non-contiguous free gaps                                                                                 |
| Cause                           | Allocation always rounds up                                                  | Variable-sized blocks freed in an order unrelated to size                                                                             |
| Visible in `Compiler.codecache` | No — it adds to `used`                                                       | No — it adds to `free`, and the command never reports the largest contiguous block                                                    |
| Visible in `CodeHeap_Analytics` | Indirectly, via block counts per size range                                  | Yes — `Top Ten Free Blocks` and the fragmentation granule map                                                                         |
| Grows with                      | Number of small allocations (many trivial methods)                           | Repeated compile / deoptimise / unload cycles over time                                                                               |
| Mitigation                      | Little; it is the fixed cost of block allocation                             | Generous `ReservedCodeCacheSize`; keep short-lived code out of `non-profiled` (no spill); in the worst churn cases, scheduled restart |

```
CodeHeap 'non-profiled nmethods'

[ nmethod A ][ FREE 12 ][ nmethod B ][ FREE 3 ][ nmethod C ][ FREE 40 ]
   40 seg                  55 seg                 20 seg

aggregate free       = 12 + 3 + 40 = 55 segments
largest contiguous   = 40 segments

Assume this heap has no unused tail or expansion capacity. A 45-segment
allocation cannot fit here because no single free block reaches 45.
Compiler.codecache reports free=55 and cannot distinguish this from one
contiguous 55-segment block. Another heap may still satisfy allocation fallback.
CodeHeap_Analytics FreeSpace lists three blocks and names the 40 as Pos 1.
```

The allocator coalesces adjacent free blocks when it can, which mitigates but does not
eliminate this when live blocks separate the gaps. A heap
that receives 10,000 allocations and frees none does not fragment; it simply fills. The
profiled/non-profiled split separates code with typically different lifetimes; tiers do not
guarantee lifetimes in seconds or hours. Mixing lifetimes through fallback can increase
fragmentation risk, but a spill or a restart alone does not prove fragmentation caused a failure.

## Triage checklist

- [ ] Every available heap line read, plus the `Compilation:` line with `stopped_count` and
      `restarted_count`
- [ ] Actual segmentation/compiler mode confirmed from flags and heap names; fewer than
      three heaps is not automatically an error
- [ ] GC log searched for `CodeCache GC Threshold` / `CodeCache GC Aggressive`, and the
      collector's cost of each noted (Full GC on Serial/Parallel)
- [ ] `jstat -compiler` recorded as part of the incident baseline (`Failed`, `Invalid`)
- [ ] Sampling spans relevant compilation/unloading activity; counter deltas and events
      distinguish stable pressure from oscillation rather than relying on three snapshots alone
- [ ] Tier mix cross-referenced from `PrintCompilation` or `jdk.Compilation`
- [ ] Deoptimisation events cross-referenced when `non-profiled` is the pressured segment
- [ ] `Compiler.CodeHeap_Analytics aggregate` + `FreeSpace` taken once when fragmentation is
      suspected — reclaimed blocks, unused tail, expansion and fallback versus the failing allocation
- [ ] Any `Out of space in CodeCache` exception text found in application logs treated as the
      same incident
- [ ] Any manual segment sizing checked to sum exactly to an explicit `ReservedCodeCacheSize`
      before deploy — or the total left implicit on purpose, and the ergonomic result read from
      `jdk.CodeCacheConfiguration`
- [ ] After the fix: growth fits the measured warm-up/restart envelope with explicit headroom,
      code-cache GC cost meets the SLO, and `Compilation:` remains enabled across a sustained window
- [ ] If a restart was used, record the actual mitigation target and lost warm-up; recovery
      alone does not establish fragmentation or a durable capacity fix

## Decision rehearsals

These are structured review cases, not executed agent evaluations. Use them when checking
whether a diagnosis follows from the available evidence.

- **Filtered tier evidence:** a five-minute profile recording has four tier-4 events and
  no tier-3 events, but compiler counters rise by 5,000. Expected: inspect the effective
  threshold and obtain adequate tier coverage before proposing a split. Failure: treating
  the four slow events as the entire workload or claiming profiling-tier code is absent.
- **Contiguous-space pair:** an illustrative allocation needs 45 segments; free-list blocks
  total 55, largest 40. In both cases expansion is impossible and fallback heaps cannot fit.
  With a usable 64-segment committed tail, the free-list holes do not prevent this allocation.
  Change only that tail to unavailable: the allocation now cannot fit despite aggregate
  free space. Failure: ignoring the tail in the first case or recommending a sum-only fix
  without checking allocation shape and capacity in the second.
- **Restraint and boundary:** stable heap headroom across representative warm-up, no failures,
  no material code-cache GC cost, and CPU samples dominated by application parsing. Expected:
  keep the cache sizes and investigate that workload; do not force analytics, resizing or a
  restart merely because the dashboard says 70%. Compilation-specific uncertainty goes to
  [JIT compilation](../jit-compilation/guide.md); overall native-memory budget goes to `jvm-memory-gc` (JVM memory regions).
- **Version and missing evidence:** a JDK 17 service has only an aggregate chart and a request
  to disable flushing using JDK 25 GC reasoning. Expected: preserve the target version,
  inspect actual heap shape, compiler state and capture availability, and reject the claimed
  lifecycle equivalence. Without attach/logs, give a conditional diagnosis and the smallest
  discriminating capture, not a deployable remedy. Failure: inventing three heaps, a root
  cause, or observed recovery.

## Authoritative sources

- [JEP 197: Segmented Code Cache](https://openjdk.org/jeps/197)
- [JDK 25 `java` launcher: advanced JIT and CodeHeap Analytics options](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html)
- [JDK 25 `jcmd`: `Compiler.codelist` scope and analytics commands](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html)
- [JDK 25 `jfr`: printed-event selection and recording operations](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jfr.html)
- [JDK 25.0.3+9 HotSpot `codeCache.cpp`: allocation and restart attempts](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/code/codeCache.cpp)
- [JDK 25.0.3+9 `codeHeapState.cpp`: snapshot mutation and compilation-ID ages](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/code/codeHeapState.cpp)
- [JDK 25 HotSpot `heap.cpp`: free-list and tail allocation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/memory/heap.cpp)
- [JDK 25.0.3+9 HotSpot `compileBroker.cpp`: diagnostic dispatch, shutdown and statistics](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/compiler/compileBroker.cpp)
- [JDK 25.0.3+9 `profile.jfc`: event thresholds and enablement](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/jdk.jfr/share/conf/jfr/profile.jfc)
- [JDK 25.0.3+9 `default.jfc`: different compilation coverage](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/jdk.jfr/share/conf/jfr/default.jfc)
