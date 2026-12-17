# Decimals, money and rounding

Java blocks are partial snippets using Java 17-compatible syntax. Supply `java.math`,
`java.util` and `java.util.stream.IntStream` imports and an enclosing class for the allocation
method; expression-only blocks are REPL illustrations. `Money` can compile as `Money.java`.

## Why `double` is disqualified, concretely

```java
System.out.println(0.1 + 0.2);              // 0.30000000000000004
System.out.println(1.03 - 0.42);            // 0.6100000000000001
System.out.println(4.35 * 100);             // 434.99999999999994  -> (long) gives 434
```

`double` stores a binary fraction; decimal fractions like 0.1 are periodic in binary and are
rounded to 53 significant bits. Each operation rounds again. The consequences in a financial
system are not "tiny errors": they are a reconciliation that does not balance, a total that
differs from the sum of the lines shown to the customer, or a changed rounding decision.
Bias depends on the operation and input distribution; binary representation alone does not
prove a statistical bias.

`float` has only 24 bits of significand precision. It can still be appropriate for explicitly
error-tolerant, memory/vector-bandwidth-sensitive domains (for example some media or ML data),
but not for exact financial conservation.

## The two defensible representations

| Representation                  | Good for                                                | Watch out for                                                                                   |
| ------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `BigDecimal` + `Currency`       | general money, tax, rates, anything with variable scale | scale/rounding on every division; equals vs compareTo; allocation on very hot paths             |
| integral minor units + currency | high-volume ledgers with a fixed domain scale           | non-2-decimal/custom units; overflow; scaling at every boundary; migrations when policy changes |

Carry currency with the value or enforce it through an explicit enclosing contract. A bare
amount passed between currencies without such a contract risks unit confusion. This example
assumes a ledger fixed at two decimal places, not a universal currency rule.

```java
public record Money(BigDecimal amount, Currency currency) {
    private static final int LEDGER_SCALE = 2; // example policy, not derived blindly from Currency

    public Money {
        Objects.requireNonNull(amount);
        Objects.requireNonNull(currency);
        amount = amount.setScale(LEDGER_SCALE, RoundingMode.UNNECESSARY);
    }                     // rejects value loss, not removable trailing zeros

    public Money plus(Money other) {
        requireSameCurrency(other);
        return new Money(amount.add(other.amount), currency);
    }

    /** Returns the share amount * rate; rate 0.19 means 19%, not rate 19. */
    public Money percentage(BigDecimal rate, RoundingMode mode) {
        return new Money(amount.multiply(rate).setScale(LEDGER_SCALE, mode), currency);
    }

    public int compareAmountTo(Money other) {
        requireSameCurrency(other);
        return amount.compareTo(other.amount);
    }

    private void requireSameCurrency(Money other) {
        Objects.requireNonNull(other, "other");
        if (!currency.equals(other.currency)) {
            throw new IllegalArgumentException("currency mismatch");
        }
    }
}
```

`compareAmountTo` deliberately compares only same-currency values. It is not a natural total
order over all money, so the type does not implement `Comparable`. For display sorting across
currencies, define an explicit comparator (for example currency code then amount), without
implying an economic exchange-rate comparison.

`percentage` returns the calculated share, not the original amount plus that share.
Its rate is a dimensionless fraction. If an external contract instead represents 19% as
the decimal `19`, convert it once at that boundary with `percentValue.movePointLeft(2)`;
do not convert an already fractional rate again or infer the unit from its magnitude.
The domain separately defines whether negative rates or rates above 100% are valid.

Points that generalise:

- **Normalize the scale in the constructor** when scale is part of the domain representation, so
  `equals` behaves as the value type intends. The scale must come from the product/ledger and may
  vary by instrument, operation or effective date; `Currency.getDefaultFractionDigits()` is only
  ISO metadata and returns `-1` for pseudocurrencies.
- **`RoundingMode.UNNECESSARY` at construction** turns "someone passed 10.005" into an
  exception rather than silent rounding. It accepts `10`, `10.0` and `10.000`, normalizing
  each exactly to `10.00`. It is not a validator for an input spelling with exactly two
  fractional digits or no exponent: enforce such a lexical contract on the original text
  before normalization when the API requires it.
- **Currency mismatch is a domain error**, checked in the type, not at each call site.
- **Every operation that can lose precision takes a rounding mode** — or the type fixes one and
  documents it.

## Rounding

`RoundingMode` has eight values. Common choices illustrate different policies:

- `HALF_UP` — nearest neighbour, with exact ties rounded away from zero; common in human-facing
  decimal rules, but not a universal invoicing default.
- `HALF_EVEN` (banker's rounding)—reduces systematic tie bias under suitable data distributions;
  required by some financial and statistical standards.
- `CEILING`/`FLOOR`/`UP`/`DOWN` are directional policies and can be exactly what tax, fee or risk
  rules require, especially for negative values. Their names are not interchangeable.
- `UNNECESSARY` — asserts no rounding is needed; throws otherwise. Excellent as a guard.

`setScale(2)` without a mode throws when rounding is required, which is a safe default only
if you intend the exactness assertion. `MathContext` controls significant-digit precision;
`setScale` controls decimal places. Scientific algorithms often emphasize the former and ledger
posting the latter, but a domain may legitimately need both at different, explicitly named stages.

### A rounding mode alone does not choose the quotient's scale

`divide(divisor, roundingMode)` uses the dividend's scale. Numerically equal operands can
therefore produce different quotient values, not just different trailing zeros:

```java
BigDecimal three = BigDecimal.valueOf(3);
BigDecimal coarse = new BigDecimal("2").divide(three, RoundingMode.HALF_UP);     // 1
BigDecimal finer = new BigDecimal("2.00").divide(three, RoundingMode.HALF_UP);   // 0.67
BigDecimal fixed = new BigDecimal("2").divide(three, 2, RoundingMode.HALF_UP);   // 0.67
```

`coarse.setScale(2, RoundingMode.HALF_UP)` yields `1.00`; it cannot restore the lost fraction.
Inspect callers and constructors: a proven fixed-scale input invariant may already make the
two-argument overload correct. If the quotient contract specifies a result scale independent of
input representation, apply that scale at division. Do not round the input first merely to force
the desired result scale; that can change a permitted operand's value.

Check equal values written with different trailing zeros or exponents, and the actual values
after any factory, parser or `stripTrailingZeros()` call. A negative scale can round to tens or
hundreds: `new BigDecimal("2E+2").divide(three, RoundingMode.HALF_UP)` is `1E+2`.
Keep input-scale rounding when it is an intentional contract. Also retain required staged
rounding; moving all rounding to the end is a policy change, not a universally safe correction.

## Splitting and allocating

The classic bug: dividing a total into parts and having them not sum back.

```java
// Wrong: three rounded payments of 33.33 leave a cent unallocated from 100.00
BigDecimal each = amount.divide(BigDecimal.valueOf(3), LEDGER_SCALE, HALF_UP);

// Right: allocate integral minor units with an explicit, deterministic remainder rule
static List<BigInteger> allocateMinorUnits(BigInteger totalUnits, int parts) {
    if (parts <= 0) throw new IllegalArgumentException("parts must be positive");
    BigInteger[] qr = totalUnits.divideAndRemainder(BigInteger.valueOf(parts));
    int extras = qr[1].abs().intValueExact(); // remainder magnitude is less than parts
    BigInteger adjustment = BigInteger.valueOf(qr[1].signum());
    return IntStream.range(0, parts)
        .mapToObj(i -> qr[0].add(i < extras ? adjustment : BigInteger.ZERO))
        .toList();
}
```

When parts must conserve a total, state the weights and residual-unit policy; an exact equal
split may need no remainder handling. The shown routine is for equal-weight shares, not a weighted
tax or discount policy. Test that the parts sum exactly to the whole and match their recipients.
This routine assigns extra units, with the total's sign, to the first `extras` positions;
recipient order must therefore be stable. Bound `parts` and input precision at untrusted
boundaries to avoid materializing an attacker-sized result. A conservation check should include
zero, negative totals, fewer units than recipients and an invalid nonpositive part count.

## Comparison and collections

```java
new BigDecimal("1.0").equals(new BigDecimal("1.00"));      // false — scale differs
new BigDecimal("1.0").compareTo(new BigDecimal("1.00"));   // 0     — numerically equal
```

- Use `compareTo(...) == 0` for numeric equality; use `equals` when representation/scale is
  intentionally part of identity. Encode that choice in a domain type rather than alternating
  conventions at call sites.
- `BigDecimal` in a `HashSet`/`HashMap` key position obeys `equals`, so `1.0` and `1.00` are
  two entries; with natural ordering in a `TreeSet`/`TreeMap` they are one. Inspect an explicit
  comparator separately. Normalize only when that matches the required identity; an adequate
  canonical key or deliberately scale-sensitive representation need not change.
- `stripTrailingZeros()` can canonicalize numerically equal cohorts, but it may produce a negative
  scale and scientific notation (`new BigDecimal("600").stripTrailingZeros().toString()` is
  `6E+2`). It is therefore not a fixed-scale money policy. `toPlainString()` avoids exponent
  notation, but an API still needs an explicit lexical scale/trailing-zero contract.

## Crossing boundaries

**Database.** Use `DECIMAL(p, s)` / `NUMERIC(p, s)` for decimal amounts, or a suitably ranged
integral column for an explicit minor-unit contract; neither requires replacing the other when
the existing design is adequate. Avoid binary floating columns for exact money. Make the Java policy compatible with the column
scale and verify the driver/database rounding-or-rejection mode—a mismatch need not fail loudly.
Choose database versus application aggregation from the required snapshot, transferred rows and
actual query cost; database `SUM` precision/range rules depend on the engine and operand type.

For an exact `long` minor-unit boundary, apply the declared scale and use
`amount.movePointRight(domainScale).longValueExact()` when no rounding is allowed. `longValue()`
can discard fractional digits and high-order bits; exact conversion rejects fractional or
out-of-range results. Bound input scale/precision before arithmetic or rendering untrusted values.

**JSON and APIs.** JavaScript's ordinary `JSON.parse` produces Number values: the stored binary
value of `19.99` is approximate even if its ordinary rendering still prints `19.99`.
Integers outside the safe range cannot all be distinguished (for example `9007199254740993`
becomes `9007199254740992`). For consumers using binary Numbers, preserve exact amounts with
strings (`"19.99"`) or an object `{"amount": "19.99", "currency": "BRL"}`. Retain an adequate
verified lossless numeric contract; changing public encoding requires compatibility planning.
Configure the mapper accordingly (Jackson:
bind directly to `BigDecimal`; `USE_BIG_DECIMAL_FOR_FLOATS` affects untyped `Object`/`Number`/map
content rather than typed `BigDecimal` properties). A decimal token can be parsed without binary
loss, but lexical scale and trailing-zero preservation are separate contract choices. Document
the representation in the contract—distributed-systems (RPC and API contracts).

**Aggregation across services.** Exact decimal addition is associative; intermediate rounding
can make results depend on grouping. If each service rounds its own subtotal, the total can depend
on how work is partitioned. Decide where rounding happens — once, at the end, or per line with a documented rule
— and make it part of the contract, not an emergent property of how many shards processed the
batch. distributed-systems (Aggregation and barriers) covers the general problem.

## Performance, in proportion

`BigDecimal` is immutable and commonly stores either a compact `long` or a `BigInteger`; many
operations produce new values, though constants/reuse and JIT optimization affect actual
allocation. For ordinary request-scoped business logic this is often negligible, but only a
profile establishes that. It becomes relevant in tight loops over large datasets
(risk engines, batch revaluation). `long` minor units are a candidate only when scale and
intermediate/result range fit; rates and products can overflow even when final amounts fit.
Keep exact decimal or arbitrary-precision arithmetic where necessary. Measure before switching: jvm-memory-gc (Allocation profiling) shows whether
`BigDecimal` is actually on the hot path, and java-performance (JMH) is how to compare the two
representations honestly.

## Authoritative references

- [Comparable total-order contract, Java 17](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/lang/Comparable.html)
- [BigDecimal API, Java SE 17](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/math/BigDecimal.html)
  specifies the distinct scale contracts of the `divide` overloads and scale-changing operations.
- [RoundingMode API, Java SE 17](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/math/RoundingMode.html)
- [Currency API, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/Currency.html)
- [RFC 8259: JSON number interoperability](https://www.rfc-editor.org/rfc/rfc8259#section-6)
