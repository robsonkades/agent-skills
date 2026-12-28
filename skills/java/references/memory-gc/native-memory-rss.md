# Reconcile the memory budget

## Locate the limit and the charge

Use a simultaneous series over startup, warm load, peak, burst, recovery and any
redeploy overlap that matters. Identify each process lifetime and limiting cgroup.
A Kubernetes request, node RAM and a sibling container's limit cannot substitute for
the effective limit. Ask the runtime and platform guide `references/platform.md` for controller and namespace mapping when
unresolved. Keep the budget symbolic until the relevant constraints are established.

On Linux, read only authorized paths. Use the target's membership and mount mapping
to resolve `cg` in the observer's namespace. Check each visible ancestor and obtain
orchestrator evidence for hidden ancestors. These controller files are for cgroup v2.

```bash
cat "/proc/$pid/cgroup"
cat "/proc/$pid/smaps_rollup"
cat "$cg/memory.current" "$cg/memory.max" "$cg/memory.stat"
cat "$cg/memory.events" "$cg/memory.events.local"
```

Record units and timestamps per read. Compare deltas within one cgroup lifetime.
Use the applicable v1 controller equivalents on older hosts. Read pressure, swap
and throttling separately. Process RSS double-counts shared pages across processes.
PSS apportions them. Neither equals cgroup charge. Keep `VmHWM` or peak counters
separate from contemporaneous measurements. A stable RSS with growing charge calls
for file cache, tmpfs, kernel and other charged processes.

## Preserve tracked growth before establishing a new interval

Check existing evidence, baseline owner and NMT mode. Collect near the relevant peak.
A missing baseline leaves earlier growth unknown. NEVER restart solely to enable NMT. HotSpot requires startup enablement.
If disabled, use pools, mappings, process and cgroup trends now. Budget overhead
before proposing `-XX:NativeMemoryTracking=summary` at a controlled future launch.
Use detail only for a specific unresolved native allocation site. Neither mode
can reconstruct the past or account for all external libraries.

```bash
jcmd "$pid" help VM.native_memory
jcmd "$pid" VM.native_memory summary scale=KB
jcmd "$pid" VM.native_memory summary.diff scale=KB
```

If detail tracking is active, preserve `jcmd "$pid" VM.native_memory detail.diff scale=KB`
as well. Inspect the text for disabled tracking or a missing comparison even if the
command succeeds. Save the timestamped original and compare with the existing
baseline owner. **NEVER reset the shared baseline on entry.** ONLY IF replacement
is authorized, prior results are saved and a new window is needed, run the pair below.

```bash
jcmd "$pid" VM.native_memory baseline
# Confirm success, observe the target phase, record elapsed time and completed work.
jcmd "$pid" VM.native_memory summary.diff scale=KB
```

Compare top-level deltas once. Nested lines can explain a category already counted.
Do not subtract NMT committed from RSS or add total NMT to heap. Reservations consume
address space. Committed pages can become resident later without a commitment change.

## Attribute each significant delta

| Evidence                            | Next discriminator                                                                                                                                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Heap usage flat, RSS rising         | Compare heap commitment and per-mapping residency, pre-touch, faults and collector uncommit. Distinguish touched existing pages from new allocations.                                                                                       |
| Direct pool growing                 | Read JMX `java.nio:type=BufferPool,name=direct` count, TotalCapacity and MemoryUsed. Compare capacity to effective `MaxDirectMemorySize`. Separate mapped pools. Treat unavailable values as unknown.                                       |
| Native growth outside tracked pools | Compare mapping RSS/PSS, anonymous versus file-backed growth, JNI, explicit arenas, native libraries and allocator statistics. Test unmatched allocations versus retained glibc arenas or fragmentation under matched load.                 |
| NMT Thread growth                   | Compare platform thread counts, lifetime, native stacks and resident pages. `-Xss × threads` approximates reservation only. Account for VM threads and heap-resident parked virtual-thread state. Test call depth before shrinking stacks.  |
| Code, GC or compiler growth         | Inspect `jcmd "$pid" Compiler.codecache`, segment peaks, collector metadata and worker counts. Reprice after a heap, collector or CPU change. Hand compiler behavior to the JIT and execution guide `references/execution.md`.              |
| Metaspace or Class growth           | Check `jcmd "$pid" VM.metaspace basic` where supported, class versus non-class used and committed, then `jcmd "$pid" VM.classloader_stats` when justified. Compare loaded, unloaded and currently live classes across cycles and redeploys. |

On HotSpot 25, direct reservation checks capacity. Backing bytes can differ due to
alignment. The implicit ceiling can follow the maximum heap, so raising heap can
also enlarge potential native demand. Count shared buffer slices once. Verify the
actual allocation path for automatic arenas sharing direct accounting, explicit
arenas, JNI or library allocators outside it. Require ownership and release evidence
before alleging a native leak. A rising `Other` category alone cannot identify an API.

For metadata, distinguish growing generator key sets in one loader from surviving
obsolete loaders, transient warm-up and reusable chunk slack. Check unloading
opportunities and retaining roots. A bounded application cache can still define
unbounded classes. Separate `CompressedClassSpaceSize` from `MaxMetaspaceSize` and
check effective values after any change. Size a cap only from representative committed
peaks, fragmentation, overlap and a deliberate failure policy.

## Test both capacity bounds

Measure disjoint resident or charged components in bytes over the same interval.
Include allocator fragmentation, direct buffers, agents, mappings, filesystem cache,
kernel charges, co-tenants and diagnostic allowance. Count shared pages once.

```text
demand(t) = resident heap including allocation and relocation reserve
          + resident metaspace, code, compiler, GC metadata and stacks
          + direct buffers, other native libraries, agents and fragmentation
          + remaining charged mappings, cache, kernel and co-tenants
required limit = max_t(demand(t)) + unobserved failure/diagnostic allowance
                                 + justified uncertainty margin
headroom = enforced limit - required limit
```

Check startup, warm traffic, bursts, concurrent GC, class and thread growth, buffer
peaks, rollout and recovery. Budget future residency of untouched heap pages. Unknown
peaks block a numeric limit. Never set a universal percentage or size to the full limit.

Express everything in the same units. For each finite scope use simultaneous,
non-overlapping peak allowances and document how each was measured or bounded.

```text
nonheap = metadata + code + resident stacks + direct/backing allocations
        + GC and VM structures + other native, allocator and mapping charges
ceiling(scope) = limit − nonheap − other charges in that scope − recovery margin
heap ceiling = min(ceiling(scope)) across applicable scopes
```

Include siblings only at their shared ancestor. Do not sum overlapping NMT, pool and
mapping estimates or unrelated historical maxima. Recheck the model against total
measured charge. For example, synthetic MiB budgets with a 2048 limit, 512 nonheap,
64 other charges and 128 margin leave 1344 at the leaf. Another 256 charged only at
an equally limited parent reduces the feasible ceiling to 1088.

Independently bound heap demand from comparable live state, transient allocation
until useful reclaim, evacuation/relocation reserve and burst uncertainty. Avoid
double-counting young or old occupancy already in the measurement. If demand exceeds
the ceiling, report the shortfall. Reduce demonstrated demand or restore capacity.
NEVER erase the margin or switch collectors to hide infeasibility.

Choose a fixed `-Xmx` or derive `-XX:MaxRAMPercentage=<percent>` using
`percent = 100 × candidate / JVM-detected RAM`.
An explicit maximum overrides normal percentage sizing. Small-memory ergonomics and
alignment can change the result. Verify effective `MaxHeapSize` under actual limits.
Choose `-Xms` separately from startup and elasticity evidence. Replay peak and recovery,
checking resident charge, faults, GC progress, allocation stalls and application SLOs.

See [cgroup v2 accounting](https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html),
[NMT scope](https://docs.oracle.com/en/java/javase/25/vm/native-memory-tracking.html),
[baseline replacement](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/nmt/nmtDCmd.cpp)
and [direct reservation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/java/nio/Bits.java).
