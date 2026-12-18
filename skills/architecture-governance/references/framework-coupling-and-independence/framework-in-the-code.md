# Where the Framework May Appear

The placement decisions that actually come up in a Spring and JPA codebase, each with the
cost of getting it wrong and the cost of the alternative. None of these has a universal
answer; each has a defensible answer once the context is stated.

## Injection and stereotypes

`@Service`, `@Component`, `@Repository` and constructor injection are the cheapest rung of
the ladder. Stereotypes make classes eligible for component scanning, but bean registration
can instead use `@Bean`, XML or an explicit registration API. Wiring also depends on
constructor/configuration rules. Constructor injection remains plain Java; removing Spring
from an annotated class also requires removing/replacing the annotation dependency and wiring,
though its business behavior can remain directly testable.
`@Repository` can also enable exception translation when the corresponding post-processor is
configured; inspect active advice before treating a stereotype as discovery-only metadata.

The Java excerpts are partial examples; use the project's declared Java, Spring and test-library
versions and supply imports/collaborator types. The final class below assumes no subclass-based
proxy is required; adding transactional/cache advice changes that constraint.

```java
@Service
public final class PlaceOrder {                 // plain object, plain constructor
    private final Orders orders;
    private final PricingPolicy pricing;

    public PlaceOrder(Orders orders, PricingPolicy pricing) {
        this.orders = orders;
        this.pricing = pricing;
    }
}
```

Field injection without an explicit constructor/setter leaves dependencies inaccessible through
ordinary construction. It can still be unit-tested — with
`ReflectionTestUtils` or `@InjectMocks` — but only by reaching around the type's own
construction. A container can reject missing required collaborators and validate initialization
within its owned lifecycle; that does not make arbitrary `new` or premature exposure safe.
Prefer constructor injection when ordinary construction must establish required dependencies;
price managed-only construction and its tests explicitly
(`java-language`, dependency inversion).

**Verdict:** accept simple wiring where framework dependencies are permitted. Prefer constructor
injection for required collaborators; do not duplicate DI solely for portability.

## `@Transactional` and other declarative behaviour

`@Transactional`, `@Cacheable` and proxy-based retry attach behavior through interception;
check the actual framework/module and mode. `@Scheduled` registers tasks through a bean
post-processor, rather than advising every call. Calling its method directly does not schedule
it. Their syntax may be cheap to move while timing, failure and lifecycle semantics are not.

Two properties are worth knowing regardless of the coupling question, because both cause
silent failures:

- **Self-invocation bypasses default Spring proxy advice.** A method calling another method on `this` does not
  go through that proxy, so the annotation on the callee does nothing in proxy mode. AspectJ mode
  and calls through an injected/exposed proxy behave differently. This is a common
  cause of "the transaction annotation is there but nothing rolled back"
  (`enterprise-application-architecture` (Transactions)).
- **Invocation and propagation determine the boundary.** A repository method can execute many
  queries and join an outer transaction; separate repository calls are not automatically one
  atomic use case. A proxied synchronous controller transaction normally ends on method return,
  before later response serialization; reactive/asynchronous paths differ. Trace the actual
  transaction, persistence context and connection separately. A service boundary commonly
  makes a multi-repository use case explicit
  (`enterprise-application-architecture` (Service layer)).

**Verdict:** prefer an application-service boundary for use-case transactions; repository defaults
can remain valid for local operations. Verify rollback/propagation and external-call timing.

## Persistence annotations on domain types

This is the decision that generates the most argument and has the most context-dependent
answer.

**One model — the entity is the domain type.** `@Entity`, `@Column` and the rest sit on the
class that carries the business rules.

- Cheaper: one model, one place to add a field, no mapper.
- The coupling is mostly metadata, and metadata survives a lot: a JPA provider swap keeps
  these annotations, since they are Jakarta Persistence, not Hibernate.
- Real costs are not only portability but persistence semantics: provider/spec-version constraints
  on construction and proxying can weaken ordinary construction paths; hydration may bypass public
  factories; lazy proxies can escape into business code; equality can become tangled with identity.
  Encapsulation and validation are still possible, but every reconstitution path must preserve them.

**Two models — a domain type plus a separate persistence entity.**

- Buys: a domain type that is immutable, validating, final where it wants to be, and readable
  without knowing the schema.
- Costs: mapping and a second representation to maintain when a change crosses the boundary.
  This is the cost that gets omitted when the choice is argued on principle
  (`enterprise-application-architecture` (Structural mapping)).

Keep access ownership separate from the number of object representations. Active Record
puts persistence behavior on the object; Data Mapper manages persistence externally
(`enterprise-application-architecture` (Data source patterns)). A directly mapped JPA domain entity without persistence methods is
already Data Mapper-style. A second domain/persistence representation is an additional
isolation decision, priced below; it is not required to adopt Data Mapper.

```text
Is the domain logic rich — invariants, state machines, rules that
change independently of the schema?
        no  → favor one persistence/domain model unless schema ownership,
              security or independently evolving contracts justify separation
              (Domain logic).
        yes ↓

Does the actual mapping distort the domain's invariants or couple
independently owned/evolving contracts that need separation?
        yes → compare two models with a narrower mapping seam;
              price translation and consumer changes, not table count.
        no  ↓

Will the invariants tolerate the target provider/specification's construction,
hydration, persistent-state and identity requirements?
        yes → one model, with the requirements accepted deliberately.
        no  → two models. This is the strongest case: the domain type
              cannot be correct AND be an entity.
```

Several tables do not alone require two object models: persistence mappings can represent
associations or secondary tables. Check the actual mapping and reconstitution paths before
claiming that a separate model is necessary or cheaper.

The rung this really sits on is not "annotations present" but **"can persistence concerns
change the domain's shape"**. `@Column(length = 40)` on a field is metadata. A `@PrePersist`
callback that assigns a business identifier, or a rule expressed as a lazily-loaded
collection's contents, is the model leaking.

## The base-class trap

Prefer composition when business code does not need the inherited framework lifecycle.

```java
// Review: inherits support lifecycle and protected API.
// It remains directly constructible and configurable in a plain test.
public class OrderService extends JdbcDaoSupport { }
```

Spring Framework 7.0 deprecated `JdbcDaoSupport` for removal in favor of injecting
`JdbcTemplate` or `JdbcClient`. Check the target version and inherited behavior before migrating;
the example remains a review target, not a reason to upgrade the project.

Reasons, in order of importance:

1. Java has single class inheritance; the current superclass constrains other inheritance choices.
2. The superclass's lifecycle, state and protected surface become part of your class, and
   can change with an upgrade (`java-language`, composition over inheritance).
3. Migration must inspect inherited behavior and caller type dependencies. A delegate or adapter
   can permit subclass-by-subclass migration; shared superclass contracts may require coordination.

Check whether the target framework offers a compositional alternative that preserves the
needed lifecycle and protected behavior before replacing the base class.

**The exception that is fine:** framework-provided base classes in _test_ code and in
_adapters_ you would rewrite anyway. The cost is bounded because the blast radius is.

## Serialisation annotations

`@JsonProperty`, `@JsonIgnore` and their relatives on a domain type couple the domain's shape
to an external contract, which is a coupling to a **consumer**, not merely to a framework.
Renaming an implicitly exposed property can break an API; an explicit stable `@JsonProperty`
name can preserve it. Verify actual serialized output and consumer compatibility.

This is why the DTO is usually worth its cost even when a separate persistence model is not:
the wire contract genuinely evolves independently of the domain, has its own compatibility
rules, and is read by parties you cannot refactor (`enterprise-application-architecture` (Remote Facade and DTO),
`distributed-systems` (RPC and API contracts)).

Determine ownership and compatibility for both boundaries: shared or externally owned schemas
can be just as constrained as published APIs.

## Enforcing the decision

Automate the decision where static structure represents it faithfully. Semantic boundaries still
require review and behavioral tests. For the ArchUnit 1.5.0 excerpts below, verify import
and selection coverage as in [Boundary tests](../testing/boundary-and-contract-tests.md).

```java
@Test
void domainAvoidsListedFrameworkPackages() {
    JavaClasses classes = new ClassFileImporter()
            .withImportOption(new ImportOption.DoNotIncludeTests())
            .importPackages("com.example");

    noClasses().that().resideInAPackage("..domain..")
            .should().dependOnClassesThat()
            .resideInAnyPackage(
                    "org.springframework..",
                    "com.fasterxml.jackson..",
                    "tools.jackson..",
                    "jakarta.servlet..")
            .check(classes);
}
```

This one-model policy permits `jakarta.persistence` and excludes only the listed packages.
Check the actual namespaces on upgrade. [Jackson 3.0](https://github.com/FasterXML/jackson/wiki/Jackson-Release-3.0)
moved databind to `tools.jackson` while retaining `com.fasterxml.jackson.annotation`.
A rule matching only the older prefix can miss a field of type
`tools.jackson.databind.ObjectMapper`. Exercise a forbidden dependency for each relevant
namespace and a permitted JPA annotation. A passing rule cannot exclude other serializers
or reflective access.

The next partial rule checks the raw return type of public web methods. Supply the
imported `JavaClasses classes` as a fixture field and statically import
`com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage`.

```java
@Test
void publicWebMethodsAvoidRawEntityReturnTypes() {
    methods().that().areDeclaredInClassesThat().resideInAPackage("..web..")
            .and().arePublic()
            .should().notHaveRawReturnType(resideInAPackage("..persistence.entity.."))
            .check(classes);
}
```

This rule misses `List<Entity>`, `ResponseEntity<Entity>`, reactive wrappers, parameters and
runtime serialization. Extend checks to generic type dependencies for the actual contract and
test wire output; test that the importer selected the intended classes and that a forbidden
fixture fails. In a one-model layout, entity packages may differ from `..persistence.entity..`.

## Quick placement table

| Construct                                | Domain type | Application service | Adapter / web | Test |
| ---------------------------------------- | ----------- | ------------------- | ------------- | ---- |
| Constructor injection                    | n/a         | yes                 | yes           | yes  |
| `@Service` / `@Component`                | no          | yes                 | yes           | —    |
| `@Transactional`                         | no          | **yes — here**      | no            | —    |
| `@Entity`, `@Column`                     | decision    | no                  | yes           | —    |
| `@PrePersist` containing a business rule | no          | no                  | no            | —    |
| Jackson annotations                      | no          | no                  | yes           | —    |
| Framework base class                     | no          | no                  | tolerable     | yes  |
| Reactive types in the signature          | no          | decision            | yes           | —    |

"decision" means both answers are defensible and the choice must be recorded, not defaulted.
The table is a suggested one-model policy, not a framework restriction; repository transaction
defaults and isolated adapter transaction boundaries can be legitimate exceptions.

## Sources and compatibility

- [Fowler: Active Record](https://martinfowler.com/eaaCatalog/activeRecord.html)
  and [Data Mapper](https://martinfowler.com/eaaCatalog/dataMapper.html): classify access
  ownership separately from a decision to introduce two object representations.
- [Spring bean declarations](https://docs.spring.io/spring-framework/reference/core/beans/java/bean-annotation.html)
  and [explicit container registration](https://docs.spring.io/spring-framework/reference/core/beans/java/instantiating-container.html):
  `@Bean`, XML and explicit registration are alternatives to component scanning.
- [Spring injection and initialization](https://docs.spring.io/spring-framework/reference/core/beans/factory-nature.html):
  initialization validation belongs to the container lifecycle, not arbitrary construction.
- [Repository stereotype](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/stereotype/Repository.html):
  exception-translation eligibility depends on configured post-processing.
- [Jakarta Persistence 3.2 SecondaryTable](https://jakarta.ee/specifications/persistence/3.2/apidocs/jakarta.persistence/jakarta/persistence/secondarytable):
  one entity can map to several tables; this API capability is not a guarantee about a project's invariants.
- [Spring scheduling](https://docs.spring.io/spring-framework/reference/integration/scheduling.html)
  and [caching](https://docs.spring.io/spring-framework/reference/integration/cache/annotations.html)
  (consulted for Framework 7.0.9): task registration versus interception; cache synchronization
  depends on the provider. Check the target version and configured interception mode.
- [Spring Data JPA transactionality](https://docs.spring.io/spring-data/jpa/reference/jpa/transactions.html):
  inherited repository configuration and outer facade transaction boundaries.
- [Spring Framework 7.0.9 JdbcDaoSupport source](https://github.com/spring-projects/spring-framework/blob/v7.0.9/spring-jdbc/src/main/java/org/springframework/jdbc/core/support/JdbcDaoSupport.java):
  deprecation since 7.0, explicit DataSource/JdbcTemplate configuration and inherited support
  contracts. This pinned example does not establish availability in every later release.
- [Spring Data Redis cache](https://docs.spring.io/spring-data/redis/reference/redis/redis-cache.html):
  locking/non-locking writers, null caching and TTL configuration; inspect the deployed provider.
