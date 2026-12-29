# Java Code Craft — test conventions

## 1. Structure and readability

- For [JUnit Jupiter](https://docs.junit.org/current/writing-tests/test-classes-and-methods.html)
  use a package-private `final` test class and package-private
  test methods. Preserve required visibility, inheritance and discovery conventions.
  Verify discovery in the owning module.
- Give the Jupiter class and each test a plain-language `@DisplayName`. Keep method
  names short and specific. Make individual
  parameterized cases distinguishable in a failure report.
- Separate Arrange, Act and Assert with a blank line. Omit phase comments.
  For exception assertions, arrange inputs first and wrap only the action.
  Inline obvious expected values. Name a value when it clarifies a unit or rule.

## 2. Isolation and evidence

- Use real domain objects, `Clock.fixed(...)` and deterministic IDs. Prefer a small
  per-test fake for stateful external behavior. Reserve Mockito for a boundary whose
  behavior the test must control or observe.
- Use AssertJ's `assertThat` and `assertThatThrownBy` where supported by the project.
  Otherwise keep the existing assertion library. Preserve the test engine and dependencies.
- Verify outcomes and contractual effects. For asynchronous work, establish completion
  before asserting absence.

## 3. Catch a write before rejection

Suppose `SubmitOrder` takes a clock and a synchronous `Consumer<Order>` for saves.
The order expires at the exact cutoff. With Jupiter and AssertJ, exercise the real
operation and record the writes.

```java
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Order submission")
final class SubmitOrderTest {
    @Test
    @DisplayName("An order at its expiry instant is rejected without saving it")
    void shouldRejectExpiredOrder() {
        final var cutoff = Instant.parse("2026-01-01T00:00:00Z");
        final var clock = Clock.fixed(cutoff, ZoneOffset.UTC);
        final var saved = new ArrayList<Order>();
        final var submit = new SubmitOrder(clock, saved::add);
        final var order = new Order("A7", cutoff);

        assertThatThrownBy(() -> submit.execute(order))
                .isInstanceOf(ExpiredOrderException.class);

        assertThat(saved).isEmpty();
    }
}
```

Pair this with a valid order just before expiry and require exactly one save of that
order. Challenge the rejection case with a save followed by the expected exception.
The test must fail on the write and survive a harmless private method extraction.
