# Distinguish pinning from ordinary waiting

Use for virtual threads, monitor-held I/O or carrier pressure. Record the actual JDK build, locking
mode, execution path and event settings. For a design without a runtime incident, inspect reachable
blockers and specify a targeted check. Do not demand a live capture for a static question.

## Classify the missing capacity

| Evidence over the same interval                                   | Investigate first                                                 | Action if confirmed                                           |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------- |
| Many parked virtual threads, little ready backlog                 | Resource wait or retained request state                           | Bound ingress, waiters and per-task memory                    |
| Ready backlog and CPU saturation or throttling                    | CPU phases occupying carriers                                     | Bound or isolate CPU work, verify quota                       |
| Long pinned blocking with queued runnable work and tail inflation | Monitor on affected versions, native/foreign or VM frame          | Shorten or move the blocking path without breaking invariants |
| Pool expands above target with file operations                    | Recognized blocking and compensation                              | Bound file concurrency, inspect OS and provider               |
| Low CPU, queued work, no pin event                                | Native blocking, unavailable carrier, lost signal or missed event | Match wall stacks and provider traces to the oldest work      |

Verify effective build and locking mode before interpreting events. On affected older builds distinguish parking under a monitor,
contended entry and Object.wait. They need not produce the same event or compensation behavior.
Default HotSpot 24+ removes pinning caused solely by monitor ownership or acquisition. Verify any
legacy locking override on the actual build. NEVER prescribe a lock rewrite solely to modernize
syntax. Mutual exclusion still serializes the protected work.

A native or foreign frame can retain a carrier even when it calls back into Java. Class initialization
can be an additional VM-frame cause on affected builds. Isolating only an inner Java call may leave
the enclosing blocker in place. Do not assume scheduler expansion compensates for pinning.

## Validate the mechanism

1. Align useful throughput, tail latency, dependency occupancy and effective CPU with evidence
   from the same workload. Under authorized collection, bound duration and protect the dump.
2. On Java 24+ read VirtualThreadSchedulerMXBean target parallelism, pool, mounted and queued
   estimates. Treat unavailable values as unknown. Counts do not inventory every parked task.
   The virtual-thread scheduler and common ForkJoinPool have distinct responsibilities.
3. Inspect `jdk.VirtualThreadPinned` enablement, threshold, duration, stacks and available reason
   fields. Direct native blocking can escape this event. Do not use `jdk.tracePinnedThreads`
   on JDK 24+. Check submit failures and repeated progress observations too.
4. In an isolated test JVM constrain scheduler parallelism and maximum to one only for a controlled
   comparison. Use a known unmounting control, equal provider concurrency and an independent
   deadline. Serialization can also come from a single connection or deliberate ordering.
5. Compare the smallest intervention under identical demand. Reject changes that raise throughput
   by losing work, leaking memory or weakening cancellation.

Report blocker, release-specific mechanism, observed impact and residual uncertainty. Use
[Java 21 guidance](https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html),
[JDK 24 changes](https://docs.oracle.com/en/java/javase/25/migrate/significant-changes-jdk-24.html)
and [Java 25 guidance](https://docs.oracle.com/en/java/javase/25/core/virtual-threads.html).
