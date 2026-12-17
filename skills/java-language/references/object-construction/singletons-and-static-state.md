# Singletons and static state

## The four forms and what each actually defends

```java
// 1. public static final field
public final class Auditor {
    public static final Auditor INSTANCE = new Auditor();
    private Auditor() { }
}

// 2. static factory over a private field
public final class Auditor {
    private static final Auditor INSTANCE = new Auditor();
    private Auditor() { }
    public static Auditor instance() { return INSTANCE; }
}

// 3. lazy-initialisation holder
public final class Auditor {
    private Auditor() { }
    private static class Holder { static final Auditor INSTANCE = new Auditor(); }
    public static Auditor instance() { return Holder.INSTANCE; }
}

// 4. single-element enum
public enum Auditor {
    INSTANCE;
}
```

| Form            | Reflection                                                  | Deserialisation                          | Lazy                                       | Substitutable in a test    |
| --------------- | ----------------------------------------------------------- | ---------------------------------------- | ------------------------------------------ | -------------------------- |
| 1. public field | deep reflection may bypass, subject to access/module policy | `readResolve` plus graph-escape review   | eager when enclosing class initializes     | no                         |
| 2. factory      | same                                                        | same                                     | eager when enclosing class initializes     | only by changing the class |
| 3. holder       | same                                                        | same                                     | deferred until holder class initialization | no                         |
| 4. enum         | standard reflective construction rejects enum types         | enum deserialization preserves constants | eager when enum class initializes          | no                         |

The test-substitution column assumes callers use the shown static/enum access directly;
passing the resulting instance through an injected contract is a separate option.

Serializable forms 1–3 need this to preserve canonical identity, and it is routinely forgotten:

```java
private Object readResolve() { return INSTANCE; }
```

That body fits forms 1–2. For the holder form, return `Holder.INSTANCE` (or `instance()`);
there is no outer `INSTANCE` field. The alternatives above omit `Serializable`; add it only
when serialization is a real contract, not merely to demonstrate this hook.

`readResolve` controls the returned replacement, not every reference created while reading the
graph. It runs after construction of the deserialized object; an object's callback can retain a
back-reference to the temporary singleton before replacement. The top-level result can equal
`INSTANCE` while an extra instance remains reachable. Test that escape path when reference graphs
or callbacks are supported; an ordinary round trip checking only the returned identity misses it.
Primitive fields need not be `transient` merely for identity, but reference fields and callbacks
require review. Omit unnecessary serialized graphs and route hostile-stream handling or a reviewed
serialization-proxy design to [serialization hardening](../serialization-hardening/guide.md).

The holder is a strong choice for parameterless, class-loader-lifetime lazy initialization: the
JVM's class-initialization protocol safely publishes it without a per-access volatile read.
Keep `volatile` for the ordinary double-checked reference-publication pattern. Specialized
nonvolatile variants based on final-field semantics need a separate proof of the observed state,
reference reads and one-time lifecycle; `java-concurrency` (Java Memory Model) owns that proof. The required
initialization writes must happen-before the relevant final-field freeze: placing a payload
received through a data race into a final field does not repair that handoff. Without the proof,
retain `volatile` or use a holder. Double-checked initialization may fit a lifecycle outside class
initialization, but carries more state-machine surface. Laziness helps only when deferred/unused
work outweighs the first-use latency and sticky class-initialization failure risk.

Trace initialization dependencies through constructors and factories before choosing a holder.
Re-entry on the initializing thread does not wait for that initialization to finish: reading an
as-yet-unassigned `INSTANCE` can return `null`. Two threads initializing mutually dependent classes
can instead wait for each other. Remove dependencies on unfinished state or separate construction
from later wiring; a `final` field or eager initialization does not by itself resolve the cycle.
Exercise first access in a fresh JVM or defining loader, because an already initialized holder
skips this path. Bound tests of suspected blocking cycles in a forked process and inspect thread
stacks to distinguish a cycle from merely slow construction.

Class initialization also has a sticky failure mode: a non-`Error` throwable is wrapped in
`ExceptionInInitializerError`; an `Error` propagates directly. Later active uses in that class loader can fail with
`NoClassDefFoundError` rather than retrying initialization. Do not hide recoverable network or
configuration discovery inside a holder; make retry/backoff/lifecycle an explicit service policy.

## What none of the forms defend against

**Testability.** Fetching the singleton directly in consumer code hard-codes retrieval. The enum
or holder can instead supply a collaborator at the composition root, injected through an appropriate
contract; a container is optional. Decide whether callers need substitution and what lifetime the
owner supplies. An interface is useful for a real substitution/consumer boundary, not merely because
the chosen instance is a singleton; [dependency inversion](../dependency-inversion/guide.md) owns that boundary decision.

**Scope.** A singleton is scoped to its class identity and defining loader in one JVM; loaders that
delegate to the same defining loader can share that class. Three consequences that
reach production:

- In a service with `replicas: 3`, a static counter, a static rate limiter, and a
  "run-once" static flag exist independently; routing need not divide traffic evenly. Cluster-wide
  uniqueness needs a mechanism chosen for the actual invariant and failure model; a local object
  alone establishes no cluster-wide guarantee. Route that choice to distributed-system guidance.
- In an application-server or plugin deployment, an application redeploy leaves the old class
  loader alive if anything in a _shared_ loader still references an instance of an
  application class — a static registry, a `ThreadLocal` on a pooled container thread, a JDBC
  driver, a shutdown hook. Metaspace grows on every redeploy; jvm-memory-gc (References and leaks)
  has the diagnosis path.
- Static initialization timing depends on the deployment technology. Native Image may initialize
  selected classes at build time; CRaC captures state at checkpoint; ordinary CDS primarily
  archives class metadata and does not imply that arbitrary application statics were evaluated at
  training time. Audit configuration, clock, randomness, credentials and open resources against
  the actual image/checkpoint policy; jvm-execution (Startup and snapshots) and Native Image own details.

**Concurrency.** `INSTANCE` being final and safely published says nothing about the object's
methods. If callers use it concurrently, define how mutable state is protected (or require
confinement); a singleton need not be concurrent merely because it is unique. State the caller's
threading and lifetime obligations explicitly.

## Static mutable state, specifically

The failure is not the `static` keyword; it is _mutable_ plus _static_. These are safe and
normal:

```java
private static final Logger LOG = LoggerFactory.getLogger(Ledger.class);
private static final Pattern ACCOUNT = Pattern.compile("[A-Z]{2}\\d{8}");
private static final Set<String> RETRYABLE = Set.of("503", "504");
```

The set/pattern are deeply immutable constants; the conventional logger is process-scoped
infrastructure whose initialization/lifecycle belongs to the logging system. These are not:

```java
private static final Map<String, Session> SESSIONS = new ConcurrentHashMap<>();  // unbounded, per-JVM
private static int inFlight;                                                     // racy and per-replica
public static Clock clock = Clock.systemUTC();                                   // test-order-dependent
```

The `Map` grows with traffic and dies with the process (so it also silently loses everything
on a rolling deploy — distributed-systems (Session state) is the skill for that). The counter is both a
data race and an accidental per-replica metric. The mutable static clock is the pattern where
one test's mutation leaks into another's assertions; inject `Clock` instead, which is exactly
the port the JDK already ships.

## Review checks

- [ ] A singleton's required scope, lifecycle, substitution seam and concurrency contract are
      explicit; enum/container/holder selection follows those requirements.
- [ ] A `Serializable` hand-rolled singleton's replacement protocol preserves canonical identity
      without graph/callback escape; serialized state and compatibility are also reviewed.
- [ ] Static mutable objects are justified as process/class-loader scoped, concurrency-safe and
      lifecycle-bounded—not assumed global merely because the reference is `final`.
- [ ] No static collection that grows with request volume; anything cached is bounded.
- [ ] Static initialization that reads configuration, clock, randomness, environment or network
      is audited for class-init failure, test isolation, image/checkpoint timing and refresh needs.
- [ ] Anything the code treats as globally unique (a lock, a scheduler that "must run once",
      a sequence) is checked against the replica count; if it must be cluster-unique, it is
      backed by an appropriate distributed invariant/coordination mechanism, not by `static` alone.
- [ ] Utility classes prevent unintended construction; private constructors suffice for ordinary
      external access, while throwing bodies and `final` are optional intent/defense choices.

## Authoritative references

- [JLS 21 §12.4.2: Detailed Initialization Procedure](https://docs.oracle.com/javase/specs/jls/se21/html/jls-12.html#jls-12.4.2) — same-thread recursion, waiting for another initializer and erroneous-class state.
- [JLS 21 §17.5.1: Semantics of final Fields](https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html#jls-17.5.1) — final-field guarantees have ordering and dereference conditions; they are not general publication of arbitrary mutable state.
- [Java Object Serialization: enum constants](https://docs.oracle.com/en/java/javase/25/docs/specs/serialization/serial-arch.html#serialization-of-enum-constants)
- [Serialization 21 §3.7: readResolve](https://docs.oracle.com/en/java/javase/21/docs/specs/serialization/input.html#the-readresolve-method) — graph references created before replacement are not repaired.
- [JLS 21 §8.8.10: Preventing Instantiation](https://docs.oracle.com/javase/specs/jls/se21/html/jls-8.html#jls-8.8.10)
- [JVMS §5.3: Creation and Loading](https://docs.oracle.com/javase/specs/jvms/se25/html/jvms-5.html#jvms-5.3) — class identity includes the defining loader.
