// Only the synthetic acquisition failure runs. The uncontrolled date read below
// is visible in the source but unreachable until the gateway can be supplied.
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class Before {

    record Policy(String id, LocalDate expiry) {}

    static final class RateGateway {
        RateGateway() {
            // Simulate an unavailable connection without contacting a database.
            throw new IllegalStateException("RateGateway: cannot connect to policy-db");
        }

        double rateFor(String policyId) {
            return 1.0;
        }
    }

    static final class RenewalCheck {
        private final RateGateway rates = new RateGateway();

        List<String> due(List<Policy> policies) {
            LocalDate today = LocalDate.now();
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
        System.out.println("attempting the first line of any test: new RenewalCheck()");
        var service = new RenewalCheck();
        System.out.println("unreachable: " + service.due(List.of()));
    }
}
