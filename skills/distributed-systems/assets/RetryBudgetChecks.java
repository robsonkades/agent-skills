import java.util.HashSet;
import java.util.OptionalLong;
import java.util.Set;

/** Deterministic nanosecond arithmetic. Supply controlled jitter draws and timer readings. */
public final class RetryBudgetChecks {
    private record Deadline(long start, long budget) {
        Deadline {
            if (budget < 0) throw new IllegalArgumentException("negative budget");
        }

        // Elapsed interval must remain below 2^63 ns in one monotonic clock domain.
        long remaining(long now) {
            long elapsed = now - start;
            return elapsed < 0 || elapsed >= budget ? 0 : budget - elapsed;
        }
    }

    private static long window(long base, long cap, int index) {
        if (base <= 0 || cap <= 0 || index < 0) throw new IllegalArgumentException();
        if (index >= 63 || base > (cap >> index)) return cap;
        return base << index;
    }

    // The advice is a minimum. An empty result means stop, never shorten the advice.
    private static OptionalLong plan(long left, long reserve, long attempt, long minimum,
                                     long draw, long window) {
        if (reserve < 0 || attempt <= 0 || minimum < 0 || draw < 0 || draw >= window) {
            throw new IllegalArgumentException();
        }
        if (left <= reserve || left - reserve < attempt) return OptionalLong.empty();
        long slack = left - reserve - attempt;
        if (minimum > slack || draw > slack - minimum) return OptionalLong.empty();
        return OptionalLong.of(minimum + draw);
    }

    // One aggregate budget shared by several logical operations in the modeled interval.
    private static final class Credits {
        private int remaining;

        Credits(int remaining) {
            if (remaining < 0) throw new IllegalArgumentException();
            this.remaining = remaining;
        }

        synchronized boolean admit(long left, long reserve, long attempt, int attemptsUsed,
                                   int maxAttempts, boolean safe, boolean cancelled) {
            if (cancelled || !safe || attemptsUsed >= maxAttempts || remaining == 0
                    || reserve < 0 || attempt <= 0 || left <= reserve || left - reserve < attempt) {
                return false;
            }
            remaining--;
            return true;
        }
    }

    private static int checks;

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
        checks++;
    }

    public static void main(String[] args) {
        long ms = 1_000_000;
        long cap = 800 * ms;
        long width = window(100 * ms, cap, 0);
        check(width == 100 * ms && window(width, cap, 2) == 400 * ms, "exponential window");
        check(window(width, cap, 1000) == cap, "saturate before overflowing");
        Set<Long> unsafe = new HashSet<>();
        Set<Long> planned = new HashSet<>();
        for (long i = 0; i < 100; i++) {
            long draw = i * ms;
            unsafe.add(Math.max(1000 * ms, draw));
            long wait = plan(1400 * ms, 50 * ms, 250 * ms, 1000 * ms, draw, width)
                    .orElseThrow();
            check(wait == 1000 * ms + draw, "preserve minimum and spread the cohort");
            planned.add(wait);
        }
        check(unsafe.size() == 1 && planned.size() == 100, "detect synchronized retries");
        check(plan(100, 10, 40, 50, 0, 1).orElseThrow() == 50, "exact fit");
        check(plan(100, 10, 40, 50, 1, 2).isEmpty(), "jitter must fit too");
        check(plan(100, 10, 40, Long.MAX_VALUE, 1, 2).isEmpty(), "do not overflow advice");
        var deadline = new Deadline(Long.MAX_VALUE - 5, 100);
        check(deadline.remaining(Long.MIN_VALUE + 4) == 90, "monotonic counter wrap");
        check(deadline.remaining(Long.MAX_VALUE - 6) == 0, "regressing clock fails closed");
        var credits = new Credits(2);
        long left = deadline.remaining(deadline.start() + 50);
        check(!credits.admit(left, 10, 40, 1, 3, false, false), "unknown unsafe effect");
        check(!credits.admit(left, 10, 40, 1, 3, true, true), "cancelled during backoff");
        check(!credits.admit(deadline.remaining(deadline.start() + 51), 10, 40, 1, 3, true, false),
                "recheck after oversleep");
        check(!credits.admit(left, 10, 40, 3, 3, true, false), "total attempt cap");
        check(credits.admit(left, 10, 40, 1, 3, true, false), "first operation");
        check(credits.admit(left, 10, 40, 1, 3, true, false), "second operation");
        check(!credits.admit(left, 10, 40, 1, 3, true, false), "aggregate exhaustion");
        System.out.println("PASS: " + checks + " retry checks");
    }
}
