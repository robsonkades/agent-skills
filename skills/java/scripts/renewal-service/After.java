// Renewal includes day 30 and requires a positive rate. The gateway bills per
// request, so each eligible policy permits one lookup by its own ID and late
// policies must never incur a lookup. Propagate lookup failures to the caller.
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

public class After {

    record Policy(String id, LocalDate expiry) {}

    interface Rates {
        double rateFor(String policyId);
    }

    static final class RateGateway implements Rates {
        RateGateway() {
            throw new IllegalStateException("RateGateway: cannot connect to policy-db");
        }

        @Override
        public double rateFor(String policyId) {
            return 1.0;
        }
    }

    static final class RenewalCheck {
        private final Rates rates;
        private final Clock clock;

        RenewalCheck(Rates rates, Clock clock) {
            this.rates = rates;
            this.clock = clock;
        }

        // Existing callers retain acquisition and assume a stable process zone.
        RenewalCheck() {
            this(new RateGateway(), Clock.systemDefaultZone());
        }

        List<String> due(List<Policy> policies) {
            LocalDate today = LocalDate.now(clock);
            var out = new ArrayList<String>();
            for (Policy p : policies) {
                if (!p.expiry().isAfter(today.plusDays(30)) && rates.rateFor(p.id()) > 0) {
                    out.add(p.id());
                }
            }
            return out;
        }
    }

    public static void main(String[] args) {
        // The injected test path must not replace the original callers' acquisition path.
        try {
            new RenewalCheck();
            throw new AssertionError("default constructor bypassed RateGateway");
        } catch (IllegalStateException actual) {
            if (!"RateGateway: cannot connect to policy-db".equals(actual.getMessage())) {
                throw new AssertionError("default constructor changed the acquisition failure", actual);
            }
        }

        // Check the billable effect independently of the returned policy list.
        var requestedIds = new ArrayList<String>();
        Rates stub = policyId -> {
            requestedIds.add(policyId);
            if (!policyId.equals("P1")) {
                throw new AssertionError("unexpected rate lookup: " + policyId);
            }
            return 1.0;
        };
        var clock = Clock.fixed(Instant.parse("2026-05-04T00:00:00Z"), ZoneOffset.UTC);

        var service = new RenewalCheck(stub, clock);

        var due = service.due(List.of(
                new Policy("P1", LocalDate.of(2026, 5, 15)),
                new Policy("P2", LocalDate.of(2026, 11, 1))));

        System.out.println("due = " + due);
        if (!due.equals(List.of("P1"))) {
            throw new AssertionError("expected [P1] but got " + due);
        }
        if (!requestedIds.equals(List.of("P1"))) {
            throw new AssertionError("expected one P1 lookup and no late-policy lookup: " + requestedIds);
        }
        var today = LocalDate.of(2026, 5, 4);
        var boundary = new RenewalCheck(id -> 1.0, clock).due(List.of(
                new Policy("CUT", LocalDate.of(2026, 6, 3)),
                new Policy("LATE", LocalDate.of(2026, 6, 4))));
        if (!boundary.equals(List.of("CUT"))) {
            throw new AssertionError("expected inclusive 30-day cutoff but got " + boundary);
        }
        if (!new RenewalCheck(id -> 0.0, clock)
                .due(List.of(new Policy("ZERO", today))).isEmpty()) {
            throw new AssertionError("zero-rate policy must not be due");
        }

        var failure = new IllegalStateException("rate lookup unavailable");
        Rates unavailable = id -> { throw failure; };
        var failingService = new RenewalCheck(unavailable, clock);
        if (!failingService.due(List.of(new Policy("LATE", today.plusDays(31)))).isEmpty()) {
            throw new AssertionError("late policy must be excluded without a rate lookup");
        }
        try {
            failingService.due(List.of(new Policy("DUE", today)));
            throw new AssertionError("expected the original rate lookup failure");
        } catch (IllegalStateException actual) {
            if (actual != failure) {
                throw new AssertionError("rate lookup failure was replaced", actual);
            }
        }
        System.out.println("OK: original construction failure, fixed-clock results, "
                + "lookup effects and failure propagation");
    }
}
