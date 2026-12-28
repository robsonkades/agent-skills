# Prove visibility and atomicity

Use for shared publication, guard changes, data races, unsafe initialization or a wrong value.
Write one row per conflicting access, including cleanup, diagnostics and reset paths. Record
location, actor, access mode, guard, required value and corresponding writer. State which operation
must appear indivisible. Ordering two reads cannot by itself make their compound result atomic.

## Build the proof

1. Name the forbidden outcome. Draw the shortest interleaving that could produce it. Separate
   outcomes allowed by the JMM from outcomes allowed by the application.
2. Connect initialization and mutation to the reader through program order and documented edges.
   Identify the same monitor, variable, specific element or completion observed at both ends.
3. Check intervening writes, reset/reuse, alternate readers and publication before construction
   finishes. Verify every field reachable through a published reference.
4. If an edge is absent, confine the state, publish an immutable aggregate or guard the whole
   transition. NEVER justify a race with CPU architecture, elapsed time, logging or test frequency.

| Candidate edge                 | Evidence required                                                                                               | Invalid inference                                 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Monitor or lock                | Release followed by acquisition of the same guard                                                               | Readers taking another lock or a failed tryLock   |
| Volatile publication           | Payload writes before volatile write, matching read before consuming the payload                                | Volatile array reference protects element updates |
| Thread lifecycle               | Writes before start, or established termination before consumption                                              | Interrupted or timed-out wait proves completion   |
| Executor and Future            | Actions before submission reach the task, completed computation published through the documented result handoff | Observing cancellation establishes body exit      |
| Concurrent queue or collection | Successful transfer of the corresponding element and subsequent access                                          | Rejected insertion or later mutation is covered   |
| Latch                          | Actions before countDown and successful await for that generation                                               | A timeout publishes remaining workers' state      |

## Apply a snapshot protocol

Java 17+. Every replacement is independent and last-writer-wins. Require a safely shared holder.
Readers capture one reference. For updates derived from the previous value, serialize writers
or CAS the **entire** version and recompute after contention.

```java
final class PublishedRange {
    record Range(int low, int high) {
        Range {
            if (low > high) throw new IllegalArgumentException("reversed range");
        }
    }

    private volatile Range current = new Range(0, 0);

    void replace(int low, int high) {
        current = new Range(low, high);
    }

    boolean contains(int value) {
        Range snapshot = current;
        return snapshot.low() <= value && value <= snapshot.high();
    }
}
```

The volatile write publishes construction. A read selects one complete version. Alternating
`[0,0]` and `[2,2]` must never admit 1. Two reads of `current` could combine the first lower bound
with the second upper bound. Reject escaped construction and mutations after publication.
Final-field freeze alone does not publish later changes or repair a racy input to the constructor.

## Verify

Inspect all paths against the proof. Exercise competing updates and a failed construction that
must preserve the previous version. For custom protocols enumerate jcstress outcomes, including
absence of publication, before running a harness. Keep coordination outside the conflicting
interval. A clean run leaves any missing proof unresolved.

Use [JLS 17.4–17.5](https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html)
and the [concurrency API memory effects](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/package-summary.html)
for the target release.
