# Diagnose monitor contention before changing a lock

Use for monitor inflation, blocked entry, long waits or a suspected synchronization bottleneck.
Identify the guarded invariant and affected operation before interpreting a VM event. Record
the JDK vendor/build, locking mode, event settings, interval and useful completion rate.

## Read the right event

| Signal             | Supports                                    | Missing evidence                                                 |
| ------------------ | ------------------------------------------- | ---------------------------------------------------------------- |
| JavaMonitorInflate | Runtime entered an inflation path           | Whether another thread contended or latency changed              |
| JavaMonitorEnter   | Recorded contended entry interval           | Exact hold time of a particular previous owner                   |
| JavaMonitorWait    | Monitor wait path                           | Complete wait-call latency including reacquisition on this build |
| ThreadPark         | A park-based wait                           | Which lock, queue, permit, future or condition blocked progress  |
| BLOCKED            | Monitor entry or reentry at the observation | A persistent cycle or the duration of the hold                   |

1. Align repeated thread evidence with operations and the same recording interval. Check enabled
   events, stack coverage, completion timing, event loss and thresholds. A still-blocked acquisition
   may produce no completed duration event. Sum of overlapping waits may exceed wall time.
2. Establish lock identity. Monitor class can group unrelated instances. Addresses or VM fields
   may change with object movement or differ across event types. Never join recordings solely by
   an address. Check the target source before attributing a specific inflation cause.
3. Find the holder and its critical path. Distinguish time spent waiting for a condition from
   reacquiring the monitor. Look for callbacks, lazy initialization, nested dependencies and
   blocking I/O. Inspect acquisition order across classes and pooled resources.
4. For virtual threads apply the release gate separately. Removing monitor-induced pinning
   cannot remove serialization, long hold time or acquisition cycles. Do not tune unsupported
   locking flags or replace a guard from an inflation count.

## Choose and verify the intervention

Move pure preparation out of the critical section and revalidate stale inputs at commit.
Publish a stable event before invoking listeners externally. Preserve required callback order and
failure semantics. Partition only if invariants do not span partitions or a consistent acquisition
order exists. Use a timed lock when the wait contract demands it. Retain a monitor if measurement
does not justify greater complexity.

Force reverse acquisition, callback reentry, owner failure, interrupted condition waits and
shutdown. Compare useful throughput, affected wait distribution, CPU and total tail latency at
equal load. Reject a shorter hold that exposes a partial update or transfers delay to a new queue.
Return the supported mechanism, identity confidence and unverified ownership edges.
