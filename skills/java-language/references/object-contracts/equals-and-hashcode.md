# equals and hashCode

## The contract, as five checkable properties

For non-null `x`, `y`, `z`:

| Property     | Statement                                                            | How it usually breaks                                                              |
| ------------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Reflexive    | `x.equals(x)`                                                        | comparing a field with `!=` on `NaN`; an entity whose id is null on both sides     |
| Symmetric    | `x.equals(y)` iff `y.equals(x)`                                      | a subclass or a "compatible type" clause that accepts a type not accepting it back |
| Transitive   | `x.equals(y)` and `y.equals(z)` implies `x.equals(z)`                | a subclass adding a component and comparing "the parts we share"                   |
| Consistent   | repeated calls return the same result while nothing relevant changes | equals reading a mutable field, the clock, or a lazily loaded association          |
| Null-hostile | `x.equals(null)` is `false`, never an exception                      | casting before the null check                                                      |

And the linked obligation: **equal objects must have equal hash codes**. Unequal objects
_may_ share one — that is a collision, not a defect.

The compiler does not verify these algebraic properties. The
"consistent" property is conditional on equality-relevant state remaining unchanged. Mutable
equality is not inherently illegal, but changing that state during hash-collection membership
can break lookup; no particular failure is guaranteed.

## Verify the method and the consumer's equality relation

`equals(MyType)` overloads the name; it does not override `equals(Object)`. A direct call with
two `MyType` variables can report value equality while `Objects.equals`, an `Object`-typed
call and `HashMap` lookup still use inherited reference equality. Equal hash codes cannot
repair that mismatch. Use `@Override` on the intended `public boolean equals(Object)` and
exercise that signature and the actual collection operation, not only typed calls.

Before replacing an accidental overload, inspect published consumers. Removing `equals(MyType)`
can break a client already compiled against that descriptor even when its source recompiles
successfully against `equals(Object)`. If binary compatibility is required, retain the typed
method as a delegating overload (cast its argument to `Object` when delegating to avoid recursion),
and run the old client without recompiling it. Otherwise replace the accidental overload when
the consumer contract permits it. Both call paths must implement the intended equality relation.

Follow the collection's factory or wrapper to its actual relation before blaming the key.
`IdentityHashMap` deliberately compares keys and values by `==`, ignoring overridden equality
and hashing; it can correctly keep distinct but value-equal nodes separate in a graph traversal.
Changing the key methods will not turn it into a value-keyed map. Preserve identity semantics
when required, or change the collection choice when consumers require value lookup. Sorted-key
relations belong to the ordering reference; a variable declared as `Map` does not settle this.

## The canonical implementation

Partial Java 16+ sketch: provide a constructor that rejects null `iban`/`country`, the
`Country` enum and `java.util.Objects` import. Other snippets likewise omit enclosing
declarations/imports; they are not a standalone test suite.

```java
public final class AccountNumber {
    private final String iban;
    private final Country country;

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;                       // cheap identity short-circuit
        if (!(o instanceof AccountNumber other)) return false;   // handles null and type in one test
        return iban.equals(other.iban) && country == other.country;
    }

    @Override
    public int hashCode() {
        return Objects.hash(iban, country);               // same fields, same order, nothing else
    }
}
```

Details that matter:

- `instanceof` with a pattern variable replaces the null check, the type check and the cast.
  An explicit `o == null` guard before it is redundant, not unreachable code.
- Derive `hashCode` from equality-relevant, stable state. Omitting an equality field is legal but
  may weaken distribution. Adding state that can differ between equal objects violates the
  contract; derived state is safe only when equal objects are guaranteed to derive the same value.
- `Objects.hash(...)` uses a varargs array and boxes primitive arguments; these reference
  arguments need no boxing. Allocation may be optimized away. On a measured hash-heavy path, consider
  `31 * (31 * iban.hashCode() + country.hashCode())` or cache the result. Do not do it on
  speculation — jvm-memory-gc (Allocation profiling) is how you find out whether it matters.
- Order comparisons cheapest-first and most-discriminating-first when fields differ in cost:
  an `int` before a `String`, a locally held field before one that dereferences.

## Records write both, correctly, with two edges

A record's generated `equals` compares every component — primitives by value, references by
`Objects.equals`, and `float`/`double` as by `Float.compare`/`Double.compare`. Two
consequences that differ from hand-written `==` comparisons:

```java
record Measurement(double value) { }
new Measurement(Double.NaN).equals(new Measurement(Double.NaN));   // true  (== would be false)
new Measurement(0.0).equals(new Measurement(-0.0));                // false (== would be true)
```

The genuine trap is an array component:

```java
record Payload(byte[] bytes) { }                 // equals compares array identity
new Payload(new byte[]{1}).equals(new Payload(new byte[]{1}));   // false
```

For immutable content-value semantics, use a suitable byte-sequence value type or override both
methods with `Arrays.equals`/`Arrays.hashCode` and copy the array in the constructor and accessor.
Copying alone retains array-identity equality and breaks the record reconstruction requirement
`r.equals(new R(r.component1(), ...))`. Test that reconstruction explicitly. When custom content
equality makes separate arrays equal, also provide compatible diagnostic text: equal records must
produce equal strings, subject to the Record API's equal-component exception; array identity text
does not express the custom content equality. A redacted constant can satisfy disclosure needs.

Deliberate array identity can be a valid key contract and does not promise immutable contents.
Do not replace a public binary API with `List<Byte>` without a consumer/compatibility reason.
`ByteBuffer` equality depends on remaining elements/position, so it is not a drop-in immutable
value. See [immutability](../immutability/guide.md) for ownership and defensive-copy details.

`Objects.hash` is not a deep-hashing helper. A `byte[]` passed to `Objects.hash(bytes)` is one
varargs element, so its identity hash contributes; the same is true in `Objects.hash(label, bytes)`.
A `String[]` passed directly can instead serve as the varargs array, hashing its elements.
Do not infer array-content semantics from the method name or from the reference-array case.
For a content-equal binary component, combine `Arrays.hashCode(bytes)` with the other equality
fields; use matching deep equality/hashing for nested arrays. `Objects.hashCode(bytes)` also
delegates to the array's identity hash. Test equal contents in distinct arrays through map/set
lookup; do not require unequal arrays to have unequal hashes, since collisions are allowed.

## Inheritance: the part with no free answer

There is no way to add a value-carrying component in a subclass and keep symmetry and
transitivity with the superclass. The two defensible positions:

1. **`instanceof` plus a `final` class**, or a hierarchy with final equality/hash methods and
   an explicit shared identity contract. Merely adding no subclass fields does not prevent an
   override from disagreeing. Final value classes are the simplest default and the reason
   records are `final`.
2. **`getClass()` equality.** Can preserve symmetry/transitivity when implemented consistently;
   whether it violates substitutability depends on the supertype's promised equality:
   an instance of a subclass is never equal to an instance of the superclass, even when the
   subclass adds nothing. For entities, inspect the actual representation: an entity and its
   subclass proxy have different runtime classes; other enhancement/identity contracts differ.

The trap is the third option that looks like a compromise: `instanceof` in a non-final class,
with the subclass overriding `equals` to also compare its own field. Then
`sub.equals(base)` is `false` while `base.equals(sub)` is `true`, and a `HashSet` containing
both behaves differently depending on insertion order. When a subtype genuinely needs extra
value state, use composition — hold the base value as a component — rather than extending;
[composition over inheritance](../composition-over-inheritance/guide.md) covers the wider decision.

## Entities, ORMs and proxies

Entity equality has no provider-neutral one-line recipe. Three properties collide: generated ids
may be unavailable until insert, the same row can have different Java representatives across
contexts, and providers may use subclass or interface proxies. Decide from the actual lifecycle:

| Situation                                           | Defensible equality choice                                      | Main risk                                                             |
| --------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------- |
| instances never compared across persistence context | reference equality (`Object`)                                   | detached instances of the same row compare unequal                    |
| immutable, unique business key exists               | business-key equality                                           | key must never change; DB collation/equality must match Java          |
| application-assigned id exists at construction      | id equality                                                     | generation/collision policy and unsaved sentinel must be explicit     |
| provider/database-generated id                      | non-null id equality plus stable hash and proxy-aware type rule | transient objects, hash transitions and provider-specific proxy types |

For a generated id, `a == b` may short-circuit, but two distinct transient objects with null ids
must not compare equal. Once an id exists, equality may use it; `hashCode` must not change while an
object is held in a hash collection, so hashing directly on a late-assigned id is unsafe. A stable
class-level hash is one trade-off, but it deliberately creates collisions and its “class” must be
the same effective persistent type for proxy and implementation instances.

Type checks are not interchangeable:

- `getClass()` preserves strict type equality but sees a subclass proxy as another class.
- broad `instanceof` tolerates subclass proxies but can collapse distinct entity subtypes and can
  reintroduce symmetry problems in inheritance hierarchies.
- Hibernate/provider helpers can obtain an effective persistent class, but some operations may
  initialize a proxy or couple the domain model to the provider. Jakarta Persistence 3.2 exposes
  `PersistenceUnitUtil.getClass(Object)` for its open-context contract; it may load the entity.
  Do not use that API on an earlier Persistence baseline; test loading/error behaviour in context.

Do not traverse lazy associations in equality, hashing or diagnostics. Whether direct field or
accessor access initializes/observes proxy state depends on access strategy and provider
enhancement, so verify generated SQL and proxy/unproxied symmetry rather than relying on folklore.
Test at least: two transient objects, same row in separate contexts, proxy versus initialized
entity in both call directions, detach/merge, id assignment, and membership before/after persist.

See the structural mapping and repository guides in `enterprise-application-architecture`.
Define entity equality by identity and lifecycle. Comparing every mapped column can change
the result after an update.

## What hash values are, and are not, stable across

The within-run column assumes equality-relevant state remains unchanged; mutable record components
can change their hashes. Cross-process use also needs a specified encoding and collision policy:
a digest is not an automatic guarantee of unique business identity. The table is not a ban on
a suitable existing protocol that explicitly fixes a reproducible algorithm and its limitations.

| Source                                            | Stable within one JVM run | Stable across runs / JVMs             | Safe to persist or shard on                |
| ------------------------------------------------- | ------------------------- | ------------------------------------- | ------------------------------------------ |
| `Object.hashCode` (identity)                      | yes                       | **no**                                | no                                         |
| `enum.hashCode` (identity-based)                  | yes                       | **no**                                | no                                         |
| `String.hashCode`                                 | yes                       | yes — the algorithm is specified      | only for reproducibility, not distribution |
| A record's generated `hashCode`                   | yes                       | **no** — the algorithm is unspecified | no                                         |
| `Objects.hash(...)` over fields                   | yes                       | depends entirely on the components    | no                                         |
| `MessageDigest` (SHA-256) of a canonical encoding | yes                       | yes                                   | yes                                        |

The failure this table prevents: a "partition = `key.hashCode() % partitions`" that works
until an enum or a record with an enum component enters the key, at which point two replicas
compute different partitions for the same key and ordering guarantees evaporate. Cross-process
routing needs an explicit, specified hash — see distributed-systems (Consistent hashing) and
distributed-systems (Message ordering). Deduplication keys need the same discipline; idempotency
covers the storage side.

## Testing these by property

One hand-written assertion per method proves almost nothing. What is worth writing:

- **Reflexive/symmetric/transitive/consistent over generated instances.** A property-based
  test (jqwik, or a hand-rolled loop over a small set of instances including "equal but not
  identical" pairs) catches the subclass and float cases that examples miss.
- **The hash obligation:** for every pair where `a.equals(b)`, assert
  `a.hashCode() == b.hashCode()`.
- **Round-trip through a collection:** `set.add(a); assertTrue(set.contains(b))` for equal
  instances. Mutate fields explicitly excluded from identity and verify membership remains
  stable. For an equality-relevant mutable field, prohibit mutation while stored or remove
  before mutation and reinsert; do not require unspecified broken-key behavior to fail reliably.
- **For entities:** add to a `HashSet` before persist, flush, and assert the set still
  contains it; compare proxy/unproxied and cross-context representations in both directions.

Do not use a reflective equals/hashCode helper (`EqualsBuilder.reflectionEquals`,
`HashCodeBuilder.reflectionHashCode`) in production code. It silently picks up every field
added later — including caches, back-references, and the lazy association that turns
`equals` into a query.

## Authoritative references

- [Object contract, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/Object.html)
- [Method overriding and overloading, JLS 25 §8.4.8–9](https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html#jls-8.4.8)
- [Compile-time method selection, JLS 25 §15.12](https://docs.oracle.com/javase/specs/jls/se25/html/jls-15.html#jls-15.12)
- [Method removal and binary compatibility, JLS 25 §13.4.12](https://docs.oracle.com/javase/specs/jls/se25/html/jls-13.html#jls-13.4.12)
- [IdentityHashMap reference equality, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/IdentityHashMap.html)
- [Record contract, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/Record.html)
- [Objects.hash and hashCode, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/Objects.html)
- [Array content equality and hashing, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/Arrays.html)
- [Jakarta Persistence 3.2 specification](https://jakarta.ee/specifications/persistence/3.2/jakarta-persistence-spec-3.2.html)
- [Hibernate ORM 7 User Guide: implementing equals/hashCode](https://docs.jboss.org/hibernate/orm/7.0/userguide/html_single/Hibernate_User_Guide.html#mapping-model-pojo-equalshashcode)
