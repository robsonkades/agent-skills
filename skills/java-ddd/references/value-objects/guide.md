# Make invalid values unrepresentable

For each type, write two independently built equal examples, a distinct example
and an invalid input. Name the equality components, permitted normalization and
owner of mutable data before selecting a representation.

| Situation                                                 | Use                                                              | Reject                                                     |
| --------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| Value, typed ID, command or event with component equality | Record with a compact constructor for required checks and copies | Empty base classes, redundant `of` or `with` methods       |
| Mutable entity with stable identity                       | Encapsulated class with explicit identity semantics              | Record equality over mutable business state                |
| Multiple closed outcomes with different payloads          | Sealed interface and record variants                             | Nullable result plus mutually inconsistent flags           |
| Only constant status labels differ                        | Enum                                                             | A hierarchy with one empty class per label                 |
| Arrays or equality excluding fields                       | Deliberate equality and hashing, with copies where needed        | Assuming generated record equality compares array contents |

## Constructor and ownership checks

```java
public record DeliveryWindow(Instant start, Instant end) {
    public DeliveryWindow {
        Objects.requireNonNull(start);
        Objects.requireNonNull(end);
        if (!start.isBefore(end)) throw new IllegalArgumentException("empty or reversed window");
    }

    public boolean contains(Instant time) {
        return !time.isBefore(start) && time.isBefore(end);
    }
}
```

This example assumes a nonempty half-open window. Test both endpoints. Derive
inclusivity from the actual contract. Supply `java.time.Instant` and
`java.util.Objects` in the owning package.

- Wrap identifiers by role when confusing two IDs would compile. Preserve tenant,
  issuer, leading zeros and case unless the contract authorizes normalization.
  Never parse a stored key as a UUID based only on the generator.
- In a compact constructor assign `items = List.copyOf(items)` for an immutable
  list of immutable non-null elements. A read-only view leaves input aliases live.
  Preserve order, duplicate and null semantics deliberately.
- Clone a `byte[]` on input and output. If content defines equality, pair
  `Arrays.equals` with `Arrays.hashCode` or use an immutable value type.
- For decimal values, decide whether scale participates in equality. Specify
  currency, rounding mode and when rounding occurs before introducing normalization.

Verify independent equal values work as map keys. Mutate both the original input
and a returned mutable value. Assert the model and its hash remain stable.
If equality omits status or identity, check those fields directly after transitions.
