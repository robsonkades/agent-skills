# Equality, order and diagnostics

Read before changing equality, hashing, ordering, map keys, copying or rendering.
Inspect the actual consumer. A hash map, identity map and sorted map can use different
notions of the same key. Determine which state stays stable throughout its residence.

## Decide and enforce

- Prefer record-generated methods for transparent component equality. Check arrays,
  mutable references, decimal scale, signed zeros and NaNs. For custom equality override
  `public boolean equals(Object)` with `@Override` and derive `hashCode` from stable,
  equality-relevant state. A typed overload alone fails through collections.
- Preserve a published typed overload only by delegating it to `equals((Object) other)`
  when both must implement the same relation. Verify both calls. Do not depend on
  generated hash values remaining stable across processes.
- Never base a resident key's hash on an identifier assigned later. Test subclasses
  and proxies through the actual lifecycle. For identity semantics avoid automatic
  record conversion. Prefer explicit copy constructors or factories to new `Cloneable`
  APIs. Array cloning remains shallow for reference elements.
- Use `Integer.compare`, `Long.compare`, `Double.compare` or comparator factories.
  BAN subtraction and narrowing as comparison. Apply reversal to the intended key only.
  Natural ordering rejects a null peer. Specify nullable component order separately.
  A comparator returning zero can collapse unequal elements in a sorted collection.
  Add a stable tie-breaker for repeatable pagination.
- Generated `toString()` can disclose every component. Exclude secrets, arbitrary input,
  recursive relationships and expensive lazy loads. Never parse diagnostic text as a
  protocol. Avoid speculative hash caching or claims about varargs allocation.

## Verify

Use distinct equal values and an unequal value. Check reflexivity, symmetry,
transitivity, null rejection, equal hashes, lookup after attempted mutation and
reconstruction. For comparators exercise extreme values, reversed pairs, triples,
ties and nullable fields. Include a synthetic newline and secret in diagnostic tests.

For a standalone reproduction of array reconstruction, overloaded equality, ordering,
floating-point or redaction failures, MUST inspect and run the
[contract probe](../../scripts/ObjectContractCheck.java) with a compatible JDK.
From the skill root use a fresh external output directory.

```text
javac --release 16 -proc:none -d OUT scripts/ObjectContractCheck.java
java -cp OUT ObjectContractCheck
```

Replace `OUT` with that directory. Require five passing groups and the final summary.
Keep negative controls intact. If unavailable report the gap. Run the same failing
operation against the actual consumer separately.
