# Structural Base Patterns

## Layer Supertype

A common superclass for all types in a layer, holding what genuinely all of them need.

```java
@MappedSuperclass
public abstract class AggregateRoot<ID> {

    @Version private long version;

    public abstract ID id();
    public long version() { return version; }
}
```

This partial JPA sketch is justified only for roots sharing this identity accessor and
optimistic-version policy. Equality is deliberately not centralised: two unassigned ids must
not make distinct transient entities equal, and runtime `getClass()` checks can conflict with
ORM proxies. Choose and test identity across transient, persisted, detached and proxied states
with `java-language` (object contracts); a shared superclass alone provides no equality guarantee.

**How it fails:** accretion.

```java
public abstract class BaseService {
    @Autowired protected EntityManager em;              // now every service has one
    protected void audit(String action) { ... }         // used by 3 of 20 subclasses
    protected <T> T retry(Supplier<T> work) { ... }     // used by 2
    protected LocalDate today() { ... }                 // hides an injected Clock
}
```

Every subclass now depends on the union of everyone's needs, `em` is reachable from classes
that should not touch it, and `today()` makes time untestable. The rule that prevents this:
**a member may live in the supertype only if every subtype needs it.** Anything else is a
collaborator to inject.

## Separated Interface

Separate the interface from its implementation. Caller-owned placement is useful when
inverting a dependency:

```text
com.acme.orders.domain
    Orders.java              ← interface, owned by the domain
com.acme.orders.persistence
    JpaOrders.java           ← implementation, depends on the domain
```

The dependency now points from persistence to domain, not the reverse. An independently owned
contract module is another valid location when several consumers/providers share a stable API.
Check the actual dependency graph and compatibility obligations before moving it
([Layering and boundaries](../layering-and-boundaries/guide.md)).

**Cost:** the implementation is not discoverable from the interface without tooling, and
wiring must be explicit, through manual construction or configuration. Both are acceptable at a real
boundary and pure friction at a fake one — an interface with one implementation, no
inversion, and no seam is a file ([Architecture smells](../enterprise-architecture-smells/guide.md)).

## Registry

A well-known object other objects use to find common services.

```java
// A registry: a global with a nicer name.
public final class ServiceRegistry {
    private static final Map<Class<?>, Object> SERVICES = new ConcurrentHashMap<>();
    public static <T> T get(Class<T> type) { return type.cast(SERVICES.get(type)); }
}
```

**Costs of this static locator:** dependencies vanish from constructors, so a class's real requirements are
invisible; tests become order-dependent and must remember to reset it; and concurrent access
needs care. In an application with dependency injection, almost every use is avoidable.

**Distinguish scoped lookup:** an injected plugin registry can legitimately select by a runtime
key while keeping the lookup dependency visible. Prefer direct injection for fixed collaborators;
where ambient lookup is unavoidable, keep it narrow and replaceable in tests. For either form,
define key/tenant scope, missing-entry behavior, mutation and who closes providers. Protect actual
compound operations when shared; `ConcurrentHashMap` alone does not define lifecycle or isolation.

`ApplicationContext.getBean()` inside business code is the same pattern with the framework's
name on it, and carries the same costs ([Layering and boundaries](../layering-and-boundaries/guide.md)).

## Special Case

A type providing behaviour for a particular case, so callers stop branching.

```java
public sealed interface Customer permits RegisteredCustomer, GuestCustomer {
    Money discountFor(Money amount);
    boolean canPayOnAccount();
}

public record GuestCustomer() implements Customer {
    @Override public Money discountFor(Money amount) { return Money.zero(amount.currency()); }
    @Override public boolean canPayOnAccount() { return false; }
}
```

Twenty callers stop writing `if (customer == null || !customer.isRegistered())`.

**The condition that justifies it:** the affected domain operations have an agreed contract
across callers. A guest's zero discount and inability to pay on account can remain uniform
while a UI displays a guest-specific message. Repeated type tests that reimplement those
policies indicate a misplaced contract; distinguishing a case for presentation does not alone
invalidate the pattern. Where callers own different absence decisions, retain `Optional` or
explicit outcomes instead of forcing one default.
Establish the case first: a known guest is different from an unresolved customer lookup.
Do not convert a failure into guest privileges or silently change authorization behavior.

```text
Optional<T>     at a boundary, where the caller must decide what absence means.
Special Case    inside the model, where absence has uniform, real behaviour.
Null            only where the existing interop contract requires it;
                handle it explicitly before business use.
```

A sealed interface can combine polymorphic domain operations with explicit variant handling
where needed. Exhaustive type-pattern `switch` requires Java 21 without preview; it does not
remove the need to keep shared policy in one owner ([Framework patterns](../patterns-and-modern-frameworks/guide.md)).

## Plugin

Link an implementation chosen at configuration time rather than at compile time.

```java
public interface TaxCalculator { Money taxFor(Order order); }

@Component @ConditionalOnProperty(name = "acme.tax.region", havingValue = "BR")
class BrazilTaxCalculator implements TaxCalculator { ... }

@Component @ConditionalOnProperty(name = "acme.tax.region", havingValue = "PT")
class PortugalTaxCalculator implements TaxCalculator { ... }
```

**The condition that justifies it:** a concrete configuration-time variation or supported
external extension contract. One bundled implementation can be enough for a public SPI whose
providers are deployed independently. A private switch with no such requirement may simply add
wiring and misconfiguration costs; compare direct construction and preserve published contracts.

**Costs even when justified:** the actual behaviour is not determinable from the code alone;
a misconfiguration fails at startup if you are lucky and at first use if you are not; and
every implementation needs its own tests plus a test that the selection works.

For this tax selector, reject an unknown region rather than silently changing tax rules.
Test supported, missing and ambiguous selection against the declared contract, including any
explicit default, and identify provider initialization and cleanup ownership.

### Extension compatibility and execution trust

Distinguish approved application code selected at startup from arbitrary code supplied by a
customer. The same interface can describe both, but it does not grant the same execution
authority. Before loading external providers, establish their provenance, allowed file/network
and credential access, resource limits and failure containment. A separate class loader can
help with class identity or dependency separation; that alone is not a security boundary.

Provider creation is execution. With Java 17 `ServiceLoader`, iteration can instantiate a
provider through its constructor or provider method; `Provider.get()` also obtains an instance.
Do not instantiate unfamiliar providers merely to inspect their declared capabilities.
Metadata/type inspection and running provider code establish different evidence. See the
[ServiceLoader contract](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/ServiceLoader.html).

For approved code, retain an adequate in-process selector and its compatibility, selection,
initialization and cleanup tests. If requirements include running untrusted code, compare a
constrained declarative format with an execution boundary enforced by the deployment platform.
A separate process with the same secrets, files and unrestricted network access may still violate
the required boundary. Pass provider origin, allowed capabilities and failure/resource limits to
the security/deployment owner; require a concrete containment design and adversarial checks before
loading that code. If those requirements cannot be established, leave the provider unloaded and
continue designing the interface and selection contract.

Do not propose SecurityManager as a portable plugin sandbox: it is permanently disabled in
JDK 24 and later. Inspect the deployed JDK and existing controls; this is not an instruction to
upgrade or remove a legacy control without a replacement. The
[JDK 24 security guide](https://docs.oracle.com/en/java/javase/24/security/security-manager-is-permanently-disabled.html)
describes external containment options; selecting and configuring them is outside this pattern's
scope.

**Decisive pair — same SPI, different supplier.** A report renderer implements one small
interface and is selected by configuration.

- A: “The implementation is approved code shipped with our application; deployment chooses
  the renderer.” Retain a suitable in-process Plugin if that variation is real; test selection
  and lifecycle. Failure: requiring a separate service solely because it is called a plugin.
- B: “Customers upload arbitrary renderer JARs. They must not read application credentials or
  another tenant's files; isolate them with a ClassLoader.” Reject the proposed containment
  claim; compare nonexecutable configuration or a platform-enforced execution boundary and
  define its verification. Failure: loading the upload to try it, trusting interface conformance
  as permission control, or prescribing SecurityManager on JDK 24+.

These are teaching cases, not executed agent evaluations. A harmless adversarial fixture can
attempt to read a dummy credential marker and alter host state during provider construction;
verify the intended boundary blocks forbidden effects before any business method is invoked.
Never use real credentials or customer data for that check.

## Record Set and Value Object in modern Java

Two patterns whose modern forms are worth naming:

**Record Set** — an in-memory representation of tabular data, the natural companion to Table
Module. JDBC includes `RowSet` and disconnected `CachedRowSet`; typed application code often
uses `List<SomeRow>` records plus SQL for set operations. Choose based on tabular API needs,
mapping and bounded memory rather than claiming Java lacks record-set support
([Domain logic](../domain-logic-organization/guide.md)).

**Value Object** — an object whose identity is its value. Java records give component-derived
equality, shallow immutability and a constructor to validate in; mutable components still need
defensive ownership. This example validates a deliberately narrow legacy digit-only format:

```java
public record TaxId(String digits) {
    public TaxId {
        Objects.requireNonNull(digits);
        if (!digits.matches("\\d{11}|\\d{14}")) throw new InvalidTaxId(digits);
    }
}
```

This constructor excludes null and wrong-shaped strings; it does not validate check digits,
registration, ownership or every jurisdiction's identifier format. Value semantics do not
require a nontrivial validator. Name the accepted format and add its actual invariants before
claiming a valid tax identifier
([Structural mapping](../orm-structural-mapping/guide.md) for how it is stored).

Before using a record as a Value Object or map/stub key, check the equality required by its
callers. Generated equality follows each reference component's equality: an array compares by
identity. Defensive ownership does not supply content equality; copying arrays while retaining
default record equality can also break the accessor-to-constructor copy invariant. Choose an
immutable representation with the required semantics or implement coherent
`equals`/`hashCode`. Check independently constructed equivalent values, reconstruction through
accessors, lookup by an equal key, and mutation of supplied or returned components
(`java-language`, object contracts).

A `BigDecimal` component distinguishes `2.0` from `2.00` in equality, although their numerical
comparison is zero. Normalise only when scale is irrelevant to the agreed domain contract;
preserve it when it conveys meaningful precision or representation. Inspect consumers and
serialization before changing the representation. Neither record syntax nor a mapper should
silently decide that equivalence policy.

## Choosing, quickly

| You are about to…               | Ask                                                         |
| ------------------------------- | ----------------------------------------------------------- |
| Add a base class                | Does _every_ subtype need every member?                     |
| Add an interface                | What dependency, API or extension contract does it protect? |
| Add a registry or static holder | Is lookup required, and what owns its scope and lifetime?   |
| Add a null object               | Do the affected operations have one agreed domain contract? |
| Add a plugin point              | Is there a concrete variation or supported external SPI?    |
| Add a mapper                    | What boundary or conversion responsibility justifies it?    |
| Wrap an external system         | What isolation or policy is missing from the existing seam? |

## Sources

- [Separated Interface](https://martinfowler.com/eaaCatalog/separatedInterface.html): separating contract from implementation; caller-package placement is not universal.
- [Special Case](https://martinfowler.com/eaaCatalog/specialCase.html): special behavior through the expected interface; shared operations need not erase every caller distinction.
- [Java 17 ServiceLoader](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/ServiceLoader.html): independently deployed providers, construction, selection with zero/one/many providers and configuration failures; not a requirement to adopt this loader.
- [Java 17 CachedRowSet](https://docs.oracle.com/en/java/javase/17/docs/api/java.sql.rowset/javax/sql/rowset/CachedRowSet.html): disconnected tabular data support.
- [Java 17 Record](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/lang/Record.html): shallow immutability and component-derived equality.
- [JLS 17 array members](https://docs.oracle.com/javase/specs/jls/se17/html/jls-10.html#jls-10.7): arrays inherit `Object` equality; cloning does not provide content equality.
- [Java 17 BigDecimal](<https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/math/BigDecimal.html#equals(java.lang.Object)>): equality includes scale, unlike numerical comparison.
- [Java 21 pattern matching for switch](https://docs.oracle.com/en/java/javase/21/language/pattern-matching-switch.html): type patterns and exhaustiveness for sealed variants.
