# Verify the packaged Iterator fixture

Use only when checking this sample. Inspect the runner `scripts/check-contracts.mjs`,
template `scripts/IteratorContractCheck.java.template` and marked blocks before
execution. From the skill root with Node.js 22.18+ and a JDK supporting `--release 17`,
pass a disposable directory outside the project and agent configuration.

```text
node scripts/check-contracts.mjs <scratch-directory>
```

The runner creates a unique subdirectory, compiles and runs the marked source against
fake pages and a controlled deadline, then writes `report.json`. Require a successful
exit, `passed` status and all 18 distinct expected case identities. Report the actual runtime, failures
or skipped work. Treat invalid-characteristic observations separately from assertions.

The fetcher owns response cleanup. Cursors are stateless. The source checks interruption,
deadline and event count at advancement. A prefetched item can outlive that check.
This fixture cannot establish real transport cancellation, server cursor cleanup,
parallel splitting, target runtime behavior or application correctness.

## Inputs to the runner

Keep one marked block per identifier. The runner injects both into the template.

<!-- example:audit-page-model:start -->

```java
public interface AuditPageFetcher {
    /**
     * @throws AuditUnavailable transient
     * @throws AuditDeadline    the caller's budget expired mid-walk
     */
    AuditPage fetch(Cursor cursor, Deadline deadline);
}

public record AuditPage(List<AuditEvent> items, Cursor nextCursor) {
    public AuditPage {
        items = List.copyOf(items);
        nextCursor = Objects.requireNonNull(nextCursor);
        if (items.size() > 500) throw new IllegalArgumentException("oversized page");
    }
    public boolean isLast() { return nextCursor.equals(Cursor.END); }
}
```

<!-- example:audit-page-model:end -->

<!-- example:audit-spliterator:start -->

```java
final class AuditSpliterator extends Spliterators.AbstractSpliterator<AuditEvent> {

    private final AuditPageFetcher fetcher;
    private final Deadline deadline;
    private final long maxEvents;

    private Iterator<AuditEvent> page = Collections.emptyIterator();
    private Cursor next;
    private long emitted;

    AuditSpliterator(AuditPageFetcher fetcher, Cursor from, Deadline deadline, long maxEvents) {
        super(Long.MAX_VALUE, ORDERED | NONNULL);     // size unknown; order is meaningful
        this.fetcher = Objects.requireNonNull(fetcher);
        this.next = Objects.requireNonNull(from);
        this.deadline = Objects.requireNonNull(deadline);
        if (maxEvents < 0) throw new IllegalArgumentException("negative event budget");
        this.maxEvents = maxEvents;
    }

    @Override
    public boolean tryAdvance(Consumer<? super AuditEvent> action) {
        Objects.requireNonNull(action);
        if (!page.hasNext() && next.equals(Cursor.END)) return false;
        checkBudget();
        if (emitted >= maxEvents) {
            throw new IllegalStateException("event budget reached; completeness unconfirmed");
        }
        while (!page.hasNext()) {
            if (next.equals(Cursor.END)) return false;
            checkBudget();
            var fetched = fetcher.fetch(next, deadline);        // one network call
            checkBudget();
            if (next.equals(fetched.nextCursor())) {
                throw new IllegalStateException("cursor did not advance");
            }
            page = fetched.items().iterator();
            next = fetched.nextCursor();
        }
        emitted++;
        action.accept(page.next());
        return true;
    }

    private void checkBudget() {
        if (Thread.currentThread().isInterrupted()) throw new CancellationException();
        if (deadline.hasExpired()) throw new AuditDeadline(next, emitted);
    }

    @Override
    public Spliterator<AuditEvent> trySplit() {
        return null;    // deliberately avoid batching/prefetch of the cursor chain
    }
}
```

<!-- example:audit-spliterator:end -->
