import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Java 21 teaching example: cutoff semantics and stale-plan authority.
 * All fixtures are bounded and non-null. No I/O except the final report, no sleeps.
 * The shell model is in-memory only: it proves no database or delivery guarantee.
 */
public final class ExpiryContractChecks {
    private static int checks;

    record Account(String id, Instant trialEndsAt, boolean hasPaymentMethod) { }

    record ExpiryPlan(List<String> accountIds) {
        ExpiryPlan { accountIds = List.copyOf(accountIds); }
    }

    static ExpiryPlan plan(List<Account> accounts, Instant now) {
        return new ExpiryPlan(accounts.stream()
                .filter(a -> a.trialEndsAt().isBefore(now))
                .filter(a -> !a.hasPaymentMethod())
                .map(Account::id)
                .toList());
    }

    // State and modeled outbox records are published together; the list is not durable.
    record Stored(Account account, long revision, boolean expired, List<String> outbox) {
        Stored { outbox = List.copyOf(outbox); }
    }

    record Attempt(Stored expected, Stored update) { }

    static final class ShellModel {
        private final AtomicReference<Stored> state;

        ShellModel(Account account) {
            state = new AtomicReference<>(new Stored(account, 7, false, List.of()));
        }

        Stored snapshot() {
            return state.get();
        }

        Optional<Attempt> prepare(Instant cutoff) {
            Stored before = state.get();
            if (before.expired() || plan(List.of(before.account()), cutoff).accountIds().isEmpty()) {
                return Optional.empty();
            }
            List<String> events = new ArrayList<>(before.outbox());
            events.add("expired:" + before.account().id() + ":" + (before.revision() + 1));
            return Optional.of(new Attempt(before,
                    new Stored(before.account(), before.revision() + 1, true, events)));
        }

        boolean commit(Attempt attempt) {
            // Expiry must not bypass this condition; a plan alone is not authority.
            return state.compareAndSet(attempt.expected(), attempt.update());
        }

        void addPaymentMethod() {
            // The update function can be retried: it builds data and performs no external effect.
            state.updateAndGet(before -> new Stored(
                    new Account(before.account().id(), before.account().trialEndsAt(), true),
                    before.revision() + 1, before.expired(), before.outbox()));
        }
    }

    public static void main(String[] args) {
        Instant started = Instant.parse("2026-11-30T03:00:00Z");
        Instant afterFirstEffect = started.plusSeconds(2);
        Account alreadyDue = new Account("already-due", started.minusSeconds(1), false);
        Account becomesDue = new Account("becomes-due", started.plusSeconds(1), false);
        List<Account> candidates = List.of(alreadyDue, becomesDue);

        List<String> perAccount = new ArrayList<>();
        Instant observedNow = started;
        for (Account account : candidates) {
            if (account.trialEndsAt().isBefore(observedNow) && !account.hasPaymentMethod()) {
                perAccount.add(account.id());
                observedNow = afterFirstEffect; // Controlled progress, not an actual clock or effect.
            }
        }
        equal(List.of("already-due", "becomes-due"), perAccount, "per-account eligibility");

        ExpiryPlan fixed = plan(candidates, started);
        equal(List.of("already-due"), fixed.accountIds(), "fixed batch cutoff");
        List<String> rechecked = candidates.stream()
                .filter(a -> fixed.accountIds().contains(a.id()))
                .filter(a -> a.trialEndsAt().isBefore(afterFirstEffect))
                .map(Account::id)
                .toList();
        equal(List.of("already-due"), rechecked, "later recheck cannot recover omitted candidates");
        equal(List.of("becomes-due"), plan(List.of(becomesDue), afterFirstEffect).accountIds(),
                "later explicit sample includes the newly due account");
        equal(List.of(), plan(List.of(new Account("equal", started, false)), started).accountIds(),
                "strict equality boundary");
        equal(List.of(), plan(List.of(new Account("paid", started.minusSeconds(1), true)), started)
                .accountIds(), "payment-method guard");

        ShellModel changed = new ShellModel(alreadyDue);
        Attempt stale = changed.prepare(started).orElseThrow();
        equal(false, changed.snapshot().expired() || !changed.snapshot().outbox().isEmpty(),
                "preparing or abandoning a plan publishes no effect");
        changed.addPaymentMethod();
        equal(false, changed.commit(stale), "payment update invalidates the prepared transition");
        equal(new Stored(new Account("already-due", started.minusSeconds(1), true), 8, false, List.of()),
                changed.snapshot(), "rejected transition preserves payment and emits no event");
        equal(true, changed.prepare(started).isEmpty(), "current payment eligibility is checked");

        ShellModel competing = new ShellModel(alreadyDue);
        Attempt first = competing.prepare(started).orElseThrow();
        Attempt second = competing.prepare(started).orElseThrow();
        equal(true, competing.commit(first), "first eligible transition wins");
        equal(false, competing.commit(second), "second transition cannot reuse the old revision");
        equal(new Stored(alreadyDue, 8, true, List.of("expired:already-due:8")), competing.snapshot(),
                "only the winner publishes state and event together");
        equal(true, competing.prepare(started).isEmpty(), "a fresh retry cannot expire twice");

        System.out.println(checks + " expiry contract checks passed; in-memory model only.");
    }

    private static void equal(Object expected, Object actual, String label) {
        if (!expected.equals(actual)) {
            throw new AssertionError(label + ": expected " + expected + ", got " + actual);
        }
        checks++;
    }
}
