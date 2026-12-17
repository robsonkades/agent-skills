# Diagnosing an elimination that did not happen

Everything marked "measured" below was run on Temurin 25.0.3 (`25.0.3+9-LTS`, product build,
x86_64, G1, default tiered compilation) with a small harness that reads
`ThreadMXBean.getThreadAllocatedBytes` around a hot loop after warm-up. Source names are from
the `jdk-25-ga` tag of `openjdk/jdk`. These are historical observations retained from the
original skill; its complete harness, input distribution and raw results are not shipped here.
They are illustrative, not independently reproducible performance evidence or portable thresholds.
Reproduce a relevant case on the target before using its number to choose a change.

## Procedure

For `getThreadAllocatedBytes`, check support and enablement first and validate both endpoints
before subtracting. On JDK 25 the method returns `-1` for a virtual-thread ID, a dead/missing
thread or disabled measurement; unsupported implementations can throw. Two unavailable readings
subtract to zero without measuring anything. Use valid, nondecreasing endpoints for the same
live platform-thread population with unchanged enablement; a caller's counter does not include
work offloaded to other threads. Preserve existing measurement configuration unless changing it
is part of the authorized check. State the measured window and actual operation denominator;
partial averages are not evidence of partial objects or absence of allocation.

```
Suspicion: this object should be eliminated and is not
  |
  1. Measure: gc.alloc.rate.norm (JMH -prof gc) or bytes/op from getThreadAllocatedBytes.
     |-- ~0 ......... go to 1b before concluding anything
     +-- nonzero .... continue at 2, including partial averages; identify the contributing
                     sites, execution frequency and compilation/window scope
  |
  1b. Control: rerun with -XX:-DoEscapeAnalysis.
     |-- still ~0 ... EA dependence not demonstrated. Inspect unused removal, caching,
     |                execution frequency and measurement coverage; do not force escape
     |                just to make the number nonzero.
     +-- repeatable increase, including a partial average
                     EA-dependent optimization is implicated; use compiler evidence
                     to distinguish scalar replacement from related transformations.
                     A difference within measurement variability remains inconclusive.
  |
  2. Ask the compiler: -XX:+UnlockDiagnosticVMOptions -XX:+LogCompilation -XX:LogFile=c2.xml
     Inside the method's tier-4 <task>: is there an <eliminate_allocation> for the class?
     |-- yes ........ check retries/repetitions: does it belong to the installing attempt?
     |                Then confirm the resulting code was active in the measured window;
     |                other versions, tiers and deoptimization can still allocate here.
     +-- no ......... continue at 3
  |
  3. -XX:+PrintInlining, tier-4 tree: a refusal on the chain that carries the object?
     |-- yes -> 3a. Matched callee code bytes (PrintInlining) against MaxBCEAEstimateSize (150)
     |          |-- fits, reads but never stores the argument
     |          |     -> ArgEscape via BCEA if the summary succeeds: allocation stays;
     |          |        lock elision remains subject to graph shape and compiler policy
     |          +-- no usable summary, or reaches an escaping sink
     |                -> GlobalEscape; EA cannot eliminate this object's monitor
     |                   (other lock transformations remain a separate question)
     +-- no, everything inlined
                -> 3b. Match the shape against the "why did this allocation survive"
                       table below, then trace the edge (connection-graph.md).
  |
  4. Report the supported cause or remaining uncertainty. If optimization is in scope and
     justified, test a targeted change and repeat 1 and 2 on the same load.
```

## Why did this allocation survive

Left column: what the code looks like. Middle: the reason C2 records (the `NOT_PRODUCT`
string in `escape.cpp` / `macro.cpp`, visible only on a debug build under
`-XX:+PrintEscapeAnalysis` or `-XX:+PrintEliminateAllocations`). Right: what was measured
on 25.0.3 for a 24-byte `Point(int, int)` unless stated.

| Shape                                                                                       | Mechanism                                                                                                                           | Measured                                                                   |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Passed to a call that was not inlined, callee only reads it                                 | ArgEscape if BCEA succeeds. Allocation stays; EA lock removal additionally needs a balanced region and enabled policy               | 24 bytes/op; lock cost 3.8 ns vs 15.4 ns with `-EliminateLocks`            |
| Passed to a non-inlined callee whose bytecode exceeds `MaxBCEAEstimateSize`                 | No summary: GlobalEscape. Lock is not elided either                                                                                 | 236-byte callee: 17.7 ns/op; `MaxBCEAEstimateSize=400`: 5.6 ns             |
| Stored to a static, a field of an escaping object, returned, or handed to another thread    | GlobalEscape                                                                                                                        | full size                                                                  |
| Rare branch whose store remained in the compiled graph                                      | Flow-insensitive classification can make the object escape on every path; frequency is not the decision by itself                   | Lab: 24 bytes/op when branch was observed about 1 in 1M calls              |
| Branch compiled as an uncommon trap, with store absent from optimized graph                 | EA does not see that store; firing the trap can rematerialize the object and change successor compilation                           | Lab: 0 bytes/op before trap; `REALLOC OBJECTS` when it fired               |
| `a ? new P() : new P()` then reads through the merge                                        | Reducible merge (`ReduceAllocationMerges`, JDK 22+, JDK-8287061)                                                                    | 0 bytes/op; 24 with `-XX:-ReduceAllocationMerges`                          |
| `a ? new P() : null`, null-checked, then read                                               | Reducible: `Phi -> CmpP` against a constant and `CastPP -> AddP -> Load` are supported users                                        | 0 bytes/op                                                                 |
| Merge whose only users are safepoints (debug info)                                          | Reducible — this was the original JDK-8287061 case                                                                                  | 0 bytes/op; 24 with the flag off                                           |
| Merge used by anything else: a call argument, a store, a klass load, a non-constant compare | "One of the uses is: ..." / "Call has non_debug_use()" — Phi not reducible; scalar replacement through this merge is blocked        | full size                                                                  |
| Merge of **arrays**                                                                         | Array-typed Phi rejected by `can_reduce_phi`; array allocations cannot supply the eligible instance input                           | full size                                                                  |
| `obj.hashCode()` not overridden, `System.identityHashCode(obj)`                             | The identity-hash intrinsic reads the mark word — an access a scalar-replaced object cannot serve. No `eliminate_allocation` logged | 24 bytes/op                                                                |
| Array read or written at a non-constant index                                               | "has field with unknown offset" / "is stored at unknown offset"                                                                     | `int[4]`, `a[i & 3]`: 32 bytes/op                                          |
| Array longer than `EliminateAllocationArraySizeLimit` (64), kept live                       | "has a length that is too big"                                                                                                      | `int[65]`: 280 bytes/op; 0 with the limit raised to 128                    |
| Array with non-constant length                                                              | "has a non-constant length"                                                                                                         | full size                                                                  |
| Instance with more than `EliminateAllocationFieldsLimit` (512, diagnostic) fields           | "has too many fields"                                                                                                               | 600 `int` fields: 2416 bytes/op; 0 with the limit at 1024                  |
| Subclass of `Thread` or `Reference`, class with a finalizer, or not instantiable            | Forced GlobalEscape at graph construction (`escape.cpp`, `add_call_node`)                                                           | full size                                                                  |
| Result of `multianewarray`, or of a call that is not a boxing method                        | "is result of multinewarray" / "is result of call" — not scalar replaceable                                                         | full size                                                                  |
| Used as base of a mixed or unsafe access, or in a `LoadStore` (CAS / `VarHandle` atomic)    | "is used as base of mixed unsafe access" / "is used in LoadStore or mismatched access"                                              | full size                                                                  |
| Stored into a field of an object that is itself not scalar replaceable                      | "is stored into field with NSR base" — the container decides for its content                                                        | full size                                                                  |
| `Integer.valueOf(i)` consumed by `intValue()` in the same compilation                       | Macro removal of a remaining boxing call logs `eliminate_boxing`; earlier cleanup and inlined allocations take other paths          | 0 bytes/op; 16 with `-XX:-DoEscapeAnalysis`                                |
| The same box stored into a collection                                                       | Escapes through the store                                                                                                           | 16 bytes/op                                                                |
| Explicit `new StringBuilder().append(..).toString()` chain, fully inlined                   | `OptimizeStringConcat` (`stringopts.cpp`) replaces the chain and its buffer with one `String` construction                          | 31.6 bytes/op; 63.6 with `-XX:-OptimizeStringConcat`                       |
| `"a" + i` whose bytecode uses `invokedynamic`                                               | `OptimizeStringConcat` does not handle this shape. Check release/target: javac 25 with `--release 8` emits a builder chain          | 31.6 bytes/op either way in the lab's invokedynamic case                   |
| for-each over a monomorphic `ArrayList`, body inlined                                       | `ArrayList$Itr` is NoEscape; its `cursor` updates become Phis on the field value, which is fine                                     | 0 bytes/op                                                                 |
| Capturing lambda, call site and `apply`/`get` inlined                                       | The hidden-class instance is an ordinary allocation; NoEscape once the functional call inlines                                      | 0 bytes/op                                                                 |
| `Optional.of(x).map(f).orElse(d)`, all inlined                                              | Same; breaks when `map`'s internal `apply` site is megamorphic across the process (profile is per bytecode, not per caller)         | 0 bytes/op in isolation                                                    |
| EA bailed out: `<connectionGraph_bailout reason='reached time limit'>` in the log           | On this build, timeout/iteration limit caused retry without EA                                                                      | EA-dependent eliminations are lost; unrelated dead-code removal may remain |

Field-value merges are not object merges. An object whose _fields_ take different values on
different paths (a loop counter in an iterator, a conditional assignment) is scalar replaced
with a Phi per field. The limit is a Phi whose inputs are the _object references_.

## Flags on the JDK 25 baseline

```bash
java -XX:+UnlockDiagnosticVMOptions -XX:+PrintFlagsFinal -version \
  | grep -E "EscapeAnalysis|EliminateAllocation|EliminateLocks|EliminateNestedLocks|ReduceAllocationMerges|MaxBCEA|EliminateAutoBox|AggressiveUnboxing|OptimizeStringConcat"
```

| Flag                                    | Class         | Default | What it actually controls                                                                                                 |
| --------------------------------------- | ------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| `-XX:+DoEscapeAnalysis`                 | C2 product    | `true`  | Whether the connection graph is built at all. Also gates boxing elimination and the iterative EA loop                     |
| `-XX:+EliminateAllocations`             | C2 product    | `true`  | Scalar replacement — keeps the analysis, changes only macro elimination. Also a precondition for `ReduceAllocationMerges` |
| `-XX:+EliminateLocks`                   | C2 product    | `true`  | Lock elision on NoEscape and ArgEscape objects, and lock coarsening                                                       |
| `-XX:+EliminateNestedLocks`             | C2 product    | `true`  | Removes an inner lock on an object already locked by an enclosing (inlined) region                                        |
| `-XX:+ReduceAllocationMerges`           | C2 diagnostic | `true`  | Scalar replacement across reducible Phis (JDK 22+). Needs the unlock even to turn off                                     |
| `-XX:EliminateAllocationArraySizeLimit` | C2 product    | 64      | Largest **constant length** array eligible for scalar replacement                                                         |
| `-XX:EliminateAllocationFieldsLimit`    | C2 diagnostic | 512     | Most non-static fields an instance may have and still be scalar replaced                                                  |
| `-XX:MaxBCEAEstimateSize`               | product       | 150     | **Bytecode bytes of the non-inlined callee** BCEA is willing to summarise                                                 |
| `-XX:MaxBCEAEstimateLevel`              | product       | 5       | How many nested non-inlined calls BCEA follows before giving up                                                           |
| `-XX:EscapeAnalysisTimeout`             | C2 product    | 20 s    | Wall-clock budget for building the graph; over it, the method is compiled without EA                                      |
| `-XX:+EliminateAutoBox`                 | C2 product    | `true`  | Treats `valueOf` on the box classes as a late-inlined allocation that can be eliminated                                   |
| `-XX:+AggressiveUnboxing`               | C2 diagnostic | `true`  | Folds the unboxing load through the box (`LoadNode::eliminate_autobox`)                                                   |
| `-XX:+OptimizeStringConcat`             | C2 product    | `true`  | Collapses inlined `StringBuilder` chains into a direct `String` construction                                              |
| `-XX:+PrintEscapeAnalysis`              | **develop**   | —       | Filtered connection-graph dump; NoEscape allocation/boxing candidates by default. A product JVM refuses to start          |
| `-XX:+PrintEliminateAllocations`        | **develop**   | —       | Per-allocation verdict, including the `NotUsed` yank. Same refusal                                                        |
| `-XX:+PrintEliminateLocks`              | **develop**   | —       | Per-lock verdict. Same refusal                                                                                            |
| `-XX:+TraceReduceAllocationMerges`      | **develop**   | —       | Why a Phi was or was not reducible. Same refusal                                                                          |

Turning a product boolean off is a lab comparison technique, not a production setting. Treat all
EA limits—including `EliminateAllocationArraySizeLimit`, the diagnostic
`EliminateAllocationFieldsLimit`, and BCEA limits—as implementation experiments rather than
recommended fleet tuning. Change one only after a compiler log identifies the exact refusal and a
representative benchmark accounts for compile time, register pressure, code/debug-info size,
deoptimization, allocation, and workload latency. Prefer fixing object lifetime or hot/cold shape
when that improves the design independently of one HotSpot release.

### Debug dump coverage

On `jdk-25.0.3+9`, `ConnectionGraph::dump` selects JavaObject nodes backed by allocations or
boxing calls. Without `-XX:+Verbose`, it omits ArgEscape and GlobalEscape candidates;
enabling that debug flag widens the selection only if the dump is reached. This is not a
complete per-node census. `compute_escape` can return before dumping when no candidate
remains, compilation fails, or graph completion hits its time/iteration limit. Adding
`Verbose` cannot recover a dump bypassed by those exits. See the pinned
[`compute_escape`, `complete_connection_graph` and `dump` implementation](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/escape.cpp).

An absent line or header proves neither an escape state nor allocation survival/elimination.
Match the compilation and EA invocation, effective flags and earlier failure/bailout evidence;
correlate with the installing attempt and valid allocation measurements. For example, a
printed NoEscape peer with an omitted target at default verbosity leaves the target's state
unresolved. A matching ArgEscape line with `Verbose` establishes that graph's classification,
not scalar replacement. Even a NoEscape line still needs scalar-replaceability and subsequent
elimination evidence.

## CompileCommand: what does not exist

`PrintEscapeAnalysis` is not a `CompileCommand` option — the option list is closed
(`-XX:CompileCommand=help` prints it) and it is not there in any form. Both spellings are
rejected at startup on Temurin 25.0.3: each returned exit status 1 and printed no version,
with `Could not create the Java Virtual Machine` on stderr:

```
$ java -XX:CompileCommand=option,Lab::foo,PrintEscapeAnalysis -version
CompileCommand: An error occurred during parsing
Error: Unrecognized option 'PrintEscapeAnalysis'

$ java -XX:CompileCommand=PrintEscapeAnalysis,*Lab.foo -version
CompileCommand: An error occurred during parsing
Error: Unrecognized option 'PrintEscapeAnalysis'
```

There is no per-method form even on a debug build: the flag is global. Narrow the output there
with a controlled toy compilation using `-XX:CompileCommand=compileonly,Class::method`.
This changes compilation policy, not merely logging: it excludes other methods from compilation
and can change profiles, caller context and timings. For a representative workload, retain normal
compilation and filter its captured output; recheck any result from the restricted experiment
without that restriction. See the [JDK 25 compileonly contract](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html).
On the examined product build, either
invalid command prevents startup; confirm option availability with `CompileCommand=help` on the
target runtime. Inspect the child process exit status and whether `-version` or the application's
main actually ran; parser error text alone does not establish startup failure on another build.

`CompileCommand` options inherit the class of the flag they scope. `PrintInlining` needs
`-XX:+UnlockDiagnosticVMOptions` before it (`is diagnostic and must be enabled via ...`), and
these work on a product build:

```bash
-XX:CompileCommand=dontinline,lab.Bench::readWithoutStoring   # force an inlining boundary
-XX:CompileCommand=inline,lab.Bench::helper                     # request inlining; verify the result
-XX:CompileCommand=compileonly,lab.Bench::target                # restrict compilation for a toy experiment
```

## LogCompilation: the product-build verdict

```bash
java -XX:+UnlockDiagnosticVMOptions -XX:+LogCompilation -XX:LogFile=c2.xml ...
grep -n "eliminate_allocation\|eliminate_boxing\|eliminate_lock\|connectionGraph_bailout" c2.xml
```

Real output, 25.0.3, from the tier-4 task of a method whose `Point` was scalar replaced and
whose `Object` monitor was elided:

```xml
<eliminate_allocation type='1389'>
<jvms bci='0' method='1387'/>
</eliminate_allocation>
<eliminate_lock compile_id='90' lock_id='78' class='lock' kind='NonEscObj' box_id='76' obj_id='43' bad_id='-1' stamp='0.033'>
<jvms bci='11' method='1387'/>
</eliminate_lock>
<eliminate_lock compile_id='90' lock_id='97' class='unlock' kind='NonEscObj' ... >
```

Reading it:

- `type='1389'` and `method='1387'` are ids **scoped to the enclosing `<task>`**; resolve them
  against the `<klass id='1389' name='...'/>` and `<method id='1387' .../>` lines of the same
  task, not the first match in the file.
- `<jvms bci=.../>` is the allocation's bytecode index in that method — the `new`, so two
  allocations of the same class in one method are distinguishable.
- `kind='NonEscObj'` is EA-driven elision; the other kinds `AbstractLockNode` logs are
  `Coarsened` and `Nested` (`callnode.cpp`, `_kind_names`).
- A reducible merge logs one `<eliminate_allocation>` per input allocation, so a
  `a ? new P() : new P()` that worked shows two entries with different `bci`.
- `<eliminate_boxing>` records removal of a deferred boxing call, not scalar replacement
  of an `AllocateNode`. Resolve its method/BCI and inline chain in the same task; a boxing
  investigation must not search only for `<eliminate_allocation>`. Earlier cleanup can
  leave neither element, so do not require either one as the only successful outcome.
- `<connectionGraph_bailout reason='reached time limit'>` (or `iterations limit`) means EA
  gave up on that analysis; EA-dependent elimination can be lost, while dead-code cleanup remains.
- `<task>` can omit `level` for the highest compilation tier. Match its `compile_id` to an
  `<nmethod compiler='c2' ...>` (and OSR identity where relevant), rather than requiring
  `level='4'` on the task. An elimination entry records a compiler transformation, not proof
  that this nmethod was installed or active throughout the measurement window.
- An absent element alone does not establish allocation survival: unused removal, incomplete
  logs, another compilation or an allocation absent from that graph can explain it.

Read the whole task in order, including `<failure>` and `<task_done>`, rather than only
the matching elimination lines. On JDK 25.0.3, `C2Compiler::compile_method` can discard a
`Compile` and retry within the same `ciEnv` and `CompileTask`, retaining its compile ID.
A `<failure phase='compile' ...>` followed by a fresh top-level parse of the root method
can mark a retry; a nested parse of an inlined callee is not that boundary.
An elimination in an attempt that later fails does not establish that the final nmethod
includes it, even when that task ends with `success='1'`. Locate it in the attempt that
installed code and match its method/BCI and inline context again. A recovered failure does
not itself mean that no C2 code was installed.

Multiple root parses need not indicate failure. Check effective `RepeatCompilation`,
including matching per-method directives or commands. On the pinned build the broker first
invokes C2 with installation enabled, then runs the requested extra invocations with
installation disabled. Those repetitions retain the task/compile ID and can log successful
eliminations; the last parse is not necessarily the installing pass. Each invocation may
also retry. Correlate the ordered task records, effective repetition settings and matching
`nmethod`. If an excerpt cannot identify the installing attempt, keep attribution unresolved
and inspect the installed code or obtain a complete bounded capture; do not infer allocation
survival from that uncertainty either.

Interpret the actual retry reason against the target source. For example, `retry without
escape analysis`, `retry without iterative escape analysis`, and `retry without reducing
allocation merges` disable different local compilation options; a retry without subsuming
loads does not by itself disable EA. `PrintFlagsFinal` can still show the corresponding
global flag enabled. Correct the mechanism claim and any flag recommendation that relied on
the discarded attempt, while retaining valid allocation measurements and unrelated compiler
evidence. Compiler retry is separate from deoptimization of already installed code.

The same file feeds JITWatch; the format is the subject of [Compilation logs](../compilation-and-inlining-logs/guide.md).

## What the emitted code can and cannot show

- `-XX:+PrintOptoAssembly` is accepted as a diagnostic flag on the product build and prints
  **nothing**: `PhaseOutput::dump_asm_on` is compiled only `#ifndef PRODUCT` (`output.cpp`).
  Measured: 29 lines of output for a whole run, none of them C2's.
- `-XX:+PrintAssembly` without hsdis prints `Loading hsdis library failed`, then hex dumps with
  unnamed `{runtime_call}` relocations — the allocation stub is not identifiable. With hsdis
  inspect both inline allocation paths and runtime stubs in the correct installed nmethod.
  Absence of a named stub alone is not proof of elimination (assembly not verified here —
  no hsdis on the original test machine).
- Assembly is usually unnecessary when complete compiler evidence identifies the installing
  attempt and allocation measurements cover the relevant execution. An elimination entry
  from an unresolved attempt cannot establish what the installed code does.

## JFR allocation events

```bash
jcmd <PID> JFR.start duration=60s settings=profile filename=/tmp/alloc.jfr
jfr view allocation-by-class /tmp/alloc.jfr
jfr print --events jdk.ObjectAllocationSample --stack-depth 8 /tmp/alloc.jfr | grep -B2 -A12 "Lab\$Point"
```

| Event                             | `default.jfc`        | `profile.jfc`        | Correct use                                                                                      |
| --------------------------------- | -------------------- | -------------------- | ------------------------------------------------------------------------------------------------ |
| `jdk.ObjectAllocationSample`      | **enabled**, `150/s` | **enabled**, `300/s` | Estimate pressure by type/stack from weights; establish the C2 mechanism separately              |
| `jdk.ObjectAllocationInNewTLAB`   | `enabled=false`      | `enabled=false`      | Off in **both** stock files since JDK 16 (JDK-8257602). Enable explicitly or its zero is nothing |
| `jdk.ObjectAllocationOutsideTLAB` | `enabled=false`      | `enabled=false`      | Same                                                                                             |

These values were read from `$JAVA_HOME/lib/jfr/{default,profile}.jfc` on 25.0.3. Inspect the
files bundled with the target runtime. On that build, `settings=profile`
does **not** turn the TLAB events on; to have them:

```bash
-XX:StartFlightRecording:settings=profile,jdk.ObjectAllocationInNewTLAB#enabled=true,filename=alloc.jfr
```

Two readings that go wrong:

- A few samples of the type from early in the recording can come from interpreter/C1 execution
  before tier 4; correlate rather than assuming that cause. Historical observation: 120 `Point` samples for the escaping variant
  against 1 for the eliminated one over the same 20 M calls. Those counts are not a 120:1
  allocation-pressure ratio. Filter the relevant steady-state interval and compare the sum of
  sample `weight` for matching types/stacks, normalized to comparable time or useful operations.
  Record event settings and sample support; a sparse result remains uncertain.
- `jdk.ObjectAllocationSample` represents bytes through its `weight` field, as defined by
  [JDK 25 event metadata](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/metadata/metadata.xml).
  It cannot prove absence
  of a small allocation; in the lab `gc.alloc.rate.norm` or `getThreadAllocatedBytes` remains
  the primary metric.

## Lock elision, measured

Same harness, `synchronized (o) { counter += i; }` on a fresh `Object`:

| Variant                                              | Escape state | Allocation | Time       | `-XX:-EliminateLocks` |
| ---------------------------------------------------- | ------------ | ---------- | ---------- | --------------------- |
| Object never leaves the method                       | NoEscape     | 0 bytes    | 2.6 ns/op  | 14.7 ns/op            |
| Passed to a 20-byte non-inlined callee that reads it | ArgEscape    | 16 bytes   | 3.8 ns/op  | 15.4 ns/op            |
| Passed to a 236-byte non-inlined callee              | GlobalEscape | 16 bytes   | 17.7 ns/op | 15.3 ns/op            |
| Stored to a static                                   | GlobalEscape | 16 bytes   | 14.9 ns/op | 15.3 ns/op            |

The third row is the `MaxBCEAEstimateSize` claim in numbers: the callee only reads the object,
but at 236 bytecode bytes BCEA does not summarise it, the object is GlobalEscape, and the
monitor is real. With `-XX:MaxBCEAEstimateSize=400` the same row measures 5.6 ns/op and still
16 bytes. Raising the flag bought lock elision and nothing else.

## Rematerialisation, observed

`-XX:+TraceDeoptimization` (diagnostic, product build) prints the reallocation when a trap
fires inside a method holding scalar-replaced objects:

```
REALLOC OBJECTS in thread 0x00000206e9fd2930
     object <0x0000000623563e48> of type 'Lab$Point' allocated (24 bytes)
DEOPT PACKING thread=0x00000206e9fd2930 vframeArray=...
   Virtual frames (innermost/newest first):
      VFrame 0 - Lab.rareNever(I)I - ifge @ bci=13
```

`-Xlog:deoptimization=debug` gives the reason and site (`Lab.rareNever(I)I trap_bci=13
unstable_if reinterpret`) without the object list. In production correlate the JFR
`jdk.Deoptimization` event with allocation samples rather than tracing. These signals cover
uncommon traps on this baseline; dependency invalidations can leave both quiet. Use the
compilation/dependency evidence described by [Deoptimization](../deoptimization/guide.md) when that path matters, rather
than inferring no rematerialisation from an empty trap stream.

## Checklists

**Baseline**

- [ ] Compiler/version and available EA flags recorded; `ReduceAllocationMerges` only checked
      on supporting releases, without requiring a project upgrade
- [ ] Unsupported `CompileCommand` diagnostics removed; actual exit status and version/main
      execution checked on the target (both examined forms failed before startup on 25.0.3)
- [ ] For JFR: the event actually used is `jdk.ObjectAllocationSample`, or the TLAB event was
      enabled by name; a zero from a disabled event is not evidence

**A "0 bytes/op" result**

- [ ] Counter endpoints are available and cover the work's actual threads/window; `-1 - -1`
      is not an allocation measurement
- [ ] Reproduced with `-XX:-DoEscapeAnalysis`? Then EA dependence is unproven; check other
      elimination/caching and measurement explanations without forcing the object to escape
- [ ] If claiming scalar replacement, positive compiler evidence matches the allocation's
      method/BCI, inline context and installing C2 attempt, accounting for retries and diagnostic
      repetitions; zero or task success alone is insufficient

**An ArgEscape that BCEA should have classified**

- [ ] `-XX:+PrintInlining` tier-4 tree confirms the refusal for the relevant callee
- [ ] Callee bytecode bytes from the matched inlining entry or `Code.code_length`, compared
      with `MaxBCEAEstimateSize` (150); disassembly used to inspect behavior, not count instructions
- [ ] Callee neither stores, returns nor forwards the argument to a call it cannot summarise
- [ ] EA lock eligibility is checked against a balanced compiled region and effective
      `EliminateLocks`; an ArgEscape verdict alone does not establish lock removal
- [ ] Time measured with and without `-XX:-EliminateLocks` to confirm the gain is lock elision
- [ ] Expectation recorded: lock elision, **not** removing the allocation

**A merge**

- [ ] Every use of the merged value is a field load, a null compare, a safepoint or a cast to
      an instance type — anything else (a call, a store, `==` against a non-constant) blocks it
- [ ] Phi is not array-typed and has an eligible instance input; assess mixed inputs separately
      using the conditions in `connection-graph.md`, not an all-or-nothing allocation verdict
- [ ] A controlled `-XX:-ReduceAllocationMerges` contrast is correlated with this site's
      compile/log evidence; a process-wide flag difference alone does not identify the site

**Deoptimisation in a method with aggressive scalar replacement**

- [ ] Uncommon traps correlated with `jdk.Deoptimization` or `-Xlog:deoptimization`;
      dependency invalidation checked separately when relevant, not inferred absent from
      empty trap signals or priced from JMH alone
- [ ] Number of materialized objects read from actual `REALLOC OBJECTS` blocks on a controlled
      run; static `<eliminate_allocation>` counts do not tell how many are live at a given trap
- [ ] Rematerialisation counted as an additional cost per event, not dismissed as recompilation

**Before publishing any number**

- [ ] Allocation measured, not inferred; baseline taken on the same load
- [ ] Any figure from a composite or third-party case labelled as such

## Primary references

- [JDK 25 ThreadMXBean allocation counters](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.management/com/sun/management/ThreadMXBean.html) — support, enablement, unavailable readings and platform-thread scope.
- [JDK 25 compile-task logging](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/compiler/compileTask.cpp): highest-tier task level omission.
- [C2 retry options, JDK 25.0.3+9](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/c2compiler.cpp) — per-attempt options in `compile_method`.
- [C2 failure logging, JDK 25.0.3+9](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/compile.cpp) — `record_failure` logs the failed attempt and discards its graph.
- [Compile-task lifetime and diagnostic repetitions, JDK 25.0.3+9](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/compiler/compileBroker.cpp) — task boundaries, the installation-enabled invocation and subsequent uninstalled repetitions.
- [HotSpot escape analysis source, JDK 25](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/opto/escape.cpp)
- [HotSpot macro expansion source, JDK 25](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/opto/macro.cpp)
- [JDK-8257602: allocation sampling events](https://bugs.openjdk.org/browse/JDK-8257602)
- [JDK Flight Recorder command](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jfr.html)
