# Typesafe heterogeneous containers

## The shape

A normal generic container fixes one element type per instance. Sometimes the requirement is
the opposite: one container, many types, each retrieved at the type it was stored as. The
pattern parameterises the **key** instead of the container, using a class literal as a type
token.

```java
public final class Attributes {
    private final Map<Class<?>, Object> values = new HashMap<>();

    public <T> void put(Class<T> type, T value) {
        values.put(Objects.requireNonNull(type), type.cast(value));   // store the checked form
    }

    public <T> Optional<T> get(Class<T> type) {
        return Optional.ofNullable(type.cast(values.get(type)));      // checked cast, not (T)
    }
}

attributes.put(TenantId.class, tenantId);
Optional<TenantId> tenant = attributes.get(TenantId.class);           // no cast at the call site
```

Three properties make it work:

- The map is `Map<Class<?>, Object>` — the wildcard is on the _key_, so every entry may have a
  different type, and the relationship between key and value is enforced by the `put`/`get`
  signatures rather than by the map.
- **`type.cast(...)`, never `(T)`.** `Class.cast` performs a real runtime check and throws
  `ClassCastException` immediately, at the container, instead of producing heap pollution that
  fails somewhere else. This is the whole safety argument for the pattern.
- Casting on the way _in_ as well as out closes the hole a caller opens by passing a raw
  `Class` object.

Where this appears in real systems: request/context attribute maps, plugin and capability
registries, per-type caches and metric registries, `ServiceLoader`-style lookups, and
`DataSource.unwrap(Class<T>)`-style escape hatches in JDBC and Jakarta APIs. The JDK's own
`AnnotatedElement.getAnnotation(Class<T>)` is the same pattern.

## Key identity and multiplicity

This map has one slot per exact `Class` key. Following the
[Map.put contract](<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Map.html#put(K,V)>),
`put(String.class, "billing")` followed by `put(String.class, "shipping")` replaces the first
value. Decide whether replacement is intended or duplicate registration must be rejected.
`get(CharSequence.class)` does not find an entry stored under `String.class`; assignable-type
lookup is a separate policy that must resolve multiple matches, not something generics adds.

Inspect actual consumers: if both billing and shipping addresses must coexist, use named domain
fields when the keys are fixed, or a qualified typed key such as `Key<T>` when the set is open.
Its identity must distinguish logical attributes without allowing the same key to mean
incompatible types (for example, include both qualifier and type token in equality). Keep
`<T>` linking key and value in the insertion API and preserve the runtime check for raw callers;
a string-only `Map<String, Object>` merely moves casts back to consumers.

## The two limitations

The `Attributes` sketch is thread-confined (`HashMap`); sharing it requires an explicit
concurrency contract. It permits null, so `get` cannot distinguish absent from stored null.
Use reference-class keys: `int.class.cast(Integer.valueOf(1))` fails; use `Integer.class`.

**1. Non-reifiable types have no class literal.** `List<String>.class` does not exist, so a
class token cannot distinguish `List<String>` from `List<Integer>`. The workaround is a _super
type token_: an abstract class whose generic supertype is recorded in the class file, captured
by an anonymous subclass.

```java
public abstract class TypeRef<T> {
    private final Type type;
    protected TypeRef() {
        this.type = ((ParameterizedType) getClass().getGenericSuperclass())
                        .getActualTypeArguments()[0];
    }
    public Type type() { return type; }
    @Override public boolean equals(Object o) { return o instanceof TypeRef<?> r && type.equals(r.type); }
    @Override public int hashCode() { return type.hashCode(); }
}

Map<TypeRef<?>, Object> byType = new HashMap<>();
byType.put(new TypeRef<List<String>>() {}, names);      // the anonymous subclass carries the type
```

Jackson's `TypeReference` and Spring's `ParameterizedTypeReference` support this capture
technique; their supported constructors/factories and hierarchy handling are library-specific.
The shown anonymous-subclass form defines a class per declaration site, not per token instance.
There is no `Class.cast` that checks `List<String>` elements, so a retrieval cast remains
unchecked and the container still needs its own insertion/validation invariant.

This `TypeRef` is a capture illustration, not a production container or runtime validator.
The shown `Map` has no typed insertion contract and accepts a mismatched value. A production API
must relate key and value through `<T>`, reject unsupported/unresolved type-variable captures,
and keep mutable aliases from violating the invariant. Capturing `new TypeRef<List<T>>() {}`
inside a generic method records `T`, not the caller's concrete argument. A token does not
recursively validate existing elements; use a reviewed parser/validator when values are untrusted.

**2. Malicious or careless raw keys.** A caller with a raw `Class` object can pass a key that
does not match the value. Casting inside `put` — as above — is what closes it. A container that
stores without checking may detect it later with `type.cast` during retrieval, but then the
invariant was already broken. Validate at insertion for the earliest failure.

## Bounded type tokens

When the container should accept only some types, bound the token:

```java
public <T extends DomainEvent> void register(Class<T> type, Handler<T> handler)
```

For tokens obtained reflectively (from an annotation's `Class` member, or from a plugin
descriptor), `Class.asSubclass` converts an unchecked cast into a checked one:

```java
Class<?> raw = Class.forName(name);
Class<? extends DomainEvent> eventType = raw.asSubclass(DomainEvent.class);   // throws if it is not
```

`asSubclass` is the reflection-boundary equivalent of `Class.cast`: it fails at the boundary,
with the offending class name, instead of failing later with a `ClassCastException` in
unrelated code.

## When not to use it

This pattern is a controlled hole in the type system, and it is over-used. Prefer an ordinary
type when the set of values is known:

- **Consider a record or small class when the keys are fixed** and its presence/update contract
  fits. `record RequestContext(TenantId tenant, TraceId trace, Instant deadline)` is checked at
  compile time, is visible to the reader, and cannot be missing a key at runtime.
- **A sealed interface plus pattern matching can provide compile-time exhaustiveness** for a
  closed type set. A validated registry may still fit runtime handler selection or replacement;
  preserve that requirement instead of replacing it merely because the key set is closed.
- **Explicit context passing may already be adequate.** If ambient bindings are actually needed,
  `ScopedValue` is final in Java 25 and preview in 21–24; preserve the project's target and preview
  policy. `ThreadLocal` needs explicit lifetime/cleanup and does not automatically propagate
  across executor tasks. Choose from the actual propagation/ownership contract; see java-concurrency (Scoped values).

Use the heterogeneous container when the key set is genuinely open — extensions, plugins,
framework attributes, per-type caches — and keep it behind an API narrow enough that
reifiable class keys need only checked `Class.cast` operations. Parameterized type-token keys
need the separate insertion/validation invariant described above; a richer token alone cannot
make their retrieval cast runtime-checkable.

## Across a serialisation boundary

Type tokens can tell a deserializer what to construct. Untyped object elements commonly become
maps; primitive JSON values have other representations, and mapper configuration matters. Two rules:

- Every deserialisation call site states the full parameterised type — `TypeReference`,
  `ParameterizedTypeReference`, or a concrete DTO type when a typed domain value is promised.
  An intentionally untyped JSON/tree boundary can be valid if its validation contract is explicit.
- Never let a class name from an untrusted payload select the target type. `Class.forName` on
  attacker-controlled input may load/initialize an unintended available class; polymorphic
  deserialisation can expose dangerous instantiation paths depending on libraries/configuration.
  Neither is proof of remote code execution by itself. Allowlist the boundary and route to
  [serialization hardening](../serialization-hardening/guide.md).
