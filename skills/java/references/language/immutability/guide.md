# Own the state behind a value

Read for records, collection snapshots, mutable components, aliases and publication.
Identify all writers, including previous owners and callers of generated accessors.
Decide whether the contract requires a snapshot, live view, transfer or borrowed access.

## Select the representation

- Prefer a record for transparent values. Require non-null references in its compact
  constructor. Rebind the constructor parameter to the validated representation.
  NEVER assign component fields manually in a compact constructor.
- Use `List.copyOf` for a shallow, unmodifiable, null-rejecting snapshot. For a
  null-tolerant snapshot wrap a private copy with `Collections.unmodifiableList`.
  Wrapping the caller's list still exposes subsequent changes. Preserve ordering,
  comparators and duplicate semantics when choosing a set or map representation.
- For mutable elements, copy the required state or require a documented exclusive
  transfer. Copy under the producer's synchronization contract. Copying a concurrently
  changing object graph cannot produce a reliable snapshot by itself.
- For array content values, copy both ingress and egress and implement matching content
  equality and hashing. A cloned accessor plus generated array identity equality breaks
  record reconstruction. Redact sensitive content from diagnostics.

```java
// Java 17, imports java.util.Arrays and java.util.Objects
record BinaryKey(byte[] bytes) {
    BinaryKey { bytes = Objects.requireNonNull(bytes, "bytes").clone(); }
    @Override public byte[] bytes() { return bytes.clone(); }
    @Override public boolean equals(Object other) {
        return other instanceof BinaryKey key && Arrays.equals(bytes, key.bytes);
    }
    @Override public int hashCode() { return Arrays.hashCode(bytes); }
    @Override public String toString() { return "BinaryKey[redacted]"; }
}
```

A read-only buffer can still share mutable backing storage and its position can change.
Do not use it as a stable content key without defining the byte range and owning it.

## Verify

Construct from mutable input, store as a key, mutate input and accessor results, then
retrieve with a separately constructed equal key. Reconstruct from all accessors and
assert equality. Check null acceptance and retained ordering. Cross-thread use requires
a publication argument. Measure copy count, sizes and retained memory before adding
a cache or weakening isolation.
