# If you must implement Serializable

Java blocks are partial sketches with omitted constructors, model declarations, imports and
enclosing classes. Import the used `java.io`/`java.util` types and use target-compatible
features (`@Serial` 14+, records 16+). Do not treat these as compiled or security-tested code.

## What you are signing up for

Adding `implements Serializable` to a class:

- **Publishes the private representation under the default form.** Field names, types and the
  class hierarchy become part of the compatibility contract. With a retained UID, renaming a
  field can discard its old value and default the new field rather than reject the stream.
  Successful deserialization therefore does not establish semantic compatibility.
- **Adds another construction path.** For an ordinary serializable class, its constructors and
  field initializers do not run; the accessible no-arg constructor of the first non-serializable
  superclass does. Stream state then populates fields. Records and `Externalizable` follow
  different construction rules.
- **Increases the testing burden.** Round-trip and cross-version tests become part of the class's
  obligations, and they are the tests most likely to be missing.
- **Constrains subclasses**, which inherit the serializability and the obligations.

None of that is worth paying for convenience. Legitimate reasons: a framework requires it
(session replication, some caches, some remoting), or the type is a long-lived value published
in an API where clients already depend on the form.

## serialVersionUID

```java
@Serial
private static final long serialVersionUID = 1L;
```

Declare it on ordinary `Serializable` classes and mark it `@Serial`. Without it, the JVM computes
a value from specified class details, and seemingly unrelated source/compiler changes can produce
`InvalidClassException` on old data. Enums have a fixed UID of `0L` and ignore declarations;
records default to `0L` and waive UID matching, so UID is not their evolution guard.

Keep the value stable while the serialized form stays compatible; change it deliberately only
when you intend to break compatibility with the old form.

## Choosing the serialized form

Use the **default form** when the physical layout genuinely is the logical content — a small
value object with primitive and immutable fields is the good case:

```java
public final class Name implements Serializable {
    private static final long serialVersionUID = 1L;
    private final String first;   // logical content, one-to-one with the fields
    private final String last;
}
```

Use a **custom form** when it is not. The classic example is a linked structure, where the
default form serialises the entire node graph — recursing once per node, so a long list
overflows the stack — and pins the implementation to a linked representation forever:

```java
public final class StringList implements Serializable {
    private static final long serialVersionUID = 1L;
    private transient int size;               // transient: not part of the logical content
    private transient Entry head;             // transient: the representation, not the content

    private void writeObject(ObjectOutputStream s) throws IOException {
        s.defaultWriteObject();               // this form retains the default-field slot
        s.writeInt(size);
        for (Entry e = head; e != null; e = e.next) s.writeObject(e.data);
    }

    private void readObject(ObjectInputStream s) throws IOException, ClassNotFoundException {
        s.defaultReadObject();                // matches this form's defaultWriteObject
        int n = s.readInt();
        if (n < 0 || n > MAX_ENTRIES) throw new InvalidObjectException("bad size: " + n);
        for (int i = 0; i < n; i++) add((String) s.readObject());
    }
}
```

Rules encoded there: mark representation-only fields `transient`; this design calls
`defaultWriteObject`/`defaultReadObject` symmetrically so a later non-transient field can be added;
write logical content explicitly; and validate counts before allocating or looping. A fully
customized field layout can use `putFields`/`writeFields` and `readFields` instead. Preserve the
default-field protocol before optional data, even when there are no persistent fields: omitting
it can leave deserialization undefined when the defining class cannot be resolved. See the
[serialization output contract](https://docs.oracle.com/en/java/javase/25/docs/specs/serialization/output.html#the-writeobject-method)
and [matching input contract](https://docs.oracle.com/en/java/javase/25/docs/specs/serialization/input.html#the-readobject-method).

## readObject is hostile-input territory

Two attacks against a class whose `readObject` is careless:

**1. Invariant bypass.** A stream can be hand-crafted with field values no constructor would
accept — a negative balance, an end date before the start date, a null in a `@NonNull` field.
`readObject` must repeat the constructor's validation.

**2. Stolen internal references.** A stream can be extended with extra bytes that add a
reference to an object inside the deserialized graph. The attacker then holds a live reference
to a "private" mutable component and can mutate it after deserialization.

```java
private void readObject(ObjectInputStream s) throws IOException, ClassNotFoundException {
    s.defaultReadObject();
    if (start == null || end == null) throw new InvalidObjectException("null endpoint");
    // 1. Defensively copy every mutable component BEFORE validating
    start = new Date(start.getTime());
    end   = new Date(end.getTime());
    // 2. Validate the copies — validating the originals proves nothing about what we keep
    if (start.compareTo(end) > 0) throw new InvalidObjectException("start after end");
}
```

Null/type checks needed to make a copy come first; then copy mutable values and validate only what
will be retained. Prefer immutable scalar encodings and exact-class filters where a mutable type
can be subclassed, because a copying accessor may itself dispatch. A `final` field cannot be
reassigned this way, which is one more reason the serialization proxy below is preferable for
anything with real invariants.

Also: `readObject` must not invoke any overridable method of the class — the override would run
against a partially deserialized object, the same hazard as calling one from a constructor
([object construction](../object-construction/guide.md)).

Implement `readObjectNoData` when a serializable superclass must establish invariants but an old
or tampered stream contains no data for it; this does not detect an individual missing field.
Cross-object validation registered through
`ObjectInputValidation` runs after graph restoration and can check graph invariants, but it cannot
undo hooks that already executed and is not a hostile-input defense.

### Missing field versus legitimate default

Ordinary serializable classes also receive Java defaults for fields missing from the stream.
If absence violates the message contract but an explicit zero/null is valid, value validation
alone cannot distinguish them. In `readObject`, use `readFields()` and
[`GetField.defaulted`](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/io/ObjectInputStream.GetField.html#defaulted(java.lang.String)>)
to test presence. This replaces `defaultReadObject`; do not call both. Restore each retained
field explicitly, then apply its validation/copying rules.

For a class whose only serialized field is a non-final `int maxRetries`, with a constructor
contract allowing zero through ten retries and requiring the field on the wire:

```java
private void readObject(ObjectInputStream s) throws IOException, ClassNotFoundException {
    ObjectInputStream.GetField fields = s.readFields();
    if (fields.defaulted("maxRetries")) {
        throw new InvalidObjectException("missing maxRetries");
    }
    int candidate = fields.get("maxRetries", 0);
    if (candidate < 0 || candidate > 10) {
        throw new InvalidObjectException("invalid maxRetries");
    }
    maxRetries = candidate;
}
```

If a supported old form omits the field, use the explicitly approved compatibility default or
migration instead of rejecting it indiscriminately. Presence is not proof of producer trust,
and `readFields` has already read referenced objects: this is field-contract enforcement, not
protection from their hooks. The [input specification](https://docs.oracle.com/en/java/javase/25/docs/specs/serialization/input.html#the-objectinputstream.getfield-class)
defines this alternate access to the same serialized field protocol.

## The serialization proxy pattern

The best available answer for a class with invariants, mutable components, or a representation
you want to keep free to change:

```java
public final class Period implements Serializable {
    private static final long serialVersionUID = 1L;
    private final Date start;
    private final Date end;

    // Copies dates; rejects start > end with IllegalArgumentException.
    public Period(Date start, Date end) { ... }

    private static final class SerializationProxy implements Serializable {
        private static final long serialVersionUID = 1L;
        private final long startEpochMilli;             // stable logical snapshot
        private final long endEpochMilli;

        SerializationProxy(Period p) {
            this.startEpochMilli = p.start.getTime();
            this.endEpochMilli = p.end.getTime();
        }

        // Deserialization ends here, going through the real constructor:
        private Object readResolve() throws InvalidObjectException {
            try {
                return new Period(new Date(startEpochMilli), new Date(endEpochMilli));
            } catch (IllegalArgumentException invalidBounds) {
                InvalidObjectException failure = new InvalidObjectException("invalid period bounds");
                failure.initCause(invalidBounds);
                throw failure;
            }
        }
    }

    private Object writeReplace() { return new SerializationProxy(this); }

    // A stream that names Period directly is an attack; refuse it.
    private void readObject(ObjectInputStream s) throws InvalidObjectException {
        throw new InvalidObjectException("proxy required");
    }
}
```

What it buys: deserialization runs the ordinary constructor, so validation and defensive copies
apply; fields can be `final`; the class's internal representation can change while the proxy's
form stays stable; and the "hand-crafted stream" attacks are closed by the `readObject` that
always throws.

The proxy maps the constructor's declared invalid-state exception to the stream's rejection
contract, preserving its cause. Ordinary `readResolve` does not automatically wrap runtime
exceptions; do not assume the record canonical-constructor rule applies to it. Catch the
expected validation failure, not every `RuntimeException` or `Throwable`, which could conceal
an unrelated defect. See the [serialization input contract](https://docs.oracle.com/en/java/javase/25/docs/specs/serialization/input.html)
and [OpenJDK 25 readResolve invocation](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/java.base/share/classes/java/io/ObjectStreamClass.java).

Its limits: it does not work for classes that clients may extend, nor for object graphs with
cycles through the proxied class (the `readResolve` would see a not-yet-constructed object),
and it costs an extra object per serialization.

## Records remove most of this

A record's deserialization is defined to go through its **canonical constructor**: the stream
supplies component values, and the constructor — including a compact constructor's validation
and defensive copies — runs normally. Consequences:

- The record's own canonical-constructor checks run, but component objects are deserialized
  before it; their hooks can already have effects. Filters, outer limits and defensive ownership
  remain required. Constructor validation does not make an arbitrary record graph safe.
- No serialization proxy needed for the invariant problem.
- Records ignore `readObject`, `writeObject`, `readObjectNoData`, `writeExternal` and
  `readExternal`; the form is the component list. `writeReplace` and `readResolve` remain possible.
- Missing component values deserialize as Java defaults and extra stream fields are ignored.
  Therefore add/remove/rename may link successfully while silently injecting `null`/zero or
  losing data. Test semantic compatibility; UID matching will not catch it.
- Cycles through a record's components are not preserved because components are reconstructed
  before the canonical constructor invocation.

If native Java serialization is already required for a value type, a record is often the safer
representation, and
[immutability](../immutability/guide.md) covers making the components genuinely immutable.

## Related hooks

- **`writeReplace`** substitutes another object at write time (the proxy pattern and some
  class-based singletons). Enum serialization ignores `writeReplace`/`readResolve` and
  serializes the constant name under its own special rules.
- **`readResolve`** substitutes the deserialized object with another at read time — required
  for a conventional class-based `Serializable` singleton. Reference-valued serialized fields
  require particular care because object graphs can expose the temporary instance before substitution.
- **`Externalizable`** hands you full control and full responsibility, including a public no-arg
  constructor that anything can call. It is rarely justified; a custom `writeObject`/`readObject`
  covers the same needs with fewer holes.
- **`ObjectStreamField` / `serialPersistentFields`** declares the serialized fields explicitly,
  decoupling them from the actual fields. Useful when the form must survive a refactor.

## Compatibility testing

Serialization bugs surface across time, not within a single build. The tests that catch them:

- **Golden files.** Commit a serialized artifact for supported released forms and assert current
  code deserializes each into the expected semantic value. This catches real stream behavior;
  API/serialization-form diff tooling can complement it but does not replace execution. Include
  a missing required field and an explicitly supplied default value; reject or map the missing
  field according to the supported-form policy, not merely because the UID matches.
- **Round trip with mutation.** Deserialize, mutate what the stream could have aliased, and
  assert the object is unaffected — the defensive-copy test.
- **Hostile stream.** Feed invalid state through the class and proxy paths and assert the
  declared rejection contract (`InvalidObjectException` for the validation examples above),
  with no corrupt object returned. Check the preserved validation cause where applicable.
  Corrupt stream structure and filter rejection have their own exception contracts; do not
  require every deserialization failure to have one exception type.
- **Forward compatibility**, when old readers coexist: exercise new-writer/old-reader. If it
  fails, keep the writer on the old form, use a versioned envelope/dual-write protocol, or drain
  and fence old readers before switching. A cache flush is safe only if repopulation cannot race
  from old nodes and cache loss is operationally acceptable.
