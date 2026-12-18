# Optimistic and Pessimistic Offline Locks

## Optimistic offline lock

### The mechanism

Every update carries the version the editor started from; the update applies only if that
version is still current.

```sql
UPDATE customer_order
   SET ship_to = :shipTo,
       version = version + 1
 WHERE id = :id
   AND version = :expectedVersion;
-- affected rows = 0 → stale version, missing row, or another predicate rejected it
```

The predicate and affected-row check are the core of this single-row example. The check
and protected writes must be one atomic operation/transaction; a separate preliminary read
is insufficient. Related writes and invariant validation need the same authoritative
coordination, and a conflict must roll back the affected unit of work.

### Deletes and entity lifetime

When deletion means "delete the revision I reviewed", carry that original version too:

```sql
DELETE FROM customer_order
 WHERE id = :id
   AND version = :expectedVersion;
-- require one affected row; zero is not proof that this request deleted anything
```

Apply the same conflict/missing-row contract and transactional protection to related
changes. A separately authorized "delete whatever exists now" command is a different
intent; do not silently substitute it for a snapshot-protected delete. JPA checks the
version of a versioned entity when removing it, but loading the latest entity first still
requires comparing the editor's original version, just as for an update
([Jakarta Persistence 3.2, section 3.5.1](https://jakarta.ee/specifications/persistence/3.2/jakarta-persistence-spec-3.2.html#a2056)).

Check token lifetime when identifiers can be reused or old state restored. If an editor
read `(id=42, version=0)`, then that row is deleted and a replacement is inserted with
the same pair, the old update or delete predicate matches the replacement. A version
column alone cannot distinguish these lifetimes. Preserve a non-reused entity identity,
or carry and atomically check a generation as well as the per-generation version; a
natural/business key need not be that identity. Soft delete and restore must participate
in invalidating stale snapshots rather than resetting the token. Existing non-reused
identities and advancing versions need no additional generation scheme. Test the actual
recreation/restore paths when they exist; do not infer their behavior from ordinary ORM
updates.

### In JPA

```java
@Entity
public class CustomerOrder {
    @Id private Long id;
    @Version private long version;      // Hibernate adds the WHERE clause and the check
    // ...
}
```

The editor's original version must travel to the client and back. Re-reading on submission
alone loses the precondition from the earlier edit. Compare the client's version with
the loaded version, then protect the interval between that comparison and the write.

The partial DTO below assumes the request boundary rejects an omitted or null version
before this method runs. A primitive `long` cannot distinguish absence from a bound zero;
zero may be a valid version, so rejecting every zero is not a substitute. Inspect the actual
decoder's required-property and null handling, or use a nullable transport field with an
enforced required-value check. For example, [Jackson 2.18's defaults](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-2.18.0/src/main/java/com/fasterxml/jackson/databind/DeserializationFeature.java)
can substitute primitive defaults for missing creator properties or JSON null. Validate the
project's resolved configuration; never fill a missing precondition with the current version.

```java
public record UpdateOrderRequest(String shipTo, long version) { }

@Transactional
public void updateShipping(OrderId id, UpdateOrderRequest request) {
    CustomerOrder order = orders.byId(id).orElseThrow();
    if (order.version() != request.version()) {         // fail early, with a good message
        throw new StaleOrder(id, request.version(), order.version());
    }
    order.changeShippingAddress(request.shipTo());       // a versioned UPDATE checks for races
}
```

Assigning the existing address can leave the order unchanged. A flush can then issue
no order update and perform no write-time version check. See the conditional update in
[Hibernate 6.6.33's flush listener](https://github.com/hibernate/hibernate-orm/blob/6.6.33/hibernate-core/src/main/java/org/hibernate/event/internal/DefaultFlushEntityEventListener.java).
A pure no-op may be acceptable if the contract requires nothing beyond the initial check.

If a dependent write, such as a shipment request, requires the order revision to remain
valid, protect that read in the same transaction. For a versioned managed order, consider
`EntityManager.lock(order, LockModeType.OPTIMISTIC)` for explicit verification, or
`OPTIMISTIC_FORCE_INCREMENT` when the operation must advance the revision. Check through
commit because detection may be deferred. Neither mode supplies the client's original
version or protects an arbitrary [invariant over other rows](lock-granularity-and-implicit-locks.md).

Over HTTP, the natural carrier is a conditional request: `ETag` on the read,
`If-Match` on the write, and `412 Precondition Failed` on conflict. That maps the pattern
onto a standard precondition enforced by the origin server; intermediaries may ignore it
([Remote Facade and DTO](../remote-facade-and-dto/guide.md)).

For a snapshot-protected edit, require the concrete version or usable entity tag from the
editor's read. `If-Match: *` is a valid HTTP existence condition; it does not compare that
snapshot with the current state. Document its rejection as insufficient for this endpoint's
edit contract rather than pretending the wildcard failed merely because the version changed.
Presence-only or deliberate last-write-wins operations have a different contract.

### Presenting the conflict

Reject an absent required precondition before mutation. When the API requires `If-Match`,
HTTP [428 Precondition Required](https://www.rfc-editor.org/rfc/rfc6585.html#section-3) expresses
that missing-condition policy and should explain how to resubmit. It is distinct from a
supplied condition that fails; a missing body version follows the API's input-validation
contract. Preserve established error contracts unless changing them is in scope.

Return a stable conflict code and authorized recovery information. Use 412 when an
`If-Match` precondition fails (strong ETag comparison); a business version supplied in a
request body may instead use the API's documented 409 conflict contract. Do not map every
optimistic failure to 409 regardless of the conditional request.

[RFC 9110, section 13.1.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1)
also permits a success response when the origin verifies that the requested state change
already succeeded. This narrow already-applied case is not permission to ignore a stale edit.

An exception may not contain the current database version. Roll back first; if useful,
read it again in a fresh transaction, with normal authorization, and label it as the state
observed by that later read. Preserve the user's submitted work for reload or merge.

Field-level merge needs the original base, current state and proposed changes. Disjoint
fields can still participate in one invariant. Revalidate the combined result, then use
a version predicate against the current state used for the merge; another writer can race
the merge itself.

### Retry: the safe and unsafe forms

A retry that reloads and overwrites with a stale full-state request loses updates.
Reapplying an intent such as "add credit" is only conditionally valid: account status,
limits and other invariants must be checked again. Increments, appends and state transitions
are not automatically safe to retry.

Put a bounded retry with jitter outside the transaction. Each attempt must use a fresh
transaction and persistence context; confirm Spring interceptor ordering and proxy invocation
rather than assuming colocated `@Retryable` and `@Transactional` annotations establish it.
Do not reuse a rollback-only transaction after an optimistic failure.

Retry only known rolled-back work whose intent remains valid. External effects and an
uncertain commit require idempotency or reconciliation, not blind reapplication
(`distributed-systems` (Idempotency), Retries and backoff).

## Pessimistic offline lock

### When it earns its place

Consider checkout when losing the work is expensive: a long form, document, manual
reconciliation or case. It can expose contention before the work begins. Compare waiting
and abandonment recovery with validated merge/collaboration; expensive work alone does not
make exclusive checkout the right experience.

### The lease protocol

Use a unique resource key, owner, acquisition time, expiry and a fresh acquisition token.
Owner identity alone cannot distinguish an old browser tab from a new lease by the same
user. The following is a protocol sketch, not portable executable SQL:

1. Acquire an absent or expired resource atomically using the database's documented
   conditional update/insert semantics and unique constraint. Choose an authoritative
   time source and define its clock assumptions; independent application clocks can
   disagree about expiry.
2. Commit acquisition before reporting success. A conflict means busy or a bounded retry
   in a fresh transaction, according to the database's error semantics.
3. Renew only the matching token while it is still unexpired. Release only the matching
   token. Inspect affected-row counts; an old release must not delete a successor's lease.
4. On save, validate token and expiry together with the data write, using a short database
   transaction that serializes against takeover (for example, locking the lease row until
   commit). Check the editor's original data version and domain invariants too. A check
   in one transaction followed by a write in another leaves a race.
5. If a separate resource accepts the effects, require that resource to reject obsolete
   fencing generations. A random acquisition token or a TTL alone is not a monotonic fence;
   generations must not reset when lease rows are deleted.

For a separate coordination service or cross-resource enforcement, use
`distributed-systems` (Locks and leases). The row-based protocol here is one implementation; naming
an owner in another store does not make its check atomic with this database write.

A single `MERGE` is not a portable successful-acquisition guarantee. For example,
[PostgreSQL 17 MERGE](https://www.postgresql.org/docs/17/sql-merge.html) can raise a uniqueness
violation for concurrent insertion; its behavior differs from `INSERT ... ON CONFLICT`.
Verify the chosen dialect and isolation level with two competing sessions, including expiry
takeover and failed acquisition. A unique key alone does not validate the protected write.

### Recovery and renewal

Show the owner and acquisition time, and provide authorized, audited administrative recovery.
A lease needs expiry and safe renewal. A durable checkout can instead require explicit
release plus administrative recovery; it makes a different abandonment trade-off.

Short TTLs with heartbeats shorten crash recovery but increase false expiry during pauses,
network loss or browser suspension. Choose the TTL from those conditions, test takeover,
and tell the old editor that ownership was lost. Neither a long TTL nor renewal removes
the need to reject stale owners.

### A held database transaction has a different lifetime

`SELECT ... FOR UPDATE` at the start of an interaction and a commit after the user submits
can hold a connection and row lock for the whole interaction. If ten editors occupy all ten
connections of a shared pool, other operations requiring that pool must wait, time out or
be rejected; requests using other resources need not stop. Long transactions also affect
lock contention, snapshot retention and recovery according to the database and workload.

An offline checkout records ownership in an application-managed authority, such as the
lease row above or a coordination service with enforced protected writes. A deliberately
long database transaction is a different design choice: justify its bounded lifetime,
capacity and failure recovery instead of assuming either impossibility or free protection.

`SELECT ... FOR UPDATE` remains correct for its own purpose: serialising a short
read-then-write **inside a single transaction** ([Transactions](../enterprise-transactions/guide.md)).

## Proving it works

Select the recipe that tests the claimed change; reuse adequate matching results and report
what remains unverified. For database/provider behavior, use the deployed stack with
independent persistence contexts and real transactions. A narrow explanation does not
require all recipes. These are integration-test recipes, not an already executed test suite:

1. **Stale client:** commit B's edit from v7, then submit A's different edit carrying v7.
   Reject A and preserve B. This tests the client-version contract.
2. **Required precondition:** exercise the real request binding with missing and null body
   versions against a row whose valid version is zero; reject both without a write. The same
   otherwise-valid request with explicit zero must remain eligible to succeed. For an API
   requiring a specific `If-Match` validator, also test an absent header, a wildcard and a
   stale concrete tag against their distinct documented responses; none may silently replace
   a snapshot-derived edit's precondition with the current version.
3. **Flush race:** load v7 in two separate transactions, synchronize after both loads and
   before either flush, then change to distinct addresses. Let both attempt commit and assert
   exactly one commits; inspect the final address and advanced version in a third fresh
   transaction. A barrier before entering the service is insufficient to guarantee both
   reads occurred before either write.
4. **Child race:** edit scalar fields on two existing children under the same root version;
   assert one transaction fails and the aggregate invariant holds. Separately test collection
   membership changes and bulk/native paths.
5. **Expired lease:** acquire token A, expire it, acquire B, then attempt A's renewal,
   release and save. All must fail without changing B's ownership or protected data.
6. **Delete and recreation:** after B commits an update, A's delete carrying the old
   version must leave B's revision intact. Where deletion/recreation or restore exists,
   retain an old client's token across that lifecycle and prove that both its update and
   delete are rejected. A fresh token for the replacement must remain usable.
7. **Read/version pairing:** pause the original edit load between its state and version
   queries while another participating writer commits. An old state paired with a new
   token must not authorize a stale save. Compare the actual snapshot/guard protocol and
   an uncontended load; a barrier only at the eventual save misses this failure.
8. **Unchanged root with a dependent write:** let A check v7, then B change the address
   and commit v8. A assigns its original address and queues a shipment in the same database.
   If shipment requires v7, verify a conflict and no committed shipment from A. Repeat with
   a changed address and without B. Inspect SQL and final state in a fresh transaction.

Bound waits and database lock/statement timeouts. On failure, release barriers, roll back
transactions and stop owned executors so a broken locking protocol cannot hang the suite.
Do not count a successful flush as a successful commit.

JPA snippets here are partial application code using Java records (Java 16+, commonly
Java 17 projects) and an existing JPA/Spring stack. Inspect the project's actual Java,
namespace, provider and database versions; no upgrade is implied. The locking and bulk
operation contracts are documented in
[Jakarta Persistence 3.2, sections 3.5 and 4.11](https://jakarta.ee/specifications/persistence/3.2/jakarta-persistence-spec-3.2.html).

The business/system transaction distinction and atomic validation requirement are described
by [Optimistic Offline Lock](https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html)
and the coordination trade-off by [Pessimistic Offline Lock](https://martinfowler.com/eaaCatalog/pessimisticOfflineLock.html).
