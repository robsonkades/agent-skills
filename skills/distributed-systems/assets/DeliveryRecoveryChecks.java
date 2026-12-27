import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** Model durable state across controlled crashes. No broker, database or live payment calls. */
public final class DeliveryRecoveryChecks {
    private record Key(String tenant, String intent) {}
    private record Event(Key key, int amount) {}
    private enum Result { APPLIED, REPLAY, CONFLICT }
    private enum Cut { BEFORE_COMMIT, BEFORE_SEND, AFTER_SEND, BEFORE_EFFECT, BEFORE_ACK, NONE }

    // Single event per business intent in this fixture. Publishing can duplicate it.
    private record OrderAndIntent(Event event, boolean sent) {}

    private static final class Ledger {
        private final Map<Key, Integer> receipts = new HashMap<>();
        private int total;

        // Models one atomic transaction. No crash can expose a receipt without its effect.
        synchronized Result apply(Event event) {
            Integer prior = receipts.get(event.key());
            if (prior != null) return prior == event.amount() ? Result.REPLAY : Result.CONFLICT;
            int next = Math.addExact(total, event.amount());
            receipts.put(event.key(), event.amount());
            total = next;
            return Result.APPLIED;
        }
    }

    private static final class DurableState {
        private OrderAndIntent order;
        private final List<Event> log = new ArrayList<>();
        private int next;
        private final Ledger ledger = new Ledger();

        void run(Event event, Cut cut) {
            if (order == null) {
                if (cut == Cut.BEFORE_COMMIT) return;
                order = new OrderAndIntent(event, false);
            } else if (!order.event().equals(event)) {
                throw new IllegalArgumentException("intent conflict");
            }
            if (cut == Cut.BEFORE_SEND) return;
            if (!order.sent()) {
                log.add(order.event());
                if (cut == Cut.AFTER_SEND) return; // crash before recording confirmation
                order = new OrderAndIntent(order.event(), true);
            }
            while (next < log.size()) {
                if (cut == Cut.BEFORE_EFFECT) return;
                Result result = ledger.apply(log.get(next));
                if (result == Result.CONFLICT) throw new AssertionError("conflicting replay");
                if (cut == Cut.BEFORE_ACK) return;
                next++;
            }
        }
    }

    private static int checks;

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
        checks++;
    }

    private static void recover(Event event, Cut cut) {
        var state = new DurableState();
        state.run(event, cut);
        check((state.order == null) == (cut == Cut.BEFORE_COMMIT), "atomic intent at " + cut);
        check(state.next == (cut == Cut.NONE ? 1 : 0), "progress at " + cut);
        boolean applied = cut == Cut.BEFORE_ACK || cut == Cut.NONE;
        check(state.ledger.total == (applied ? event.amount() : 0), "effect at " + cut);
        // Lose all method-local state. The same caller intent is resubmitted after restart.
        state.run(event, Cut.NONE);
        state.run(event, Cut.NONE);
        check(state.log.size() == (cut == Cut.AFTER_SEND ? 2 : 1), "publication count at " + cut);
        check(state.order.sent() && state.next == state.log.size(), "progress resumes at " + cut);
        check(state.ledger.total == event.amount(), "one observable credit at " + cut);
    }

    private static void race(Event event) throws Exception {
        var ledger = new Ledger();
        var barrier = new CyclicBarrier(2);
        try (var workers = Executors.newFixedThreadPool(2)) {
            var calls = new ArrayList<java.util.concurrent.Future<Result>>();
            for (int i = 0; i < 2; i++) {
                calls.add(workers.submit(() -> {
                    barrier.await(5, TimeUnit.SECONDS);
                    return ledger.apply(event);
                }));
            }
            var outcomes = List.of(calls.get(0).get(10, TimeUnit.SECONDS),
                    calls.get(1).get(10, TimeUnit.SECONDS));
            check(outcomes.contains(Result.APPLIED) && outcomes.contains(Result.REPLAY),
                    "one winner and one replay");
        }
        check(ledger.apply(new Event(event.key(), 99)) == Result.CONFLICT,
                "same key, different intent");
        check(ledger.total == event.amount(), "no duplicate or conflicting mutation");
        var other = new Key("other", event.key().intent());
        check(ledger.apply(new Event(other, 7)) == Result.APPLIED, "independent tenant");
        check(ledger.total == event.amount() + 7, "tenant-specific effect");
    }

    public static void main(String[] args) throws Exception {
        var event = new Event(new Key("shop", "order-1"), 12);
        for (Cut cut : Cut.values()) recover(event, cut);
        race(event);

        // Negative control: an early ack survives a crash and hides the unapplied record.
        var unsafe = new DurableState();
        unsafe.run(event, Cut.BEFORE_EFFECT);
        unsafe.next++;
        unsafe.run(event, Cut.NONE);
        check(unsafe.next == unsafe.log.size() && unsafe.ledger.total == 0, "detect early-ack loss");
        System.out.println("PASS: " + checks + " delivery checks");
    }
}
