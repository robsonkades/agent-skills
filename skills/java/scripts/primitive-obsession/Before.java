// Negative control. Share the amount representation with After to isolate the ID change.
// Compile both controls with verify.sh. Passing customerId as the source still compiles.
import java.math.BigDecimal;
import java.util.Currency;

public class Before {
    record Order(String customerId, String sourceAccountId, String destinationAccountId) {}

    static String transfer(String from, String to, After.Money amount) {
        return "moved " + amount.amount() + " " + amount.currency() + " from " + from + " to " + to;
    }

    public static void main(String[] args) {
        var order = new Order("CUST-7", "ACCT-31", "ACCT-92");
        var amount = new After.Money(new BigDecimal("50.00"), Currency.getInstance("GBP"));
        System.out.println(transfer(order.customerId(), order.destinationAccountId(), amount));
    }
}
