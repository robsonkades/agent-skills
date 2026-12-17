# Untrusted data and filters

## The attack model

`ObjectInputStream.readObject()` reconstructs an object graph, resolves stream class descriptors,
allocates ordinary serializable instances without running their own constructors, populates state,
and invokes serialization hooks such as `readObject` and `readResolve`. Records invoke their
canonical constructor; `Externalizable` invokes a public no-arg constructor and `readExternal`.
`finalize` is not a serialization callback. An attacker can select stream-reachable classes and
graph shapes subject to class loading and active filters.

A gadget chain is a sequence of such classes — none of them malicious, each doing something
ordinary — that composes into a useful primitive: invoking a method, writing a file, opening a
socket, executing a command. Consequences that follow directly:

- **Validation after `readObject` returns is too late.** The damage is done during
  deserialization.
- **Your classes need not be involved.** A library you depend on transitively is enough, and
  new chains are found in libraries that were previously considered safe.
- **"The data comes from our own service" is a boundary claim, not a fact.** It holds only
  while every producer, every network path and every store between them is trusted.

The practical rule: an `ObjectInputStream` reading attacker-influenced bytes is a high-risk sink.
Exploitability and impact depend on reachable classes, hooks, resource limits and surrounding
privileges, but absence of a currently known RCE gadget is not evidence of safety.

Native serialization provides neither confidentiality nor integrity. TLS protects a network hop,
not bytes later poisoned in a cache/file; signatures authenticate a producer/key, not the safety
of gadget-capable data from a compromised producer. Record provenance, retention and every writer.

## Where it hides

| Entry point                                                           | Why it is often missed                                                   |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| RMI, JMX over RMI                                                     | any exposed port deserialises by design                                  |
| JNDI/LDAP lookups with a remote reference                             | the lookup result can carry a serialized object                          |
| Distributed cache (Redis, Memcached, Hazelcast) with a JDK serializer | poisoning the cache is enough; no direct connection to the app is needed |
| HTTP session replication / persistent sessions                        | session bytes travel between nodes and through a store                   |
| Message consumers with a Java-serialization codec                     | the queue is a trust boundary                                            |
| Serialized objects in cookies, hidden fields, or files                | often an "internal" format that reaches the client                       |
| Framework internals (some remoting, some job schedulers)              | the code is not yours                                                    |

Audit by searching for `ObjectInputStream`, `readObject`, `Externalizable`, `SerializationUtils`,
`JdkSerializationRedisSerializer` and equivalent codec configuration, then asking for each: who
can write these bytes?

## Filters (JEP 290 and JEP 415)

`ObjectInputFilter` checks selected classes, array lengths and graph metrics during reading.
It is not called for concretely encoded `String` instances or primitive values, and `maxbytes`
is evaluated only at filter callbacks. Bound total input independently before buffering and
through a bounded stream while reading; a large string must not bypass the resource budget.
Three ways to apply it (partial snippets; supply `java.io` imports and application types):

```java
// 1. Per stream — the narrowest and the one to prefer
var filter = ObjectInputFilter.Config.createFilter(
    "maxdepth=20;maxarray=10000;maxrefs=1000;maxbytes=1048576;"
  + "com.acme.cache.CachedOrder;com.acme.cache.CachedLine;"
  + "java.base/java.lang.String;java.base/java.lang.Object;java.base/java.util.ArrayList;!*");
ObjectInputStream in = new ObjectInputStream(new ByteArrayInputStream(bytes));
in.setObjectInputFilter(filter);
```

On Java 25, `ArrayList` checks its backing `Object[]` allocation. Pattern filters match arrays
by their element type, so this graph needs `java.lang.Object`; that exact pattern does not allow
every subclass. Element classes are checked separately. Test the expected graph and an unlisted
element with a harmless read hook; admitting the container must not admit that element.

On OpenJDK 25, pattern filters leave arrays with primitive base components `UNDECIDED` when
limits pass, even with `!*`; `rejectUndecidedClass` also preserves that exception. Use an
explicit programmatic array-class check when those arrays are forbidden, while retaining
graph limits. After reading, verify the expected root type and null policy before use: neither
the pattern nor a class filter proves the message's root contract. This semantic check cannot
undo hooks that already ran. See the
[OpenJDK pattern-filter implementation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/java.base/share/classes/java/io/ObjectInputFilter.java)
and the API contracts below.

```properties
# 2. JVM-wide baseline in conf/security/java.security.
# java.base/* is broad; narrow it when the application's graph is known.
jdk.serialFilter=maxdepth=20;maxarray=10000;maxrefs=1000;maxbytes=1048576;com.acme.**;java.base/*;!*
```

```java
// 3. Retain the existing filter when a stream requests another one (Java 17+).
//    A context class allow-list must already be closed before this merge.
ObjectInputFilter.Config.setSerialFilterFactory((current, requested) ->
    current == null ? requested : ObjectInputFilter.merge(current, requested));
```

This factory preserves rejections and limits; it does not discover a stream's trust context.
Application code must supply the appropriate stream filter, or a context-selecting factory
must derive it from trusted application state for library-owned streams. For this merge,
decide which filter owns class admission before installing the policy:

| Context policy                                                 | Composition decision                                                           | Check that distinguishes it                                                                 |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Defines the only reference classes allowed here                | Close the context list before merging with the global policy.                  | A globally allowed but context-forbidden class is rejected before its read hook.            |
| Only adds resource limits; another filter owns class admission | Preserve class `UNDECIDED`; do not wrap this filter in `rejectUndecidedClass`. | A globally permitted class passes within budget, while excessive arrays/graph metrics fail. |

For a command line, pass the complete `-Djdk.serialFilter=...` argument quoted for the shell
so semicolons stay in the property. Install process-wide policy only in application-owned
startup configuration before any `ObjectInputStream` is constructed, and test factories in
isolated JVMs. Close input streams on success and failure; per-stream filters must be installed
before the first object read.

Rules for writing one:

- **Close filters that own the class allow-list**: patterns are evaluated in order; `!*` rejects unmatched
  reference types covered by class matching. It does not close the string/primitive-array
  exceptions above. A deny-list cannot exclude as-yet-unknown gadget classes.
- **Set the limits too**: `maxdepth`, `maxarray`, `maxrefs`, `maxbytes` defend against the
  denial-of-service variant. Bound compressed input and expanded output separately, before
  unbounded buffering; a small compressed payload can expand past the deserialization byte cap.
  Filter byte counts cannot undo resource consumption in an upstream decoder.
- **Compose, do not assume layering.** A general JVM-wide filter is not configured by default;
  RMI Registry/DGC, JMX and frameworks can supply their own entry-point filters. Inspect the
  effective policy at each sink. With the built-in factory,
  setting a stream filter can replace the static JVM filter. If both constraints matter, install
  and test a factory that retains both policies. `ObjectInputFilter.merge` (Java 17+) gives
  rejection precedence; otherwise an `ALLOWED` from either filter wins over `UNDECIDED`.
  For a context policy that must reject all other reference classes, close it with `!*` or
  `rejectUndecidedClass(contextFilter)` **before** merging with a broader policy. Wrapping the
  merged result cannot undo a broad `ALLOWED`. A limits-only filter may legitimately remain
  `UNDECIDED` for types; do not reject every metrics-only callback with `serialClass() == null`.
  Concatenating pattern strings is not an intersection either: first matching class rule wins,
  and the last occurrence of a repeated limit wins. Factory/global configuration is process-wide
  startup policy; a stream filter may be set only once and before reading objects.
- **Treat rejection as a rate-limited security signal.** Record context, rule/limit and class when
  available, but not raw payloads or secrets. A flood of rejected inputs must not become a logging
  denial of service.
- **Do not build the filter from the payload** (a "declared types" header). The stream cannot
  be trusted to describe itself.
- **Test the filter**, including that it rejects a class you deliberately removed from the
  allow-list; filters written and never exercised are frequently misspelled and silently
  permissive.
- Include an oversized serialized string, primitive arrays above the configured limit, and a
  harmless denied class with an observable read hook. The denied hook must not execute, and
  the outer byte cap must reject oversized input even when the class filter receives no callback.
- Exercise a class allowed globally but forbidden in this context, including the open-versus-closed
  context-filter pair. Also test an in-budget primitive array and a null root against the actual
  message contract; filter acceptance alone must not imply an acceptable message.

Filters reduce the reachable surface. They do not make deserialization of hostile input safe:
if any allowed class is itself a usable gadget, the filter passes it. A filter is invoked zero or
more times and sees classes/array lengths/graph metrics, not domain field validity; keep invariant
validation and outer request-size/deadline controls.

Primary API details: [ObjectInputStream filter invocation](<https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/io/ObjectInputStream.html#setObjectInputFilter(java.io.ObjectInputFilter)>)
and [ObjectInputFilter factory/composition](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/io/ObjectInputFilter.html),
[pattern matching and array element types](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/io/ObjectInputFilter.Config.html),
and [JDK entry-point filters](https://docs.oracle.com/en/java/javase/25/core/built-filters.html).

### Checking composition in isolated JVMs

[`assets/FilterCompositionProbe.java`](../../assets/FilterCompositionProbe.java) is a complete,
dependency-free teaching fixture for the decisions above. Inspect it before running. Use
a fresh disposable copy of the skill directory and a JDK 17+ compiler. Only after successful
compilation, run each mode in a **separate JVM**.

```text
javac --release 17 -proc:none -Xlint:all -Werror -d .tmp/filter-composition-classes assets/FilterCompositionProbe.java
java -cp .tmp/filter-composition-classes FilterCompositionProbe default-replacement
java -cp .tmp/filter-composition-classes FilterCompositionProbe preserving-factory
java -cp .tmp/filter-composition-classes FilterCompositionProbe context-roles
```

Compilation writes only class files under `.tmp/filter-composition-classes`. Each run changes
only that disposable JVM's filter policy, uses small in-memory payloads, and prints runtime/vendor,
mode and assertion count. The only read-hook effect is incrementing a counter. It refuses an
existing JVM-wide filter or factory system/security property rather than overriding launch policy.
Use test JVMs without startup agents; inspect inherited launcher/security settings and use a
disposable test environment, not production configuration.

- `default-replacement` demonstrates that a stream filter can admit the harmless hook rejected
  by the global filter; this permissive outcome is the control, not a safe configuration.
- `preserving-factory` verifies global class rejection and an array limit survive a permissive
  stream request, while an expected class still reads successfully.
- `context-roles` contrasts closing after versus before a merge, and a class-authoritative
  context versus a limits-only context. Rejection must leave the hook counter unchanged;
  legitimate classes and in-budget arrays must remain usable under the appropriate policy.

Record the actual compiler and runtime builds: `--release 17` checks language/API compatibility,
not execution on JDK 17. These fixture checks do not cover allowed gadget behavior, external
byte caps, Jackson, released serialized forms, or an agent's decisions. Keep the broader tests
above and the compatibility tests in the Serializable reference for those separate obligations.

## Removing the mechanism

The migration that actually resolves the problem:

1. **Define the data explicitly.** A record (or a DTO) per message/cache entry, containing only
   the fields the consumer needs — not the domain object.
2. **Choose a schema-bearing format.** JSON with an explicit mapper configuration for
   inspectable contracts; protobuf or Avro where size, schema evolution and cross-language
   support matter.
3. **Design the mixed-version matrix.** Deploy readers that accept old and new first, while writers
   still emit the old form. After all old readers are fenced, switch to a versioned new writer (or
   dual-write only where duplicate storage/effects are safe). Retain the old reader until old data
   has expired/drained, then remove it and the gadget-bearing dependency.
4. **Remove `implements Serializable`** from the classes that only had it for this purpose —
   otherwise the next developer wires it back in.

For a cache, explicit JSON may be an acceptable migration despite size/CPU cost: it survives Java
class renames and removes Java serialization hooks. Cache poisoning can still inject invalid data,
oversized structures or authorization-confused state, so schema/domain validation and limits remain.

## The JSON version of the same bug

Polymorphic deserialization that lets the _document_ name the Java class reproduces the
problem in a different syntax:

```java
// Dangerous: the payload chooses the class to instantiate
mapper.activateDefaultTyping(LaissezFaireSubTypeValidator.instance, ...);
@JsonTypeInfo(use = JsonTypeInfo.Id.CLASS)      // same problem, per type
```

Safe shapes:

```java
@JsonTypeInfo(use = Id.NAME, property = "type")            // logical ids, not class names
@JsonSubTypes({ @Type(value = CardPayment.class, name = "card"),
                @Type(value = PixPayment.class,  name = "pix") })
public sealed interface Payment permits CardPayment, PixPayment { }
```

- Logical type ids decouple the wire format from class names. They restrict instantiation only
  when subtype registration/resolution is itself closed and reviewed.
- A sealed interface makes Java's permitted set explicit and gives exhaustive `switch` on the
  consumer side ([composition over inheritance](../composition-over-inheritance/guide.md) covers sealed hierarchies).
- If default typing cannot be removed immediately, a strict `PolymorphicTypeValidator`
  restricting the concrete permitted subtypes is an interim mitigation. In Jackson 2.x,
  `BasicPolymorphicTypeValidator.allowIfBaseType` permits all assignable subtypes; even
  `allowIfSubType(SomeClass.class)` includes subclasses. Verify the reviewed subtype closure
  and mapper version rather than treating a broad base type or package as a closed allow-list.
  See the [Jackson 2.20 validator contract](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-2.20.0/src/main/java/com/fasterxml/jackson/databind/jsontype/BasicPolymorphicTypeValidator.java).

The same review applies to YAML tags, `XMLDecoder`/XStream-style object construction, and any
format with type resolution or executable setters. The mechanics differ, so use the parser's
safe mode/allow-list and version-specific security guidance; changing syntax alone does not make
arbitrary type construction safe.

## Review checklist

- [ ] Every `ObjectInputStream` in the codebase is enumerated, with its trust boundary stated.
- [ ] None of them reads bytes an attacker can influence; where one does, migration is planned
      and a filter is in place today.
- [ ] A JVM-wide `jdk.serialFilter` baseline with depth/array/ref/byte limits is configured.
- [ ] Class admission has an identified, closed policy; a limits-only filter is not mistaken
      for that policy. The active factory's composition with the global baseline is tested,
      including legitimate inputs, exceeded limits and, where the context owns class admission,
      a class it forbids.
- [ ] Rejections are logged and alertable.
- [ ] RMI/JMX exposure has explicit network policy, authentication/authorization, TLS where
      needed, and protocol-appropriate filters; unnecessary endpoints are disabled.
- [ ] Cache, session and queue codecs are named explicitly in configuration, not defaulted.
- [ ] Jackson class-name/broad default typing is off for untrusted inputs; logical-id polymorphism
      has a closed, tested subtype registry and parser depth/size limits.
- [ ] Dependencies known to provide gadget chains are tracked, and the classpath is minimised —
      a smaller classpath is a smaller gadget surface.
