# Prove allocation elimination or survival

## Separate the four questions

Identify the allocation BCI, type, all consumers, enclosing compiled root, execution
window and normal versus OSR entry. Check the actual target flags and compiler.
Measure completed useful operations, including rare publishing paths. Keep results
observable through realistic consumers. A harness that discards work or publishes
the object solely to measure it changes the question.

1. **Does the workload allocate?** Use allocation counters over the same worker set
   and interval. Normalize allocated bytes by completed operations and disclose
   concurrent/background work and harness cost. Reject unavailable or negative
   counter readings. For an existing valid JMH benchmark compare `-prof gc` results
   across equivalent forks, including `gc.alloc.rate.norm` and uncertainty.
2. **Which site?** Use allocation stacks, type and actual caller path. Inspect recording
   coverage and sampling. Aggregate `jdk.ObjectAllocationSample` by byte weight.
   New-TLAB events identify refill-triggering allocations. Neither source is a census.
3. **What survived compilation?** Match the allocation or elimination to the installed
   attempt, including inlined scopes and BCI. Check slow paths and runtime calls.
4. **Why?** Establish the actual graph boundary or bailout. If evidence only establishes
   a byte-rate change, stop at that finding.

```bash
jfr print --json --events jdk.ObjectAllocationSample,jdk.ObjectAllocationInNewTLAB,jdk.ObjectAllocationOutsideTLAB "$recording"
java -XX:+UnlockDiagnosticVMOptions -XX:+LogCompilation "-XX:LogFile=$out/ea.xml" \
  -XX:+PrintCompilation -XX:+PrintInlining -jar "$jar" "$@" >"$out/ea.log" 2>&1
```

Run the JVM command only in a bounded reproduction. Resolve XML type and method IDs
inside the task. Follow `eliminate_allocation` and its `jvms` scopes to the allocation
BCI. Inspect boxing-specific elimination and `eliminate_lock` separately. Check failure,
retry, diagnostic repetition and final `nmethod`. A retry can disable EA even when
`DoEscapeAnalysis` is enabled globally. Absence of an element cannot prove survival.

## Locate the obstruction

| Observed shape                    | Discriminating evidence                                                                                                                                          |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Allocation precedes OSR entry     | It may arrive as an existing live reference. Compare the normal-entry caller                                                                                     |
| Call did not inline               | Inspect the surviving call, argument uses, summaries and recognized intrinsics. An ordinary C2 argument escape can retain allocation even when a lock disappears |
| Store, return, capture or handoff | Trace reachability from a surviving published root. A return from an inlined helper need not escape the enclosing compilation                                    |
| Conditional escape                | Check whether the store survived or its branch became an uncommon trap. Exercise it and inspect recompilation and rematerialization                              |
| Control-flow merge                | Distinguish merged field values from merged object references. Check actual users, build support and `ReduceAllocationMerges` where present                      |
| Array                             | Inspect length, post-optimization indexes, unknown offsets, element uses and effective limits. Test constant versus variable access separately                   |
| Identity or opaque access         | Trace identity hash, unsafe operations, aliasing, publication and remaining runtime uses                                                                         |
| Zero or rounded bytes/op          | Exclude cache hits, constant folding, dead work, rare events, unrelated allocations and omitted workers                                                          |

For [C2](https://raw.githubusercontent.com/openjdk/jdk25u/master/src/hotspot/share/opto/escape.cpp),
`NoEscape` alone cannot prove scalar replaceability. A non-escaping object can
still allocate. Do not describe scalar replacement as stack allocation. Inlining a
functional call removes one boundary only. Check other uses of the lambda or iterator.
For Graal, inspect compiler-specific virtualization and materialization paths, including
rare exits. Do not import C2 state labels as a Graal verdict.

## Verify one intervention

Only on a proven hot site consider moving construction into a necessary branch,
passing the consumed scalars or removing the call that blocks elimination. Preserve identity,
publication, lock semantics and exception timing. In a disposable replay compare one
supported control such as `-XX:-EliminateAllocations`. Its process-wide effect alone
cannot identify the site. Never require `PrintEscapeAnalysis` or
`PrintEliminateAllocations` on a product build. Use compatible debug diagnostics only
for mechanism evidence and recheck on the deployed build.

Repeat the full capture and uninstrumented workload. Require equivalent results,
changed site evidence and meaningful allocation or service improvement. Reject changes
that increase tail cost through rematerialization, code growth or extra work elsewhere.
