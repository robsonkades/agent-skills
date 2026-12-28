# Prove unwanted retention

## Set the proof threshold

State what should be released, by whom, after which event and within what capacity
or time bound. Normalize inputs, cache cardinality, traffic, concurrency, backlog and
redeploy history. Compare equivalent reclamation opportunities. A G1 young pause may
leave unreachable old objects untouched. A completed mark can precede useful reclaim.

| Inspected evidence                                                                | Strongest defensible finding                              |
| --------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Used heap increased                                                               | Occupancy growth in the observed window                   |
| Comparable post-reclamation floors rise                                           | Suspected retention, workload growth or delayed reclaim   |
| Histogram or allocation hot site                                                  | Candidate population or producer                          |
| Dominator and actual paths to GC roots, or supported rooted old-object samples    | Who retains the observed objects, within capture coverage |
| Retaining path persists beyond a demonstrated release obligation                  | Confirmed ownership defect for that population            |
| Matched replay removes the unwanted path and meets behavioral and capacity limits | Verified correction in the tested regimes                 |

NEVER claim a heap leak without owner, path and lifecycle evidence. Quantify growth
with comparable captures or repeated cohort observations. A single rooted object can
establish a specific expired binding when lifecycle evidence is independent. It
cannot establish a process-wide growth rate. Explicitly distinguish bounded caches,
normal warm-up, in-flight work, pending cleanup and load growth.

## Choose a safe artifact

Use existing completed dumps or recordings. Verify build, collector and effective
settings before interpreting `jdk.OldObjectSample`. The allocation stack identifies
the producer. The recorded root chain can identify an owner. Sampling, cutoff and
truncation limit completeness. Some updates disable this event for specific collectors,
including [OpenJDK 25.0.4 for Shenandoah and ZGC](https://github.com/openjdk/jdk25u/blob/jdk-25.0.4%2B7/src/hotspot/share/jfr/leakprofiler/leakProfiler.cpp).
An empty view cannot clear a suspect.

```bash
jfr summary "$jfr_file"
jfr print --events jdk.OldObjectSample "$jfr_file"
```

Before **any** new root search, histogram or dump, follow the capture gate. Require
a specific unanswered question, authorized target, acceptable disruption, spare
serving capacity, fresh protected path, disk and cgroup headroom, transfer plan
and stop criteria. Budget temporary fragments and writeback as well as final bytes.
Prefer a drained representative replica. If the operation cannot fit, report the gap.

- Root traversal can stop application progress. Inspect existing recording settings,
  including cutoff and stack capture. Only for a supported, identified recording and
  approved impact use `jcmd "$pid" JFR.dump "name=$recording" "filename=$target_jfr" path-to-gc-roots=true`.
  Verify completion and root coverage before attribution.
- `GC.class_histogram` is high impact and can request full collection. It reports
  class counts and shallow totals. Skip it when the question requires retaining paths.
- For a justified HPROF inspect `jcmd "$pid" help GC.heap_dump`. The default requests
  a full collection. Choose **one** variant after the impact decision. The `-all` form
  includes unreachable objects and still has a capture pause. NEVER add a preliminary
  `GC.run` or overwrite earlier evidence.

```bash
jcmd "$pid" GC.heap_dump "$fresh_hprof"
# Alternative when the planned analysis requires unfiltered objects
jcmd "$pid" GC.heap_dump -all "$fresh_unfiltered_hprof"
```

Record filter, pre-collection, capture time, file size and parser result. Automatic
OOM dumps may include unreachable objects. A second dump requires independent
justification. Use a fresh destination and match collection mode, load, phase and
expiry or redeploy opportunities. Never retry blindly after a client timeout.

## Trace the owner in Eclipse MAT

1. Parse a protected working copy. Inspect parser diagnostics, unreachable-object
   handling and sizing assumptions. Reject truncated graphs for complete-path claims.
2. Compare population counts and shallow bytes in Histogram. In Dominator Tree,
   rank by retained bytes and group by class loader or owner. Avoid summing nested
   retained sets. Shared payloads can be dominated by a common ancestor.
3. Follow incoming fields and Paths to GC Roots. Exclude weak, soft and phantom
   referents for strong ownership first, then examine the excluded paths when the
   reference contract matters. Check aliases and merged paths. A dominator edge
   need not be a direct field reference.
4. Compare normalized owner populations across captures. Match by stable domain
   key or loader identity where justified. MAT IDs and addresses are snapshot-local.
   Record the exact owner → field → population chain, root kind and release event.

## Test the specific lifecycle

| Suspect                                    | Falsifier and correction to test                                                                                                                                                   |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cache or static collection                 | Replay stable and adversarial keys beyond capacity and expiry. Test weight/count bound, eviction and semantic correctness. TTL alone cannot bound bursts.                          |
| `ThreadLocal` on a pooled worker           | Follow worker → entry → value across unrelated tasks. Test cleanup on success, cancellation and exception. Restore the enclosing binding for nested scopes.                        |
| Listener, scheduled task or queued failure | Prove registration outlives its owner. Test deregistration, completion or bounded retention and verify callbacks still work.                                                       |
| Obsolete loader                            | Identify external roots such as a live context loader, registry or worker. Replay redeploys and unloading opportunities. Distinguish new generated classes within one live loader. |
| Weak keys or cleaner                       | Check value-to-key paths and cleanup actions capturing their referent. Monitor queue drain. Test explicit close where deadlines matter.                                            |
| Direct/native buffers                      | Trace wrappers, shared views and pool owners, then reconcile backing allocations and actual releases. HPROF cannot measure native payload bytes.                                   |

For native leaks require evidence of outstanding allocations beyond their release
contract on a covered path. Check allocator retention, mapped pages, accounting
coverage and delayed pool return first. Verify a correction through repeated trigger,
release and recovery cycles. A restart clears evidence without demonstrating a fix.

See [jcmd impact](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jcmd.html)
and [MAT snapshot comparison](https://help.eclipse.org/latest/topic/org.eclipse.mat.ui.help/tasks/comparingdata.html).
