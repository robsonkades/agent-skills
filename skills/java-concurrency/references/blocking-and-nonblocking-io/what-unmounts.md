# What unmounts and what does not

## The classification table

These are waiting-path expectations for the stock HotSpot JDK 21–25 implementations with
default locking, not guarantees for arbitrary providers. Immediately completed operations
need not park.
An enclosing native frame or, on JDK 21–23, held monitor can prevent an otherwise
unmountable operation from releasing its carrier. `HttpClient` callbacks and custom body
handlers must be classified separately from its supported network waits.

Check effective VM flags before applying the JDK 24+ monitor rows: HotSpot 24–25 still
supports legacy `-XX:LockingMode=1`, where holding a monitor can prevent unmounting. A JDK
version alone does not rule that cause out. Establish why the override exists and whether
the supported default is viable before recommending a configuration change or lock rewrite.

| Operation                                                    | On a virtual thread             | Carrier                                      |
| ------------------------------------------------------------ | ------------------------------- | -------------------------------------------- |
| Socket read/write/connect/accept (`java.net`, NIO blocking)  | unmounts                        | free                                         |
| `HttpClient` send / body reads                               | unmounts                        | free                                         |
| `BlockingQueue` put/take, `CountDownLatch`, `Semaphore`      | unmounts                        | free                                         |
| `Thread.sleep`, `LockSupport.park`                           | unmounts                        | free                                         |
| `ReentrantLock`, `Condition.await`                           | unmounts                        | free                                         |
| `synchronized` entry and `Object.wait` — **JDK 24+**         | unmounts                        | free                                         |
| Java park while holding `synchronized` — JDK 21–23           | **pins**                        | held; pinning alone requests no compensation |
| Contended monitor entry — JDK 21–23                          | retains carrier                 | no compensation                              |
| `Object.wait` — JDK 21–23                                    | **captures**                    | compensation may apply                       |
| Recognized synchronous file-I/O blocking regions             | **captures**                    | compensation may apply                       |
| Java park inside an enclosing JNI or FFM frame               | **pins**                        | held; pinning alone requests no compensation |
| Direct native blocking without a JDK compensation hook       | retains carrier                 | held, no compensation                        |
| Java park inside a class initialiser (`<clinit>`), JDK 21–25 | **pins**                        | held; pinning alone requests no compensation |
| CPU-bound computation                                        | neither — nothing to unmount at | held until it finishes                       |

The useful distinction is the outcome of the actual wait:

```text
unmount                  the carrier can run another task; downstream limits still apply.
retain + compensate      spare capacity may be provided within scheduler/resource limits.
retain, no compensation  carrier unavailable until progress; enough such waits can starve queued work.
```

Do not infer compensation solely from the presence of a native frame. For example, OpenJDK
25's `Blocker.begin()` asks `CarrierThread.beginBlocking()` to compensate before a recognized
blocking region; this can wrap native I/O. A failed unmount due to pinning does not itself
invoke that mechanism. These implementation hooks are evidence to inspect, not application
APIs to call.

## Telling them apart with evidence

On Java 24+, prefer `VirtualThreadSchedulerMXBean` estimates of pool size, mounted and queued
work to carrier-name counting. Inspect the current target and tuning history: `maxPoolSize`
is a startup input, not an immutable ceiling after runtime parallelism changes. See
[Virtual thread internals](../virtual-threads-internals/guide.md) for unavailable estimates and compensation limits.

Before using the capture commands, replace sample output paths with an access-restricted
diagnostic directory and keep the collection window and enabled events appropriate to the
claim. Recordings can contain file paths, remote hosts and application-specific fields;
depending on enabled events, they can also include process arguments or environment values.
Inspect the fields in any export before sharing it, remove unnecessary sensitive values,
and retain the original only under the applicable access and retention rules. `jfr print
--events ...` selects displayed events; it neither redacts their fields nor sanitizes the
source recording. Apply the same handling to rendered profiles and thread dumps.

```bash
# Capture logical request stacks and platform-thread context for the same workload window.
jcmd <pid> Thread.dump_to_file -format=json /tmp/d.json
jcmd <pid> Thread.print > /tmp/platform-threads.txt

# Pinning events: check recording settings; the default 20 ms threshold hides short cases.
jfr print --events jdk.VirtualThreadPinned recording.jfr
```

On JDK 21–23, identify candidate carriers from scheduler containers/stacks and correlate
their counts across captures; names are implementation details. Do not count
`VirtualThread-unparker` timer helpers or pollers as carriers. These shell commands assume
a POSIX shell, compatible JDK tools, attach access and an existing recording.

Rules of reading:

- **Pinning events present** → inspect the event and stack against the deployed JDK.
  Held monitors also matter on JDK 21–23 and legacy locking in HotSpot 24–25; on the latter,
  check effective flags before accepting or dismissing that cause.
- **No pinning events, carriers growing towards `maxPoolSize`** → compensation is a strong
  hypothesis. Correlate file/socket/JFR events and stacks; thread names or counts alone do
  not identify the operation.
- **No events and a flat carrier count** → inconclusive. A native syscall can retain the
  carrier without attempting a Java park and therefore without emitting this event.
  Correlate wall/native stacks and per-thread CPU; RUNNABLE alone does not prove CPU work.
- **No anomaly in the recording** → verify event enablement, thresholds and workload
  coverage. Use dependency spans and pool-wait measurements before blaming downstream
  latency. Missing observations are not a diagnosis.

## File-heavy workloads

This is the category where "just use virtual threads" needs qualification. Many synchronous
filesystem operations cannot unmount and may trigger scheduler compensation up to the
implementation's maximum-pool-size policy. Platform-stack reservation, commit, guard pages
and native overhead vary by OS, JVM and `-Xss`; measure native memory and process thread
count rather than multiplying by a presumed 1 MB constant.

For a concrete OpenJDK 25 example, `FileChannelImpl` read paths use
`Blocker.begin(direct)` and write paths use `Blocker.begin(sync || direct)`. Ordinary
buffered reads therefore do not request compensation through that hook. Here `direct`
means the file's direct-I/O mode, not a direct `ByteBuffer`. Inspect the operation and
open mode before predicting carrier growth; do not change storage semantics to induce it.

Three responses, in order of preference:

1. **Reduce the concurrency of the file work.** Put a semaphore before acquisition and find
   its size experimentally from throughput, p99, device queueing, CPU and memory. Bound
   waiting admission too; a semaphore alone does not bound the number of retained requests.
   HDDs, local NVMe, network filesystems and page-cache hits have different optima.
2. **Isolate it.** Run file I/O on a dedicated, sized platform executor, keeping the
   virtual-thread scheduler for network work. Blocking a thread you provisioned is fine;
   retaining a shared carrier may justify isolation when measurements show interference.
3. **Consider `maxPoolSize` only for waits that request compensation**, with measured native
   memory headroom and an alarm on saturation. It does not remove carrier retention or
   help an uncompensated file wait.

Memory-mapped I/O (`MappedByteBuffer`) can stall on page faults while retaining the carrier,
without a Java park or scheduler compensation. JFR file-read and pinning events alone do
not expose this; correlate OS major-fault counters and native/wall profiles. Mapping is
not evidence that storage waits disappeared.

## Asynchronous file APIs: follow the work, not the return type

`AsynchronousFileChannel` exposes asynchronous reads/writes; it does not promise a
non-blocking syscall. For example, OpenJDK 25's Unix provider selects
`SimpleAsynchronousFileChannelImpl`, whose executor tasks perform the reads/writes.
The waiting caller and the I/O worker therefore need separate classifications. Other
providers can implement completion differently; inspect the deployed one before making
claims about worker occupancy or io_uring. `FileChannel` itself is not selectable and
cannot be made non-blocking with `configureBlocking(false)`.

Do not classify the whole type as asynchronous. `AsynchronousFileChannel.open`, `size`,
`truncate` and `force` are synchronous API phases. In the OpenJDK 25 Unix implementation,
`size`, `truncate` and `force` perform native work on the caller; `close` can wait for
outstanding operations. The channel's configured executor does not offload those calls.
Keep potentially blocking phases off an event loop, including failure/cancellation cleanup,
and verify their execution threads separately from the asynchronous reads/writes.

Keep a satisfactory synchronous path when its measured cost and limits meet the need.
An async-file API may fit an existing completion pipeline, but compare its actual worker,
queue and buffer costs with bounded synchronous offload; the API name proves no speedup.
Measure submission-to-completion latency, active I/O, retained buffers and worker occupancy.

For a custom `AsynchronousFileChannel` executor, the API specifies an unbounded work queue
and no execution on the submitting thread. Bound application admission **before submission**
instead of substituting a bounded queue or caller-runs rejection policy inside that executor.
On an event loop, use non-waiting admission with explicit rejection or an already bounded
async queue, not a blocking semaphore acquisition. Keep handlers short; the channel's pool
also dispatches completions. Close owned channels before shutting down their executor.

## Completion and resource ownership

A blocking socket read can return a short count; a non-blocking channel can return zero.
Handle partial progress, EOF and errors under the protocol's framing contract; readiness
does not promise a complete message. Do not spin on zero progress or treat it as EOF.

For example, Java 25 `HttpClient.send(..., BodyHandlers.ofInputStream())` can return after
headers while the body is still arriving. The caller owns reading and closing that stream;
offloading only `send` leaves later reads on whichever thread consumes it. An asynchronous
response stage can likewise finish before a streaming body. Keep stream/connection ownership
and limits through the actual consumption/close boundary, and classify consumer callbacks too.
Neither local completion nor cancellation establishes that a remote operation stopped.

A completed file write reports transferred bytes, which can be fewer than requested. Check
that the full intended byte range has completed; do not infer a storage-durability guarantee
from one Future. If acknowledgment requires durability, verify the open options (`SYNC`/`DSYNC`)
or sequence the required `force` after all relevant writes complete. Choose content-only or
content-and-metadata semantics from the contract and acknowledge only after success. `force`
itself is synchronous; its guarantee covers writes through this channel on a local device,
with no equivalent guarantee for a non-local device. A buffered-write contract need not add
a force on every completion. Keep durability work within the operation's admission limit so
it cannot accumulate in an unbounded tail.

With `AsynchronousFileChannel`, give each outstanding operation exclusive buffer ownership;
do not assume completion order matches submission order. A timed-out wait does not complete
the I/O. `AsynchronousChannel` cancellation is implementation-dependent: a cancelled Future
does not prove the buffer is idle. Follow its recommendation to discard the buffer or avoid
access while the channel remains open; cancellation can also close or invalidate the channel.
Account for other outstanding operations before choosing closure as recovery. Test ownership
with delayed completion and cancellation, not only an immediately completing cached-file read.

## Verifying a third-party client

Never conclude from the name. A "reactive" driver may hold a bounded internal pool; a
"blocking" driver may be pure `java.net` and unmount perfectly.

```text
Screening pseudocode (Java 21+ APIs; client, timeouts and result collection are omitted):
// The direct test: run N concurrent calls on virtual threads with a scheduler
// parallelism of 1, and see whether they interleave.
// -Djdk.virtualThreadScheduler.parallelism=1 -Djdk.virtualThreadScheduler.maxPoolSize=1
try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    for (int i = 0; i < 50; i++) exec.submit(() -> client.call());
}
// Near one-call latency suggests overlap; near N × latency suggests serialization.
```

With `maxPoolSize=1` there is no compensation headroom, so capture and pinning can both look
serial. This is only a controlled screening test: connection-pool limits, server
serialization, rate limits and CPU can produce the same timing. Repeat, retain exceptions,
inspect JFR pinning and I/O events, and compare with a platform-executor control.

Common hypotheses worth testing: a pure supported JDK socket path can unmount; a native
client call pins for its duration; CPU-heavy compression/cryptography consumes a carrier
without being "blocked" at all. DNS, TLS, filesystem access, pool admission and driver
internals mean a JDBC product name is not enough to classify the complete call path.

## What to do with each finding

| Finding             | Action                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| Unmounts            | nothing; size the downstream resource and move on                                                   |
| Captures (file I/O) | bound the concurrency, or isolate on a sized platform pool                                          |
| Pins (native frame) | isolate the blocking native invocation when duration/frequency justify it                           |
| Pins (`<clinit>`)   | move blocking initialization to explicit startup when feasible; inspect initialization dependencies |
| CPU-bound           | bound CPU parallelism from effective CPU capacity; isolate long phases when they impair other work  |

Use isolation when retained-carrier duration and frequency justify it, rather than for
every native call. Bound queued work as well as workers, propagate failures, and retain
resource ownership until the operation actually finishes. Cancellation or a timed-out
Future does not prove a native call stopped; configure operation deadlines and account for
work that continues after the caller leaves.

Place the offload boundary outside the frame that prevents unmounting. A JNI callback that
submits inner work and waits for its Future still has the native frame on its stack; it
can retain its carrier while the worker runs. The same concern applies to waits inside
class initialization. Initializers that await tasks requiring that same class can also
deadlock; warming them at startup does not repair the dependency cycle.

## Sources

- [OpenJDK 25 FileReadEvent](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/jdk.jfr/share/classes/jdk/jfr/events/FileReadEvent.java),
  [SocketReadEvent](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/jdk.jfr/share/classes/jdk/jfr/events/SocketReadEvent.java)
  and [JFR metadata](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/jfr/metadata/metadata.xml):
  recorded fields can include paths, network identities, process arguments and environment
  values. Which events are present depends on the recording configuration.
- [Java 25 AsynchronousFileChannel](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/nio/channels/AsynchronousFileChannel.html)
  and [AsynchronousChannel](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/nio/channels/AsynchronousChannel.html):
  executor constraints, synchronous methods and durability, completion ordering, buffer
  ownership and cancellation semantics.
- [Java 25 AsynchronousFileChannel.write](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/nio/channels/AsynchronousFileChannel.html#write(java.nio.ByteBuffer,long)>):
  the positional file-write method refers to `AsynchronousByteChannel.write` for its
  transfer semantics; this is not a subtype relationship. Completion reports a byte count
  rather than guaranteeing that the source buffer has been drained.
- [OpenJDK 25 UnixChannelFactory](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/unix/classes/sun/nio/fs/UnixChannelFactory.java)
  and [SimpleAsynchronousFileChannelImpl](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/sun/nio/ch/SimpleAsynchronousFileChannelImpl.java):
  the Unix provider's executor-based reads/writes versus synchronous metadata, force and
  close paths; these are not portable implementation guarantees.
- [Java 25 FileChannel](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/nio/channels/FileChannel.html):
  channel hierarchy and supported operations; no selectable/non-blocking mode.
- [Java 25 InputStream](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/io/InputStream.html),
  [SocketChannel](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/nio/channels/SocketChannel.html)
  and [streaming HTTP body handlers](https://docs.oracle.com/en/java/javase/25/docs/api/java.net.http/java/net/http/HttpResponse.BodyHandlers.html):
  partial progress, EOF and the distinction between response return and body consumption/close.
- [Oracle JDK 21 virtual threads](https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html)
  and [JDK 24 virtual threads](https://docs.oracle.com/en/java/javase/24/core/virtual-threads.html):
  release-specific pinning and JFR diagnostics.
- [HotSpot 25 locking modes](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/runtime/globals.hpp)
  and [continuation freezing](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/runtime/continuationFreezeThaw.cpp):
  default lightweight locking versus the legacy mode's held-monitor pinning check; the same
  exception exists in the corresponding `jdk-24-ga` sources. These are implementation facts,
  not portable Java API guarantees.
- [JDK 21 Object.wait implementation](https://github.com/openjdk/jdk/blob/jdk-21-ga/src/java.base/share/classes/java/lang/Object.java):
  explicit `Blocker.begin`/`end` around `wait0`, unlike contended monitor entry in
  [HotSpot's monitor implementation](https://github.com/openjdk/jdk/blob/jdk-21-ga/src/hotspot/share/runtime/objectMonitor.cpp).
  These are implementation details, not API contracts.
- [JDK 21 VirtualThread implementation](https://github.com/openjdk/jdk/blob/jdk-21-ga/src/java.base/share/classes/java/lang/VirtualThread.java):
  pinned parking and event emission; direct native blocking need not take this path.
- [OpenJDK 25 Blocker](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/jdk/internal/misc/Blocker.java)
  and [CarrierThread](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/jdk/internal/misc/CarrierThread.java):
  explicit compensation regions, independent of the native operation's inability to unmount.
- [OpenJDK 25 VirtualThread](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/java/lang/VirtualThread.java):
  scheduler carriers versus timer/unblocker helpers.
- [OpenJDK 25 FileChannelImpl](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/sun/nio/ch/FileChannelImpl.java):
  compensation conditions depend on the operation and file mode.
- [JLS 25 initialization procedure](https://docs.oracle.com/javase/specs/jls/se25/html/jls-12.html#jls-12.4.2):
  another thread needing the initializing class waits for initialization to finish; use this
  dependency rule to identify cycles before moving initialization work.
