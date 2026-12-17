# JOL operating procedure

Read at step 5, **before** the first JOL run — not after the first stack trace. Two of the
four failure modes below are hit on the very first attempt at the most likely subject of a
modern layout question, which is a record.

**Historical environment.** `org.openjdk.jol:jol-core:0.17`, the version used for the recorded audit. Recheck
Maven Central/OpenJDK JOL before reuse rather than assuming it remains latest. It was run against
Temurin **25.0.3+9** (Windows x64) and
**26.0.2+10** (Linux x64) `[executed]`.

On the tested production JDKs, **JOL is the practical supported-build tool used here to read
a field layout**.
`-XX:+PrintFieldLayout` is a `develop` flag: the JVM refuses to start with it, with or
without `-XX:+UnlockDiagnosticVMOptions` `[executed]` —

```text
Error: VM option 'PrintFieldLayout' is develop and is available only in debug version of VM.
Improperly specified VM option 'PrintFieldLayout'
Error: Could not create the Java Virtual Machine.
```

— it does not appear in `-XX:+PrintFlagsFinal` even with both unlock flags, and `-Xlog:help`
on 25.0.3 lists no `fieldlayout` or `layout` tag `[executed]`. It is promoted to a diagnostic
product flag in [OpenJDK development commit 0441ac72](https://github.com/openjdk/jdk/blob/0441ac72d7c3184b0c426d0b42042ab8e34312c3/src/hotspot/share/runtime/globals.hpp)
`[source-only, checked 2026-09-11]`. This is not evidence that an installed JDK has it;
inspect the exact target build before using it.

## 1. Match the invocation to the requested inspection

This record-capable classpath example uses JOL 0.17; ordinary application classes need not
use the record-offset workaround. Add module opens only for packages the inspection actually
accesses reflectively, such as `java.util` when manually reading `HashMap.table`.

```bash
java -cp "yourclasses:jol-core-0.17.jar" \
     -Djol.magicFieldOffset=true \
     YourMain
```

On Windows use `;` as the classpath separator. The prerequisites have different scopes:

| Element                                     | Without it                                                                                         |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `-Djol.magicFieldOffset=true`               | The tested record-layout path throws without the workaround (§2.1)                                 |
| `--add-opens java.base/java.util=…`         | Needed when reflectively reading `HashMap.table`, not every application class                      |
| Classes accessible to the reporting path    | The tested source-launch `toPrintable()` path fails (§2.3); size-only inspection can still work    |
| Effective layout inputs and requested flags | Unknown inputs limit comparison; visible evidence can still support a conditional explanation (§3) |

To measure the **shape decision**, add `-Xmx` large enough for the population and use
`GraphLayout`:

```java
ClassLayout.parseInstance(obj).instanceSize();   // shallow — this object only
ClassLayout.parseInstance(obj).toPrintable();    // shallow — offsets, holes, field names
GraphLayout.parseInstance(obj).totalSize();      // deep — everything reachable
GraphLayout.parseInstance(obj).toFootprint();    // deep — broken down by class
```

These are API snippets. For an object-reference array, use
`GraphLayout.parseInstance((Object) array)`: the API takes `Object... roots`, so an uncast
`Object[]`/`Record[]` supplies its elements as roots, omits the array, and rejects null roots.
The cast counts the array and safely traverses its non-null elements. Primitive arrays do
not have this varargs ambiguity. Traverse a bounded, stable graph; a concurrent mutation is
not an atomic snapshot. Use multiple explicit roots in one walk to count shared objects once.

**The walk follows fields, not the collector's reference-strength rules.** JOL 0.17 reads
non-static reference fields, including a `WeakReference` or `SoftReference` referent when
accessible and non-null. A graph total therefore does not establish strong reachability or
bytes reclaimed when an owner disappears. Pass the root set, sharing/reference types and
measurement conditions to [Heap dumps](../heap-dump-analysis/guide.md) for a retention question; without that evidence,
report the traversed graph and leave retained bytes unresolved.

The returned `GraphLayout` also holds ordinary strong references to encountered objects.
Keeping snapshots during a collection experiment can itself keep the measured population
alive. Bound the fixture, retain scalar results when sufficient, and discard graph results
before investigating collection; discarding them does not guarantee when GC occurs.

A deterministic review check on Temurin 25.0.3+9 with JOL 0.17 traversed a shared `byte[4096]`
from weak and soft wrappers once. After both wrappers were explicitly cleared, a new walk
excluded the array; the previous result still held it. In both header modes the graph-size
difference equalled the agent-reported 4,112-byte array size. This tested traversal and probe
ownership, without invoking GC or asserting collection timing.

## 2. The four ways it fails

### 2.1 `parseClass` on a record throws — the single most likely first move

```java
ClassLayout.parseClass(MyRecord.class)     // without -Djol.magicFieldOffset=true
```

```text
java.lang.RuntimeException: Cannot get the field offset, try with -Djol.magicFieldOffset=true
  at org.openjdk.jol.vm.HotspotUnsafe.fieldOffset(HotspotUnsafe.java:533)
Caused by: java.lang.UnsupportedOperationException: can't get field offset on a record class:
  private final int Rec$P.x
  at jdk.unsupported/sun.misc.Unsafe.objectFieldOffset(Unsafe.java:903)
```

`[executed]`, 25.0.3. `sun.misc.Unsafe.objectFieldOffset` refuses on record components, so
`parseClass` cannot lay a record out. **Fix:** `-Djol.magicFieldOffset=true`. With it, the
listing is produced correctly and matches `Instrumentation.getObjectSize` exactly `[executed]`.

Do not use `parseInstance` as a workaround: with JOL 0.17 on Temurin 25.0.3+9 without
Instrumentation, it also failed on a record instance in both header modes in the local
review check. Set the property for these record-layout runs and cross-check the result.

### 2.2 `-javaagent:jol-core.jar` refuses to start the JVM

```text
Failed to find Premain-Class manifest attribute in .../jol-core-0.17.jar
Error occurred during initialization of VM
agent library failed Agent_OnLoad: instrument
```

`[executed]`, 25.0.3. `jol-core` is a library, not an agent jar — it has no `Premain-Class`.
This is the natural response to JOL's own warning, printed on **every** run without an agent:

```text
# WARNING: Unable to get Instrumentation. Dynamic Attach failed. You may add this JAR as
# -javaagent manually, or supply -Djdk.attach.allowAttachSelf
```

The warning is telling you that JOL is **simulating** the layout from `Unsafe` field offsets
rather than asking the VM. One option is `-Djdk.attach.allowAttachSelf=true`, subject to the
target's attach/security policy; the deterministic cross-check is the purpose-built agent in
§4 — not passing `jol-core` as an agent.

On Linux JOL additionally prints `Unable to attach Serviceability Agent` and then
`Compressed references base/shifts are guessed by the experiment! … computed addresses are
just guesses, and ARE NOT RELIABLE` `[executed]`, 21.0.12 and 26.0.2 in Docker. That warning
is about **addresses**, not sizes: every `instanceSize()` on those runs matched the Windows
figures exactly. Evaluate size evidence separately, using the target layout inputs and relevant
cross-check; do not trust an address from it.

### 2.3 `toPrintable()` cannot find a class launched from source

```java
System.out.println(ClassLayout.parseInstance(obj).toPrintable());
```

```text
java.lang.IllegalArgumentException: Class is not found: Layout$AllTypes.
  at org.openjdk.jol.info.ClassLayout.toPrintable(ClassLayout.java:289)
```

`[executed]`, 25.0.3, when the program was launched with the single-file source launcher
(`java -cp jol.jar Layout.java`). JOL 0.17's instance-reporting path reloads the type through
`ClassUtils.loadClass` to check assignability. Its loader cannot see this source-launcher's
class. Field names and offsets are already in the layout; this is a class-loader visibility
failure, not a missing class-file parser step. `instanceSize()` still works.

If only offsets, field names and size are required, pass no instance to the reporting method:

```java
var layout = ClassLayout.parseInstance(obj);
System.out.println(layout.toPrintable(null)); // values and object-header contents are N/A
```

This skips instance validation and value/header reads; it does not inspect the object's actual
field values or mark bits. When those are required, keep the instance-reporting path and make
the same classes visible to JOL: compile with `javac -d classes` and launch from that classpath.
Adding module opens does not fix class-loader visibility.

A bounded check with JOL 0.17 on Temurin 25.0.3+9 reproduced the failure for a source-launched
ordinary class and record in both header modes. `toPrintable(null)` retained field names,
offsets and sizes; compiling and launching the same probe made instance-value reporting work.
This verifies the reporting paths, not a new VM-independent size guarantee.

Sources: [JOL 0.17 ClassLayout reporting](https://github.com/openjdk/jol/blob/0.17/jol-core/src/main/java/org/openjdk/jol/info/ClassLayout.java)
and [ClassUtils loader selection](https://github.com/openjdk/jol/blob/0.17/jol-core/src/main/java/org/openjdk/jol/util/ClassUtils.java).

### 2.4 A boxed population can model the wrong sharing

`Integer[1000]` filled by repeatedly boxing `-128..127` reaches at most 256 distinct boxes.
JOL counts those boxes once plus the array when passed as one root. This is a valid reachable
size for that graph, but not a model of 1000 distinct boxes, incremental allocation or retention:
the cache may keep the boxes alive after the array is discarded. For a distinct-box comparison,
verify the configured cache range and identities; for production sizing, preserve real sharing.
Values above 100,000 used in the historical tables avoid the default cache, not every possible
configured cache.

## 3. A listing needs enough context for its claim

The same class is 32 bytes or 24; the same array is 24 bytes or 16 — on one JVM, decided by
one flag. **And `-Xmx` is one of the deciders**, alongside alignment, collector and explicit
compression settings. When effective oops widen to 8 bytes, recompute reference fields and
arrays; some instance totals stay unchanged because of padding. Missing command-line context
does not erase visible offsets or a separately validated size, but limits transfer to another
target. For a new comparable run, capture the relevant effective settings:

```text
java -version                                        -> the build, verbatim
java <same flags> -XX:+PrintFlagsFinal -version | grep -E \
  'UseCompactObjectHeaders|UseCompressedOops|UseCompressedClassPointers|ObjectAlignmentInBytes|MaxHeapSize'
java <same flags> -Xlog:gc+init -version | grep 'Compressed Oops'   -> Enabled (32-bit) / Disabled
```

Read `UseCompressedOops` by value, not by origin: past the historical alignment-8 boundary it prints
`false {default}` — ergonomics turned it off and left no `{ergonomic}` tag `[executed]`,
25.0.3. The `gc+init` line is unambiguous and is the one to paste
(`production-footprint-checks.md` §2).

JOL prints its own VM report, which is the cheapest self-documenting form — paste it above
any listing you hand to someone else:

```text
# VM mode: 64 bits                          # Lilliput VM detected (experimental)   <- COH on
# Compressed references (oops): 3-bit shift # Compressed references (oops): disabled <- wide oops
# Object alignment: 8 bytes
# Field sizes:          4, ...              # Field sizes:          8, ...   <- ref is 8 bytes
# Array base offsets:  16, 16, ... 16       # Array base offsets: 12, ... 12, 16, 16 <- COH on
```

`Lilliput VM detected` and the `12,…,12,16,16` base-offset row are the two tells that compact
object headers were in force in these runs. If they are absent despite a requested flag,
inspect the effective state and the tool's support before diagnosing one of
the override conditions in `compact-object-headers.md` §4. The **first entry of each row**
is the tell for oop size: `Field sizes` starting `4` means every reference-holding figure in
the listing is a compressed-oops figure, and under compact headers the first `Array base
offsets` entry reads `12` while oops are on and `16` once they are off — at which point
`Object[]` has stopped shrinking entirely.

## 4. Cross-check when the size claim needs stronger evidence

Without an agent, JOL **derives** instance size from `Unsafe` field offsets; it does not ask
the VM. JOL 0.17 predates JEP 519 and labels the compact mode "experimental". That is reason
to verify a consequential unsupported layout claim or tool/model disagreement. Reuse an
adequate same-target cross-check; a narrow API explanation does not require a new agent run.

`Instrumentation.getObjectSize` asks the VM for its implementation-specific shallow estimate;
the API does not promise a portable layout. The whole cross-check is two files:

```java
// SizeAgent.java  -> package sizeagent;
package sizeagent;
import java.lang.instrument.Instrumentation;
public final class SizeAgent {
    private static volatile Instrumentation inst;
    public static void premain(String args, Instrumentation i) { inst = i; }
    public static long sizeOf(Object o) {
        Instrumentation i = inst;
        if (i == null) throw new IllegalStateException("pass -javaagent:sizeagent.jar");
        return i.getObjectSize(o);
    }
}
```

```bash
javac -d agentclasses SizeAgent.java
printf 'Premain-Class: sizeagent.SizeAgent\n' > manifest.txt
jar cfm sizeagent.jar manifest.txt -C agentclasses .
java -javaagent:sizeagent.jar -cp "classes:sizeagent.jar" YourMain
```

`[executed]`, 25.0.3, both header modes: **44 objects — 12 classes and all 32 array sizes —
and the two mechanisms agreed on every one.** That is 44 data points, not a proof; it is
evidence for those objects and configurations. It does not certify unrelated layouts or
require every applying agent to repeat the historical matrix.

`getObjectSize` is shallow, like `ClassLayout`. There is no `Instrumentation` deep-size API.
`GraphLayout.totalSize()` is the JOL option used here for a bounded reachable graph, and it
inherits the shallow layouter's assumptions.

## 5. What JOL does not measure

- **Native memory behind a heap wrapper.** `ClassLayout.parseInstance(directByteBuffer)`
  returns the size of the wrapper object, not the megabyte it points at. [Off-heap memory](../off-heap-memory/guide.md)
  owns that, and states it correctly.
- **Retained size, dominator trees, or anything from a `.hprof`.** That is
  [Heap dumps](../heap-dump-analysis/guide.md). `GraphLayout.totalSize()` is _reachable_ size from one root, which
  double-counts nothing but shares everything — two roots holding the same object each report
  it.
- **Anything about time.** No number produced by JOL is a throughput or latency measurement.
- **A JVM you cannot attach to.** For a population already running in production,
  `jcmd <pid> GC.class_histogram` gives the JVM's own shallow sizes in the JVM's own header
  mode, and `production-footprint-checks.md` §1 covers it and what a heap dump cannot say.

Source for root semantics: [JOL 0.17 GraphLayout](https://github.com/openjdk/jol/blob/0.17/jol-core/src/main/java/org/openjdk/jol/info/GraphLayout.java).
Sources for traversal and probe ownership:
[AbstractGraphWalker](https://github.com/openjdk/jol/blob/0.17/jol-core/src/main/java/org/openjdk/jol/info/AbstractGraphWalker.java),
[GraphWalker](https://github.com/openjdk/jol/blob/0.17/jol-core/src/main/java/org/openjdk/jol/info/GraphWalker.java),
[GraphPathRecord](https://github.com/openjdk/jol/blob/0.17/jol-core/src/main/java/org/openjdk/jol/info/GraphPathRecord.java);
[Java reference strengths](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/ref/package-summary.html).
