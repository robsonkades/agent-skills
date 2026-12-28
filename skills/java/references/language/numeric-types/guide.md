# Numeric representation and cost

Read for monetary or measured values, arithmetic, conversions, boxed keys or hot
accumulators. Record units, valid range, scale, precision, rounding point, equality,
failure policy and storage representation before changing the type.

## Prevent silent loss

- Use integral minor units with checked arithmetic for fixed-scale exact quantities
  when range permits. Use `BigDecimal` for decimal arithmetic requiring explicit scale
  or rounding. Construct from authoritative decimal text or exact units. BAN
  `new BigDecimal(double)` for decimal business inputs. A later conversion cannot
  recover digits already lost.
- Widen before an operation. `(long) (count * size)` overflows as an `int` first.
  Use `Math.multiplyExact((long) count, size)` when overflow must fail. Use checked
  addition and narrowing where required. Confirm integer truncation, negative remainder,
  zero divisors and the minimum value before taking absolute values.
- Validate finite, integral and range constraints before a floating-to-integral cast.
  For exact conversion from `double` to `long` require `Double.isFinite(x)`,
  `x == Math.rint(x)`, `x >= -0x1.0p63` and `x < 0x1.0p63`. Comparing to a promoted
  `Long.MAX_VALUE` accepts the rounded upper boundary.
- Keep stable rates as named immutable constants, e.g.
  `private static final BigDecimal RATE = new BigDecimal("0.011");`.
  Round at the specified business step. Use `UNNECESSARY` to reject precision loss.
  Never force two decimal places across currencies without a policy.
- Decide if `1.0` and `1.00` are the same key. `BigDecimal.equals` includes scale,
  `compareTo` ignores it. Normalize once where appropriate. A zero identity in a
  reduction can change negative scale. Check both hash and sorted consumers.
- For equal-weight allocations divide integral units with remainder. Assign residual
  units in a defined order with the total's sign and verify conservation.
- Use primitive counters and accumulators when null is invalid. Avoid wrapper identity,
  incidental unboxing, repeated boxing and boxed comparisons in hot paths.

## Verify

Test extremes, one beyond each bound, negative amounts, zero, ties, non-terminating
division and non-finite inputs where relevant. Compare rounded totals, allocated sums,
storage round trips and scale-sensitive equality. Profile real input sizes before
claiming a faster representation.
