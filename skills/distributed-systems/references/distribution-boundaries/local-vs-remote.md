# Local versus Remote Boundaries

## The arithmetic that makes a remote interface different

A partial Java illustration (domain types omitted) that reads naturally:

```java
Customer customer = customers.byId(id);
Address address = customer.billingAddress();
List<Order> recent = orders.recentFor(customer.id(), 10);
Money outstanding = invoices.outstandingFor(customer.id());
```

Local dispatch can be cheap; these methods may still do expensive database or I/O work.
If four sequential remote calls each add 1 ms of transport overhead, that adds 4 ms before
work and queueing. For four independent calls each with a 1% probability of exceeding a
40 ms threshold, the probability at least one exceeds it is `1 - 0.99^4 = 3.9404%`.
This does not determine the composite p99: measure the joint latency distribution and
critical path. These are illustrative assumptions, not benchmark results.

Now put it in a loop over 50 customers on a list screen: 200 remote calls, and a page that
is fine in the developer's test with three rows.

One candidate remote shape is:

```java
CustomerSummary summary = customerApi.summary(id);   // one round trip, one payload
```

That is a Remote Facade, and the payload is a DTO shaped by what the caller needs
(`enterprise-application-architecture` (Remote Facade and DTO)). It is a different interface from the local one on purpose —
an interface shared with a local implementation must still expose remote failure and
latency semantics. Consider batching the list use case too; one call per customer still
means 50 calls. Balance payload size, pagination and freshness against round trips.

## Failure modes a local call does not have

```java
// Partial Java illustration: even local code can block or throw after a mutation.
inventory.reserve(orderId, lines);

// Remote: at least six.
inventoryClient.reserve(orderId, lines);
//  1. success
//  2. failure, reported                → inspect contract for partial effects
//  3. timeout, work NOT done            → usually indistinguishable from 4
//  4. timeout, work DONE                → retry duplicates unless idempotent
//  5. success reported, response lost   → same as 4
//  6. hang beyond the deadline          → the caller's thread and pool are the casualty
```

Cases 3–5 require safe repetition or outcome reconciliation before retrying a write
([Idempotency](../idempotency/guide.md)); a timeout alone does not establish that nothing happened. Case 6 is why
every remote call needs a timeout within
the caller's own deadline ([Timeouts and deadlines](../timeouts-and-deadlines/guide.md)). A remote call with no timeout is not a
slow call; it is an availability incident waiting for the downstream to hang.

## Trust at the new entry point

An in-process operation may rely on a guard in its only caller. Extraction creates a new
reachable entry point: inspect gateways, service callers, batch jobs and message consumers
before assuming that guard still covers every path. Separate service identity from any
end-user delegation and tenant/resource authority. Caller-supplied identity headers are
claims until their issuer, integrity and permitted delegation are established. Encryption
or membership in the internal network does not settle those questions.

Reuse verified project controls. Edge-only enforcement can fit a controlled topology when
bypass is prevented and all required rules are enforced; do not invent that guarantee or
require a duplicate policy engine everywhere. The resource operation must remain protected
across every reachable path, including retries and alternative transports. OWASP's
[microservices security guidance](https://cheatsheetseries.owasp.org/cheatsheets/Microservices_Security_Cheat_Sheet.html)
distinguishes edge enforcement, service enforcement, identity propagation and service
authentication; choose from the actual trust model, not a transport name.

For a protected operation, include a direct call with forged actor/tenant claims and a
valid caller targeting another tenant's resource without permission in acceptance checks.
Both must be denied under the stated access contract. Pass reachable paths, trusted identity sources, resource
rules and these cases to [RPC and API contracts](../rpc-and-api-contracts/guide.md) for the wire contract, or
`java-language` (application security basics) for code-level enforcement. If unavailable, retain those
required properties and mark enforcement unverified; do not substitute new crypto or a
framework upgrade. This guide defines the boundary obligation, not security configuration.

## The module as rehearsal

Rehearsing responsibilities in a module lets code-only boundary changes remain local.
Persisted data and contracts consumed outside that module can still require migration,
even in one process; remote extraction also adds protocol and release coordination.

```text
Stage 1   Package/module with a published surface; in-process calls.
          Check code ownership and existing data/contract migration needs.

Stage 2   Same surface, but calls go through an interface with an
          in-process implementation. Data ownership enforced: only this
          module writes its tables.
          Exercise the boundary before adding transport when feasible.

Stage 3   Introduce a remote adapter and review caller contracts for
          deadlines, unknown outcomes, idempotency and compatibility.
          Wrong boundary costs: migration and coordination; downtime is a risk.
```

Prefer this rehearsal when feasible; record why a regulatory, runtime or migration
constraint requires a different sequence. Observe representative changes and workloads,
not an arbitrary month. Frequent coordinated edits can expose misplaced responsibilities;
a feature intentionally spanning both sides is not sufficient evidence of a wrong boundary.

## The distributed monolith

Detectable, and worth checking before adding the next service:

| Symptom                                                 | What it means                                                                                 |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Services must be released in a specific order           | Check persistent lockstep versus a compatible expand/contract migration                       |
| A feature routinely requires a PR in three repositories | Inspect responsibility placement and causes of cochange                                       |
| Services share a database or read each other's tables   | Distinguish shared infrastructure from private-schema/write coupling                          |
| A shared library of DTOs must be upgraded in lockstep   | Compile-time coupling reintroduced over the network                                           |
| One service down means the whole system is down         | That path has a required dependency; assess whether isolation was promised                    |
| Integration testing requires the whole system running   | Check whether component/contract tests can cover more; some end-to-end tests remain necessary |
| A "service" has no data of its own                      | Stateless compute can still justify scaling or isolation; inspect its driver                  |

These are investigation prompts, not a score or automatic merge rule. Compare measured
deployment friction, incidents and operating cost with the stated gains. Options include
contract repair, responsibility/data changes, or merging services when migration cost is justified.

## When distribution is genuinely right

Not a rare case; just a narrower one than practice suggests:

- **Divergent resource profiles.** A report generator needing 60 GB of heap next to an API
  needing 512 MB. Co-located, the API is sized for the report.
- **Divergent scaling curves.** One component scaling with users, another with catalogue
  size, and the difference is an order of magnitude.
- **Real fault isolation with a real fallback.** A recommendation engine whose failure
  should degrade the page, not break checkout — provided the caller actually degrades.
- **Team autonomy.** Measured release coordination and ownership friction can justify
  separation; team count alone cannot.
- **Regulatory or data-residency isolation.** Map the actual requirement to storage,
  deployment and access controls; a process boundary alone may not satisfy it.
- **Technology fit.** A component that genuinely needs a different runtime.

Note that "scale" appears twice and neither is "we expect a lot of traffic". A single
process may serve the workload adequately. Identify whether CPU, memory, queueing or
storage is limiting it; service extraction alone does not remove a shared database bottleneck
(`java-performance` (Architecture costs)).

## Match isolation to the failure

Name the failure to contain and the operation that must remain available: a crashed JVM,
memory/CPU exhaustion, a failed host, or an unavailable shared database are different tests.
Map shared placement, CPU/memory/disk budgets, caller pools/queues and downstream capacity.
A process split can contain a process failure while retaining other shared failure paths.
Retain co-location when demonstrated isolation meets the stated scope; wider placement and
replication have costs and need a corresponding availability requirement.

For example, Kubernetes containers in one Pod are co-located on one node. Separate Pod names
also do not prove separate node placement or spare capacity after a node failure. Inspect the
actual placement, replicas, restart/readiness behavior and effective resource controls for
the target platform. Separate JVM heaps alone do not partition every resource or remove
a shared backend bottleneck. See the [Pod placement model](https://kubernetes.io/docs/concepts/workloads/pods/)
and [resource-management contract](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/).

In an isolated rehearsal, exercise the claimed failure under representative concurrent load
and check the protected operation's errors, latency and available capacity. Killing only the
callee JVM tests a narrower claim than losing its node. A successful fallback response also
does not prove unrelated calls retain capacity if they share exhausted pools or queues.
Use the [bulkhead guidance](https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead)
to identify that resource path; `java-concurrency` (Bulkheads) owns detailed admission
controls. With only a topology diagram or a narrower test, limit the isolation claim and
name the missing check rather than declaring the extraction's goal achieved.

## Running an extraction so it can be abandoned

Use this sequence when an in-process rehearsal is feasible. For direct extraction, preserve
the ownership and cutover checks while adapting the implementation sequence to its constraints.

1. **Enforce data ownership first**, in the monolith. Access to private tables goes through
   the owning module or an explicit supported contract. This can deliver value even if
   extraction stops here.
2. **Introduce the interface** at the intended boundary, with an in-process implementation.
3. **Check remote granularity.** Retain a suitable interface; coarsen or batch measured
   chattiness against payload, processing and consistency costs.
4. **Add a remote adapter** with explicit failure semantics. Canary reads where safe;
   write routing must preserve one authoritative owner per key and operation identity.
   Do not execute both old and new write paths as an unprotected comparison.
5. **Migrate data with a tested cutover plan.** Sequence backfill, change capture,
   reconciliation and writer handoff according to the storage topology. Prevent stale
   writers from accepting writes after handoff; define how rollback catches up new writes.

Steps 1–3 can improve the monolith even if extraction stops. Later rollback is conditional
on compatible data and contracts, reconciled writes and a tested ownership transfer; it
is not automatically reversible (`architecture-governance` (Legacy modernization)).

## Source

[Fowler on distributed objects and microservices](https://martinfowler.com/articles/distributed-objects-microservices.html)
explains why transparent remote objects and fine-grained calls are problematic. The
arithmetic here is an explicit model; the extraction sequence is conditional design guidance.
