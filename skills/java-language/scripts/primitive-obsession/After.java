// Positive control. Only the identifier types change. See AfterTransposed.java.
import java.math.BigDecimal;
import java.util.Currency;
import java.util.Objects;

public class After {

    record CustomerId(String value) {
        CustomerId {
            Objects.requireNonNull(value, "value");
        }
    }

    record AccountId(String value) {
        AccountId {
            Objects.requireNonNull(value, "value");
        }
    }

    record Money(BigDecimal amount, Currency currency) {
        Money {
            Objects.requireNonNull(amount, "amount");
            Objects.requireNonNull(currency, "currency");
        }

        Money add(Money other) {
            Objects.requireNonNull(other, "other");
            if (!currency.equals(other.currency)) {
                throw new IllegalArgumentException("cannot add " + other.currency + " to " + currency);
            }
            return new Money(amount.add(other.amount), currency);
        }
    }

    record Order(CustomerId customerId, AccountId sourceAccountId, AccountId destinationAccountId) {
        Order {
            Objects.requireNonNull(customerId, "customerId");
            Objects.requireNonNull(sourceAccountId, "sourceAccountId");
            Objects.requireNonNull(destinationAccountId, "destinationAccountId");
        }
    }

    static String transfer(AccountId from, AccountId to, Money amount) {
        Objects.requireNonNull(from, "from");
        Objects.requireNonNull(to, "to");
        Objects.requireNonNull(amount, "amount");
        return "moved " + amount.amount() + " " + amount.currency() + " from " + from.value() + " to " + to.value();
    }

    public static void main(String[] args) {
        var gbp = Currency.getInstance("GBP");
        var order = new Order(new CustomerId("CUST-7"), new AccountId("ACCT-31"), new AccountId("ACCT-92"));

        System.out.println(transfer(order.sourceAccountId(), order.destinationAccountId(),
                new Money(new BigDecimal("50.00"), gbp)));

        try {
            new Money(new BigDecimal("50.00"), gbp)
                    .add(new Money(new BigDecimal("50.00"), Currency.getInstance("EUR")));
            throw new AssertionError("currency mismatch was accepted");
        } catch (IllegalArgumentException e) {
            System.out.println("rejected: " + e.getMessage());
        }
    }
}
