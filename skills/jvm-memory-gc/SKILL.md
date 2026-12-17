---
name: jvm-memory-gc
description: Investigate JVM memory growth, leaks, OOM, allocation and GC pauses. Use for heap
  dumps, retained objects, native or off-heap memory, metaspace, safepoints, GC logs, collector
  selection, G1, ZGC, Shenandoah and heap sizing.
---

# JVM Memory and GC

Start with the memory region and the symptom. Compare equivalent load windows and reclamation points. Align pause times with request latency and host events before assigning a cause. Record the JVM build, collector, flags and container limits.

For a rising RSS with a stable live set, compare committed memory, native allocations and mappings. For long stops, separate safepoint entry from work while stopped. Protect sensitive dumps and check disk, pause and access constraints before collecting more evidence.

Read the guide for the current question. Follow its references only as needed. Run resource commands from the installed skill root.

## Memory accounting and retention

| Decision                                                                  | Guide                                                                      |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Reconcile heap, stacks, native reservations, RSS and limits               | [JVM memory regions](references/jvm-memory-regions/guide.md)               |
| Find allocation sites and distinguish sampled bytes from retained objects | [Allocation profiling](references/allocation-profiling/guide.md)           |
| Trace retained objects through dominators and paths to roots              | [Heap dumps](references/heap-dump-analysis/guide.md)                       |
| Check reference strength, lifecycle and cleanup behavior                  | [References and leaks](references/java-reference-types-and-leaks/guide.md) |
| Inspect postmortem evidence with a matching JVM build                     | [JHSDB and core dumps](references/jhsdb-and-core-dumps/guide.md)           |
| Investigate class metadata growth and class loader lifetime               | [Metaspace](references/metaspace-internals/guide.md)                       |
| Estimate headers, padding, arrays and graph footprint                     | [Object layout](references/object-layout-and-footprint/guide.md)           |
| Locate direct buffers, mappings and native allocations                    | [Off-heap memory](references/off-heap-memory/guide.md)                     |

## Collectors and tuning

| Decision                                                               | Guide                                                                          |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Identify roots, reachability, live sets and reclamation phases         | [GC fundamentals](references/gc-fundamentals/guide.md)                         |
| Select a collector and size memory against measured constraints        | [Collector and heap sizing](references/jvm-gc-tuning/guide.md)                 |
| Trace evacuation, remembered sets and humongous objects                | [G1 regions](references/g1-internals/guide.md)                                 |
| Explain marking progress and when reclaimable regions become available | [G1 marking](references/g1-concurrent-marking/guide.md)                        |
| Evaluate a pause target against throughput and evacuation headroom     | [G1 tuning](references/g1-tuning-for-slo/guide.md)                             |
| Assess concurrent collectors against CPU and memory budgets            | [ZGC and Shenandoah](references/zgc-and-shenandoah/guide.md)                   |
| Explain generation behavior, barriers and allocation pressure          | [Generational ZGC](references/zgc-generational-internals/guide.md)             |
| Compare a no-reclamation experiment with concurrent evacuation         | [Epsilon and Shenandoah](references/epsilon-and-shenandoah-internals/guide.md) |

## Pause evidence

| Decision                                                             | Guide                                                      |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| Interpret causes, heap transitions and rates in a bounded log window | [GC logs](references/gc-log-analysis/guide.md)             |
| Separate GC stops from scheduler, host and application delays        | [Pause attribution](references/pause-attribution/guide.md) |
| Distinguish time to reach a safepoint from work at the stop          | [Safepoints](references/safepoints/guide.md)               |

## Verify the result

Compare one change against a baseline using live bytes, allocation rate, pauses, throughput and total memory. State the remaining uncertainty and the threshold for reverting a change.
