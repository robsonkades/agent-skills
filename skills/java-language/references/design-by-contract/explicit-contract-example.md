# Worked example: from implicit to explicit contract

An inventory service tracks stock per SKU. The reservation logic works — as long as every
caller remembers the rules.

## Before

```java
public class StockLevel {
    private int onHand;
    private int reserved;

    public int getOnHand() { return onHand; }
    public void setOnHand(int onHand) { this.onHand = onHand; }
    public int getReserved() { return reserved; }
    public void setReserved(int reserved) { this.reserved = reserved; }
}

// caller A — knows the rules
if (level.getOnHand() - level.getReserved() >= qty && qty > 0) {
    level.setReserved(level.getReserved() + qty);
}

// caller B — knows most of the rules
level.setReserved(level.getReserved() + qty); // qty checked... somewhere upstream?
```

## Analysis

The contract exists — `0 <= reserved <= onHand`, reservations are positive — but it is
_implicit_: enforced by caller A, half-enforced by caller B, stated nowhere. The
consequences of implicitness:

- Every caller re-derives the availability check; the check-then-act is duplicated and
  will drift (caller B already dropped half of it).
- A violation (negative availability) is not detected at the violating call — it is
  detected at the next picking run, hours later, as an impossible warehouse instruction.
  Distance from cause to detection is the cost of an unstated invariant.
- Nothing distinguishes "caller bug" from "legitimately out of stock": both end as
  inconsistent integers.

## After

Invariants move into types and constructors; input obligations become documented, enforced entry
conditions; the postcondition is asserted and has acceptance tests below. These partial
snippets target the skill's Java 25 baseline, with each public type in its own file, and
elide an `InsufficientStockException extends RuntimeException` with a string constructor.

```java
import java.util.Objects;

/** A strictly positive number of units. */
public record Quantity(int units) {
    public Quantity {
        if (units <= 0) {
            throw new IllegalArgumentException("units must be > 0, was " + units);
        }
    }
}

/**
 * Stock position of one SKU. Invariant: {@code 0 <= reserved <= onHand}.
 * Immutable; operations return the new level.
 */
public final class StockLevel {
    private final int onHand;
    private final int reserved;

    public StockLevel(int onHand, int reserved) {
        if (onHand < 0) {
            throw new IllegalArgumentException("onHand must be >= 0, was " + onHand);
        }
        if (reserved < 0 || reserved > onHand) {
            throw new IllegalArgumentException(
                    "reserved must be in [0, %d], was %d".formatted(onHand, reserved));
        }
        this.onHand = onHand;
        this.reserved = reserved;
    }

    public int available() { return onHand - reserved; }

    /**
     * Reserves {@code quantity} units.
     *
     * @param quantity positive units to reserve; must not be {@code null}
     * @return a new level whose availability is this level's availability minus
     *         {@code quantity.units()}; this receiver remains unchanged
     * @throws NullPointerException if {@code quantity} is {@code null}
     * @throws InsufficientStockException if {@code quantity.units() > available()}
     */
    public StockLevel reserve(Quantity quantity) {
        Objects.requireNonNull(quantity, "quantity");
        if (quantity.units() > available()) {
            throw new InsufficientStockException(
                    "cannot reserve %d units, only %d available"
                            .formatted(quantity.units(), available()));
        }
        StockLevel next = new StockLevel(onHand, reserved + quantity.units());
        assert next.available() == available() - quantity.units();
        return next;
    }
}
```

What each mechanism carries:

- **`Quantity`** carries positivity through ordinary typed construction paths; the
  reference still needs the documented null check. Caller B's dropped positivity check is now
  unnecessary rather than forgotten.
- **The constructor** owns the class invariant; these private final primitive fields preserve
  it through the supported API, so methods need not repeat its component checks.
- **`InsufficientStockException`** separates the expected state conflict the caller could not
  guarantee ("legitimately out of stock" — callers branch on it) from the _bug_ class
  (`IllegalArgumentException` from `Quantity` for a violated value contract). External
  invalid input may legitimately be mapped at the boundary; the exception type alone does
  not mean a programmer bug. If declines turn
  out to be a routine outcome the caller always branches on, compare a result type with the
  existing exception convention — that decision belongs to [exception design](../exception-design/guide.md).
- **The `assert`** states the postcondition at its source. When disabled, its expression
  is not evaluated; enable it with `-ea` for diagnostic tests. It pins a cheap diagnostic
  near the arithmetic. If violating this guarantee could be persisted rather than discarded with
  the new object, use an unconditional internal check as well.
- **Javadoc** turns the callers'-heads knowledge into the promise: the `@throws`
  condition _is_ the availability rule, stated once.

## Trade-offs

- Immutability changed the calling convention (`level = level.reserve(q)`); every
  existing call site was touched. For an entity under JPA this shape needs the
  mapping-layer treatment instead — the invariant-in-constructor idea survives, the
  `final` fields may not.
- `Quantity` is one more type, and one more thing to unwrap at the JSON and JDBC edges.
  Repeated call paths make a shared invariant valuable here; caller count alone does not decide
  whether misuse prevention or compatibility costs justify a wrapper.
- If callers previously relied on "reserve what's available, capped", rejecting it is a
  deliberate behavior change, not just making the existing contract explicit. Preserve that
  policy where required, or migrate it to an honest operation such as `reserveUpTo`.
- Immutability makes one `StockLevel` value safe; it does not serialize updates. Two requests can
  read the same level, both create valid successors, and lose one reservation on write. The
  repository must serialize the authoritative transition, for example with a version/CAS or
  conditional update (`available >= quantity`). A version mismatch alone does not prove
  insufficient stock; distinguish it from failed availability according to the public contract,
  with bounded re-read/retry or an explicit conflict outcome where appropriate.

## Verification

Acceptance plan, not recorded execution results. Removing setters/getters and changing
mutating operations to returned values assumes controlled callers migrated together; a
published API needs a compatibility/migration plan through [API design](../api-design/guide.md).

- Tests per contract clause, named for the clause: reserving more than available throws
  `InsufficientStockException` and leaves the level unchanged; reserving exactly
  `available()` succeeds when availability is positive, with the returned level at zero
  and the receiver unchanged; `new StockLevel(5, 6)` and
  `new Quantity(0)` throw naming expected and actual.
- Run the suite with `-ea` so the postcondition assert is live in CI.
- Also run with assertions disabled: null, negative/zero quantity and insufficient stock
  must still fail explicitly. Exercise `Integer.MAX_VALUE` stock: the availability check
  bounds `reserved + quantity` by `onHand`, preventing overflow on accepted requests.
- Race reservations against the real persistence mechanism and prove no oversell/lost update;
  unit tests of the value object cannot establish datastore atomicity.
- For the controlled-caller migration, check that reservation mutation uses the contract-owning
  operation and obsolete setters have no remaining supported uses. A published compatibility
  window may retain forwarding/deprecated entry points that still enforce the invariant;
  source search alone does not prove external consumers have migrated.
