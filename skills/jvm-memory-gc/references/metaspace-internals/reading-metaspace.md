# Reading metaspace from a live JVM

Use existing matching output when it answers the question. Capture only the diagnostics needed
for the unresolved claim, checking command support, target identity and impact first. Numeric
printouts below are historical examples, not new observations of the user's process; the original
vendor/architecture was not recorded for every example. Reproduce their interpretation, not their
exact values, on the target build.

## The allocation structure the tools report on

```
MetaspaceContext (non-class; plus class context when compressed class pointers are active)
└── VirtualSpaceList / VirtualSpaceNodes — reserve address ranges from the OS
    └── root chunks — split/coalesced by the buddy-style ChunkManager
        └── Metachunks — committed in granules and assigned to MetaspaceArena
            └── metadata allocations for a ClassLoaderData

ClassLoaderData
└── one or more MetaspaceArena instances owning chunk lists and allocation cursors
```

CLD death returns its arena chunks in bulk. The JDK 25 implementation can also return
individual obsolete metadata blocks or blocks from failed class definitions to arena-local
free lists before the CLD dies. This permits reuse without a drop in committed bytes or
loader count; it does not mean ordinary named classes can unload independently of their
defining loader. Loader lifetime remains central, while committed memory also responds to
allocation shape, reusable chunks, uncommit policy, class unloading opportunities and CDS.

## `jcmd <pid> VM.metaspace`

Use when NMT is off (NMT requires startup enablement and its overhead must be measured) or when the
question is specifically about chunk fragmentation. It reports, separately for `Non-Class`,
`Class` and `Both`:

- chunk counts, capacity, `committed`, `used`, `free` and `waste`
- `Virtual space` — what was actually reserved from the OS
- `Chunk freelists` — free chunks available for reuse without a new OS allocation

Growing `Chunk freelists` with flat `used` is consistent with reclaimed/reusable chunks, but
chunk splitting/coalescing and subsequent allocation also move these counters. Growing
`committed` with flat freelists does not by itself prove loaders are retained; correlate CLD
births/deaths, loaded/unloaded classes and per-loader rows.

Options in the cited JDK 25 implementation (`jcmd <pid> help VM.metaspace`): `basic` prints
the summary without requesting a global safepoint, but still check command impact on the target; `show-loaders` lists every CLD
with its chunks, and each non-strong hidden class appears there as its own
`<hidden class>` CLD; `show-classes` adds the class names under each loader;
`by-chunktype`, `by-spacetype`, `vslist` and `chunkfreelist` break the numbers down. The
`Internal statistics` block of `basic` includes `num_arena_births` / `num_arena_deaths` —
arena creation/destruction, not a one-to-one loader count: class/non-class arenas and hidden
CLDs complicate that mapping. Correlate with CLD/class unloading evidence.

## `jcmd <pid> VM.native_memory summary`

Requires `-XX:NativeMemoryTracking=summary` at start. The output is **nested**, not a flat
list of independent totals. The Class section displays both metaspace halves as diagnostic
breakdowns, but its top-level NMT accounting does not include the Metadata mapping: non-class
metaspace is charged to the separate Metaspace category. Do not sum nested lines into totals.

```text
-                     Class (reserved=1048774KB, committed=1478KB)
                            (classes #2890)
                            (  instance classes #2583, array classes #307)
                            (mmap: reserved=1048576KB, committed=1280KB, at peak)
                            (  Metadata:   )
                            (    reserved=65536KB, committed=8512KB)
                            (    used=8409KB)
                            (    waste=103KB =1.21%)
                            (  Class space:)
                            (    reserved=1048576KB, committed=1280KB)
                            (    used=1155KB)
                            (    waste=125KB =9.77%)

-        Shared class space (reserved=16384KB, committed=14144KB, readonly=0KB)
```

- `Metadata:` is the non-class metaspace. `Class space:` is compressed class metadata; the
  shown 1 GB reservation is the verified default for this run, not a universal fixed value.
- NMT `waste` here is committed minus used; it includes free/reusable capacity, not only
  unusable fragmentation. VM.metaspace chunk waste is a different breakdown. Inspect free
  chunks, committed slack and allocation shape before diagnosing fragmentation or predicting
  which limit will fail.
- `Shared class space` is the CDS/AppCDS contribution, mapped from the archive rather than
  materialised into metaspace.

## `jstat -gcmetacapacity <pid> 1000`

```
   MCMN       MCMX        MC       CCSMN     CCSMX     CCSC     YGC    FGC ...
       0.0  1048576.0        0.0       0.0 1048576.0       0.0      0     0 ...
```

On JDK 25, `MC` is combined class/non-class commitment; `CCSC` is the class subset.
`MCMX`/`CCSMX` come from reserved sizes in that implementation, not simply configured hard
caps; `MCMN`/`CCSMN` are initialized to zero. Values are displayed in KB (1024 bytes).
These are not usage measurements. Update timing differs by build; interpret the schematic
zero-capacity row only as a possible stale/initial observation, not a required startup state.

## Per-loader counts

```bash
jcmd <pid> VM.classloader_stats   # loader, parent, CLD, classes, ChunkSz, BlockSz, type
jcmd <pid> VM.classloaders        # the hierarchy as a tree
```

On 25 the `classloader_stats` table adds a `+ hidden classes` sub-row under a loader when it
has any, with their own count and chunk sizes — the JDK's own lambdas (`java.lang.reflect.Proxy$$Lambda/0x…`) and method-handle `LambdaForm` classes show up
this way under the boot loader even in a trivial program. Many rows of the _same_ loader
type with similar class counts can suggest retained generations but can also be legitimate.
Confirming a leak and finding the retainer
belongs to `jvm-execution` (Class loading); deciding which generator minted the classes is
`runtime-class-generation.md`.

## JFR events (confirmed against `jfr metadata`, JDK 25)

```bash
jcmd <pid> JFR.start name=meta_review settings=profile duration=300s filename=/verified/target/path/metaspace.jfr
# Start returns immediately. Wait for completion and verify the target-side file before copying/reading it.
# To capture early, use JFR.dump name=meta_review filename=<verified-other-target-path>.
jfr print --events jdk.MetaspaceSummary,jdk.ClassLoadingStatistics /local/copy/metaspace.jfr
```

| Event                               | Kind                   | Use                                                                      |
| ----------------------------------- | ---------------------- | ------------------------------------------------------------------------ |
| `jdk.MetaspaceSummary`              | GC-boundary            | Before/after-GC metaspace state; correlate with GC timing                |
| `jdk.ClassLoadingStatistics`        | periodic               | `loadedClassCount` vs `unloadedClassCount` over time                     |
| `jdk.ClassLoaderStatistics`         | chunk/end-of-recording | Per-loader snapshot, cross-checks the leak shape                         |
| `jdk.MetaspaceAllocationFailure`    | one-off                | Allocation failure; stack attribution when enabled, possibly recoverable |
| `jdk.MetaspaceOOM`                  | one-off                | Terminal metadata allocation failure; inspect class/non-class domain     |
| `jdk.ClassLoad` / `jdk.ClassUnload` | one-off                | Individual loads; high volume, use a filter                              |

Use a unique recording name and budget storage/overhead; manage only the recording you own.
An event field existing in metadata does not prove the event or its stack trace was enabled or
emitted. Absence of a GC-boundary summary without GC is not zero metaspace. Allocation-failure
events can precede successful recovery and are not themselves proof of terminal OOME.

Never cite a JFR event name from memory — check it with `jfr metadata` first. Plausible names
that do not exist are a recurring source of wrong instrumentation.

## Implementation sources

- [JDK 25 metaspace diagnostic command](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/memory/metaspace/metaspaceDCmd.cpp): basic reporting versus the full report's safepoint operation.
- [JDK 25 metaspace counters](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/memory/metaspaceCounters.cpp): combined versus class counters and reserved/committed values.
- [JDK 25 NMT reporter](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/nmt/memReporter.cpp): accounting categories and displayed metadata breakdown.
- [JDK 25 arena deallocation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/memory/metaspace/metaspaceArena.cpp): `deallocate` returns individual blocks to arena-local free lists for reuse.
- [JDK 25 CLD metadata cleanup](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/classfile/classLoaderData.cpp): `free_deallocate_list` handles eligible metadata while the CLD is not unloading.
