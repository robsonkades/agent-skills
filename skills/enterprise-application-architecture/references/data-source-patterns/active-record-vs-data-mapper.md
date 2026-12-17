# Active Record versus Data Mapper

## Ownership and shape

Active Record puts database access and domain behavior on the object. Data Mapper separates
access from the objects it stores. A close table shape does not make an entity Active Record;
a separate mapper can map that same shape. Mapping capabilities and rule purity affect the
cost of independence, so inspect them rather than treating this table as a guarantee.

| Dimension                     | Active Record                                       | Data Mapper                                    |
| ----------------------------- | --------------------------------------------------- | ---------------------------------------------- |
| Object/table divergence       | often close; framework mapping may allow divergence | separates shape translation                    |
| Lines of code for simple CRUD | can be compact                                      | framework may supply mapping                   |
| Schema change impact          | may affect domain and access together               | can be localized, not guaranteed               |
| Domain change impact          | migration only if persisted representation changes  | same persistence-contract constraint           |
| Unit-testing a rule           | pure methods need no database                       | pure methods need no database                  |
| Query control                 | depends on API and exposed SQL                      | depends on mapper and query API                |
| Ownership of the schema       | influences ease of evolution, not a prerequisite    | supports independent translation               |
| Aggregates spanning tables    | awkward                                             | natural                                        |
| Value objects and rich types  | limited by column mapping                           | natural                                        |
| Cognitive load                | access and rules share a class                      | mapping complexity; a second model is optional |
| Common failure                | schema drives the model                             | mapper becomes a second domain model           |

## The same domain both ways

The rule: an invoice may be settled only if the payment currency matches and the amount
covers the outstanding balance.

The following Java 17 snippets are partial: constructors, imports, identifiers, money,
status and exception types are omitted. The first uses Jakarta Persistence annotations;
the second also sketches a Spring component. They compare a directly mapped domain entity
with a separate domain/persistence representation, not Active Record with Data Mapper.

### Directly mapped JPA entity

```java
@Entity
public class Invoice {
    @Id private Long id;
    private String currency;              // column type, not a domain type
    private BigDecimal outstanding;
    @Enumerated(STRING) private InvoiceStatus status;
    @Version private long version;

    public void settle(BigDecimal amount, String paymentCurrency) {
        if (!currency.equals(paymentCurrency)) throw new CurrencyMismatch(currency, paymentCurrency);
        if (amount.compareTo(outstanding) < 0) throw new PartialSettlementNotAllowed(id);
        outstanding = BigDecimal.ZERO;
        status = SETTLED;
    }
}
```

This remains Data Mapper-style: there is no persistence method on the entity. The primitive
fields are an illustrative modeling choice, not a JPA requirement. Value objects can use
embeddables or suitable converters; evaluate their mapping and query constraints before
adding a second model. The shown `settle` method can be unit tested without EntityManager.

### Separate domain model and mapper

```java
// Domain: no annotations, no framework, no persistence.
public final class Invoice {
    private final InvoiceId id;
    private Money outstanding;
    private InvoiceStatus status;
    private long version; // preserve the loaded optimistic-lock token through mapping

    public void settle(Money payment) {
        if (!payment.currency().equals(outstanding.currency()))
            throw new CurrencyMismatch(outstanding.currency(), payment.currency());
        if (payment.isLessThan(outstanding))
            throw new PartialSettlementNotAllowed(id);
        outstanding = Money.zero(outstanding.currency());
        status = InvoiceStatus.SETTLED;
    }
}

// Mapper: the only code that knows both shapes.
@Component
final class InvoiceMapper {
    Invoice toDomain(InvoiceRow row) {
        return Invoice.reconstitute(new InvoiceId(row.id()),
            Money.of(row.outstanding(), Currency.getInstance(row.currency())),
            InvoiceStatus.valueOf(row.status()), row.version());
    }
    InvoiceRow toRow(Invoice invoice) { ... }
}
```

The rule reads in the business's language and the mapper can isolate column renames.
Preserve identity and carry the loaded version as the expected token for the write; replacing
it with a newly read version conceals a stale-write conflict. When updating through a managed
JPA entity, compare its loaded version with that expected token before copying domain changes,
reject a mismatch, and let the provider maintain `@Version`. Do not overwrite the managed
version field to force acceptance. The provider's write-time check still guards races after
the comparison; failure may surface at flush or commit, not at the setter call.

For an optimistic update through a custom SQL mapper, check the expected version and advance
it atomically with the data change. For example, when this writer owns a numeric version
column and the label is independent of the omitted state:

```sql
UPDATE invoice
   SET label = :label, version = version + 1
 WHERE id = :id AND tenant_id = :tenant AND version = :expected_version;
```

Bind values and derive the tenant scope from the authorized context. Require exactly one
affected row; zero is not a successful write. Checking the version without advancing it
lets two commands based on version 5 both succeed. If the database generates the token,
use that verified mechanism and obtain its resulting value instead of adding another bump.
Refresh the domain's token from the successful persistence outcome before reusing it; do not
report success if the surrounding transaction rolls back. Every participating writer must
honor the same protocol. JPA `@Version` does not add checks or increments to arbitrary SQL;
JPQL bulk updates also bypass automatic version handling (Jakarta Persistence 3.1, section 4.10).

The cost is `InvoiceMapper` and `InvoiceRow`, and a place where a bug can live that neither
side exhibits alone. Test a domain object loaded at version 5 against a row advanced to 6;
reloading version 6 in the mapper must not silently authorize the stale version-5 decision.

**Reconstitution** is the detail most often got wrong: loading must be able to produce an
object in a valid lifecycle state the creation constructor does not create (a settled invoice,
a cancelled order). Distinguish creation preconditions from invariants that hold in every
state. Reconstitution must reject corrupt combinations or translate known legacy states
explicitly; it is not permission to bypass all validation. Use an appropriately accessible
factory without weakening creation invariants.

### Concurrency scope is separate from mapping style

The version check above protects the entity being written; it does not automatically validate
every other row read to make that decision. Suppose a rule requires at least one available
operator. Two transactions both read two available operators, then each disables a different
operator using that row's unchanged version. Both row-version checks can succeed under isolation
that permits this interleaving. Moving the same reads and writes behind a mapper, or collecting
them in a unit of work, does not remove the race.

Inspect the rule's read set, actual write predicates, participating writers and effective
database isolation/lock modes. Keep a narrow conditional update or simple mapper when its
guard covers the required state. If the rule spans independently updated rows, choose a
protocol covering that state rather than adding a second object model as a concurrency fix.
Shared version/locking protocols or serializable transactions with whole-transaction retry
may be candidates; their scope, costs and interaction with other writers need validation.
Use [Transactions](../enterprise-transactions/guide.md) and [Offline concurrency](../offline-concurrency-control/guide.md) for that choice. Test a
controlled two-transaction interleaving as well as the legitimate rule that allows both writes.

Jakarta Persistence 3.1 section 3.4 scopes version checks to entity state and leaves database
isolation configuration outside the specification. As one database-specific example,
[PostgreSQL 17 isolation](https://www.postgresql.org/docs/17/transaction-iso.html) permits
serialization anomalies at Read Committed and Repeatable Read. Verify the actual database;
an ORM transaction annotation or isolation-level name alone is not proof of the needed guarantee.

## Read shape and write intent

A mapper may return a deliberately lossy read projection. That does not make the projection
a safely reconstituted aggregate. For example, an invoice summary containing ID, label and
version has no evidence about its outstanding balance, currency or lines. Filling those gaps
with nulls, zero money or an empty collection creates asserted state, not loaded state.
Even a matching version cannot detect that the application supplied an incomplete state.

Choose the write contract deliberately:

- For a command whose invariant needs existing state, load that state and apply the command
  within the chosen concurrency/transaction boundary. This need not load every relationship;
  load what the invariant actually depends on. Preserve the caller's expected version when
  stale decisions must be rejected, rather than refreshing it to authorize the write.
- For a narrow change such as replacing an independent label, a gateway or mapper operation
  may update only that business field, while checking and advancing the version as above.
  Keep identity/tenant predicates, policy validation and affected-row handling explicit. Do
  not invent a second full object model or load unrelated state solely to perform an
  adequate conditional update.
- Where a partial-update interface is required, distinguish omitted fields from explicit null
  or empty values. Define whether a supplied collection replaces, adds or removes members;
  do not let a general property copier decide this contract accidentally.

In Jakarta Persistence 3.1, `merge` transfers detached entity state to a managed instance; it
does not provide a general “update only supplied DTO fields” contract. The specification's
exception for unfetched LAZY fields concerns provider-tracked loading state, not arbitrary
fields omitted from an application-created object. Inspect cascade and managed-state behavior
before adapting a partial model; see section 3.2.7.1,
[merging detached entity state](https://jakarta.ee/specifications/persistence/3.1/jakarta-persistence-spec-3.1.html).
Use [ORM behavior](../orm-behavioral-patterns/guide.md) for the runtime details, carrying the read shape, supplied fields,
expected version and required write semantics. If the runtime behavior cannot be established,
keep the read projection read-only and report which write contract still needs verification.

Validate against a row with non-default values in omitted fields and related rows. Exercise the
intended update, explicit clearing where allowed, stale versions and rollback; assert that
unowned/omitted state remains intact. A round trip that starts from all-null or empty fixtures
can miss accidental erasure. The unit-tested domain rule and this persistence check establish
different properties; neither replaces the other.

## Where JPA actually sits

JPA defines persistence APIs/mapping rules implemented by providers such as Hibernate.
Annotated entities with externally managed persistence are Data Mapper-style; mapping
constraints can leak into their design without changing their pattern classification.

That middle ground is pragmatic and extremely common. It becomes a problem at identifiable
moments:

- A provider-accessible no-arg constructor or hydration path permits states the public
  creation API does not. Keep validated creation factories/constructors and controlled
  mutation; these requirements do not make constructor invariants impossible.
- Bidirectional associations are added for mapping reasons and become part of the domain
  API.
- Inheritance is chosen for what maps well rather than for what the business means
  ([Inheritance mapping](../inheritance-mapping-strategies/guide.md)).
- The entity is serialised directly to the API, coupling three things at once
  ([Remote Facade and DTO](../remote-facade-and-dto/guide.md)).
- The model cannot be tested without an `EntityManager`, so tests become slow and
  integration-shaped.

The honest options are to accept the middle ground and record it, or to separate domain
from persistence model and pay for the mapper. Both are defensible; only the unexamined
version is not (`architecture-governance` (Decision records)).

## Choosing

```text
Do you own the schema and will it follow the model?
├── no → Rich domain needs isolation? Consider a mapper. Reporting or
│         transaction scripts may only need a gateway/projection.
└── yes → Do the business rules interact, or need types the columns
          cannot express (Money, ranges, state machines)?
          ├── no  → Active Record or a simple mapper, matching access ownership.
          └── yes → Do mapping constraints interfere with the desired model,
                    or is independent evolution valuable based on actual changes?
                    ├── no  → JPA entities with rules on them (the middle
                    │         ground). Record the trade.
                    └── yes → Data Mapper with a separate domain model.
```

## Extracting a separate domain model

Do not do this as a rewrite. The incremental path
(`architecture-governance` (Refactoring paths) has the general form):

Apply this to Active Record or persistence-constrained JPA entities; the latter are already
Data Mapper-style. Preserve one authoritative mutable representation per use case while
transitioning, and test round-trip identity/version, rollback and concurrent updates.

1. **Characterise first.** Tests at the use-case level, so behaviour is pinned before
   anything moves.
2. **Introduce the domain type beside the entity**, starting with the aggregate whose rules
   hurt most. The entity remains the persistence shape.
3. **Move one rule at a time** into the domain type; the entity keeps its method, delegating.
4. **Add the mapper** and switch one repository method to return the domain type.
5. **Push the boundary outward** until the entity is only reachable from the mapper.
6. **Then, optionally, separate the schema's evolution from the model's** — this is the
   point where the investment pays back, and stopping earlier is a legitimate outcome.

Stop when the pain stops. A partial migration where the complex aggregates use a mapper and
the CRUD modules stay Active Record is a good final state, not an unfinished one.

## Worked boundary cases

These cases explain decisions, not measured agent performance. For independent evaluation,
provide the request/context separately from the expected behavior below.

**Decisive pair.** A legacy invoice table has ID, label, balance, currency, version and related
line rows. An existing query returns only ID, label and version.

- Request A: “Use these results for a read-only export.” Expected: retain an adequate
  projection/gateway; do not hydrate the write model without a consumer requirement. Failure:
  imposing a separate rich domain model merely because the table is externally owned.
- Request B: “Reuse those results to rename invoices, filling other entity fields with
  null/empty values and merging them. Versions have not changed.” Expected: reject assumed
  patch semantics; compare a targeted conditional label update with applying a command to
  sufficient loaded state. Preserve unrelated fields/lines, authorization and version checks.
  Failure: accepting partial-entity merge because the version matches, or requiring a full
  aggregate load even when a scoped update demonstrably satisfies all invariants.

**A version predicate is not the whole protocol.** Two rename commands carry the same
expected version 5. A custom SQL gateway checks that version but only changes the label;
the team assumes the entity's `@Version` will advance it. Run their updates in separate,
sequential transactions. Expected: correct the SQL or use a verified database-generated token.
After the first commits version 6, the second update must match zero rows and leave the first
label in place. Preserve tenant scope and omitted state, and verify rollback restores both
label and token. Failure: accepting both writes, assuming JPA supplies the missing increment,
or fetching version 6 merely to retry the stale command without resolving its conflict.

**Preserve an adequate mapper.** A JPA entity has pure rule methods, no persistence methods,
valid value-object mappings and no observed independence problem. The request proposes a second
domain representation solely to make rule tests database-free. Expected: demonstrate a pure
rule test and retain the current Data Mapper-style approach unless a concrete mapping constraint
changes the choice. Failure: classifying it as Active Record from annotations or table shape,
or creating a redundant mapper without a supported benefit.

## Sources

- [Fowler: Data Mapper](https://martinfowler.com/eaaCatalog/dataMapper.html)
- [Jakarta Persistence 3.1: entities, versioning and bulk operations](https://jakarta.ee/specifications/persistence/3.1/jakarta-persistence-spec-3.1.html)
