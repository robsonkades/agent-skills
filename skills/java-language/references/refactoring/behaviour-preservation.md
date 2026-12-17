# Behaviour preservation: what "same" means, and what the compiler cannot tell you

Compiling proves nothing about behaviour, and a green suite proves only what the suite
observes. This file is the pre-flight: decide which dimensions of behaviour a step can
touch, get the evidence those dimensions need, and recognise the cases where neither the
compiler nor the tests can see the change. Contract-level compatibility — binary, source,
published API, class↔record — is `compatibility.md`, which is also the single home for
where a refactoring must stop.

## Dimensions of observable behaviour

"Same return value" is one row. Name the rows the step can touch in the commit message;
rows you do not name, you are claiming it cannot touch.

| Dimension                    | Changes silently when                                                                                                                                                                                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Return value                 | rounding, ordering, or a null/empty distinction is reshaped                                                                                                                                                                                              |
| Numeric promotion            | an extracted sub-expression's declared return type differs from the type it had in place — `int` arithmetic in a `long` context stops overflowing, or starts                                                                                             |
| Exception **type**           | a wrapper is added or removed; a hand-rolled check replaces a library call                                                                                                                                                                               |
| Which failure wins           | validation is reordered, or a loop is split so a later element now fails first                                                                                                                                                                           |
| Side-effect **order**        | Slide Statements, Split Loop, Split Phase, moving work out of a lock or a transaction                                                                                                                                                                    |
| Replay / duplicate behaviour | side effects are reordered behind an at-least-once boundary — redelivery now re-does a different prefix (idempotency, distributed-systems (Delivery semantics))                                                                                          |
| Number of collaborator calls | a query is hoisted out of a loop (fewer), or a temp becomes a query (more)                                                                                                                                                                               |
| Transaction boundary         | code moves across a proxy or a `@Transactional` edge; flush timing shifts                                                                                                                                                                                |
| SQL emitted                  | fetch strategy changes — snapshot timing, result cardinality and pagination (collection fetch joins can force in-memory pagination or configured rejection); lock footprint depends on actual SQL, engine and isolation, including ordinary reads/writes |
| Events emitted               | count, order or payload shape after extracting or merging a publisher call                                                                                                                                                                               |
| HTTP status / headers        | an exception type now maps to a different handler                                                                                                                                                                                                        |
| Logs and metrics             | a message an alert greps for is reworded; a counter moves to a new place                                                                                                                                                                                 |
| Timing                       | work moves in or out of the synchronous path                                                                                                                                                                                                             |
| Resource lifecycle           | a stream, connection or session closes at a different point                                                                                                                                                                                              |
| Identity vs equality         | a class that relied on identity equality becomes a record                                                                                                                                                                                                |
| Iteration order              | `HashMap` replaces `LinkedHashMap`; a stream is parallelised                                                                                                                                                                                             |
| Memory visibility            | a field read is cached in a local; a statement leaves a `synchronized` block                                                                                                                                                                             |

A log line an operational alert is keyed on is a contract. So is a metric on a dashboard
someone pages from, and a partition or routing key derived from a field's name or value —
changing that one splits an entity's messages across partitions and loses per-key ordering
for the whole transition (java-performance (Structured logs), Metrics,
distributed-systems (Message ordering)).

## Risk classification

**Look up the boundary the change crosses, not the technique.** The same Slide Statements
is Low inside a method body and High when it leaves a `synchronized` block; the same Move
Method is Medium between two plain classes and High when either side is a proxied bean.

| Risk       | Widest boundary crossed                                                                                                                                  | Evidence required before commit                                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Low**    | One method body; only locals and one class's private state. Slide Statements only within one lock scope and one `try`                                    | Compiles; recorded baseline unchanged; focused tests for any return, failure, ordering or numeric dimension the step can affect            |
| **Medium** | One package; every caller compiles in this build and no framework reaches the symbol by name                                                             | The above, plus the caller set closed (below), plus a characterisation row for every branch of the moved code that no existing test covers |
| **High**   | A proxy, a lock, a transaction, a persistence mapping, a serialised or wire form, a published signature, an inheritance hierarchy, or a process boundary | The above, plus the proof that matches the dimension — the table below. A green suite is never sufficient here                             |

Low means the caller/boundary set is small, not that behavior is unobservable. Local extraction,
reordering and type changes can still alter numeric promotion, exceptions or evaluation order.
A purely syntactic rename of a local may need only compile/review evidence; classify the actual
dimension, not the file scope.

**Closing the caller set** takes two halves, because neither is complete alone. (a) Static
callers: reduce the symbol's visibility, or rename it to something nothing could reference,
and compile to expose affected sites; inspect resolved calls too, because another overload or
inherited member can be selected without an error. Include generated sources and builds outside
this invocation; a green build is not an exhaustive caller inventory. (b)
Framework-reached names: search the old name as a **string literal** across resources, YAML,
XML, SpEL, JPQL, `@Query`, `@Value`, `@Column`, `@JsonProperty` and `Class.forName`
arguments. A generic Java compiler cannot enumerate reflective callers; string/config-aware
search supplies candidates that must be classified, not assumed to be callers. The catalogue of
places a rename may not reach is
[tool capabilities](../refactoring-automation/tool-capabilities.md).

## Which proof for which dimension

| Dimension at stake                | The proof                                                                                                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Published or serialised signature | An old compiled client linked against the new artefact (`compatibility.md`), and the payload exercised old-producer/new-consumer **and** new-producer/old-consumer                                                                                     |
| Persistence mapping               | An integration test against the real engine with schema validation on, asserting the emitted SQL and the rows returned — not an in-memory database                                                                                                     |
| Distributed call                  | The consumer's contract test run against the new provider (distributed-systems (RPC and API contracts))                                                                                                                                                |
| Transaction boundary              | An integration test that observes the boundary itself: rollback propagates, the second write joins the first transaction, lazy access still resolves                                                                                                   |
| Lock scope or memory visibility   | A reviewed argument under the JMM, plus targeted controls or `jcstress` where relevant (java-concurrency (Java Memory Model), Concurrency tests). Tests provide evidence for exercised outcomes; passing runs do not prove all permitted interleavings |

## Where the compiler and the tests both lie

**Names reached at runtime.** A rename tool traverses the AST; string-reached names are not
in it, and a `private` modifier is no protection — JPA field access and Jackson reach past
it. Close the caller set as above; the stop-line for each category is `compatibility.md`
item 4.

**Transaction and session boundaries.** In Spring's proxy mode, `@Transactional` on a
self-invoked method is not intercepted; a `REQUIRES_NEW` added there does not start a new
transaction. AspectJ weaving has different interception semantics. Moving to another bean
requires checking the actual proxy, transaction manager, propagation and exception rules:
`REQUIRED` joins an existing compatible transaction or starts one when none exists.
`REQUIRES_NEW` creates an independent transaction whose commit can survive outer rollback
and whose work can block on rows the outer transaction holds. Without an enclosing transaction,
actual driver/provider settings decide autocommit and allowed writes. Access to uninitialized
detached state can throw `LazyInitializationException` with Hibernate — or remain available
in a Spring Boot web application where the default
Open EntityManager in View interceptor has not been disabled. Inspect the deployed setting;
jobs, listeners and tests do not inherit a web-request context. A query extracted between two
writes can also trigger autoflush, moving a
constraint violation from commit to mid-method. A step crossing that edge is transaction
design (enterprise-application-architecture (Transactions)), not refactoring.

**Concurrency.** Steps that look alike are not:

- Extracting the _whole body_ of a `synchronized` block into a method called from inside it
  preserves dispatch only when the target cannot be overridden (`private`, `final`, or on a
  final class) and is not given a different lock. An overridable extraction adds alien dispatch
  under a lock.
  Re-acquiring inside is reentrant for `synchronized` and `ReentrantLock`, and a
  self-deadlock for `StampedLock` or a semaphore used as a mutex.
- Sliding a statement across a lock boundary is a lock-scope change, not a slide — in both
  directions. Outward drops protection; inward can put a blocking or alien call under a
  lock, which is a new deadlock edge.
- **Move Method and Extract Class can change the monitor.** An instance `synchronized`
  method locks its receiver; a static one locks its declaring class. Moving it can split
  protection that callers previously shared. Preserve the actual shared lock and atomicity
  boundary where required; a shared explicit lock can keep one invariant across helper objects.
  Introducing multiple locks needs its own lock-order argument. The compiler proves none of this.
- Replacing two reads of a field with one local **removes a re-read**, and the field's
  declaration decides legality. On a **`volatile`** field, a `VarHandle` acquire read or an
  `AtomicXxx.get()`, removing a read needs an ordering/publication argument under the actual
  access mode and writer protocol. Caching one across a stop loop can prevent observation of
  later updates. On a **plain** field with no intervening synchronisation action the JIT may
  coalesce reads; a data race does not erase all JMM guarantees, but supplies no missing
  synchronization. Check the required observations instead of inferring preservation from a
  local rewrite. The inverse,
  Replace Temp with Query, _adds_ a re-read and can yield two different values where the code
  assumed one.
- Lazy-init and double-checked-locking shapes tolerate almost no rearrangement: the field
  stays `volatile`, and the write to it must be the **last** step. Extracting the
  construction into a helper is safe; assigning the field and then configuring the object
  publishes a half-built one. The holder idiom removes the question.

**Stream and `Optional` laziness.** Extracting lazy intermediate operations into a helper
returning a `Stream` does not itself consume the source. Preserve pipeline-assembly evaluation
order, terminal-operation placement and source lifetime; inserting materialization or moving
consumption can change failure timing, effects and short-circuiting. In particular, do not return
a pipeline from a helper's `try`-with-resources block that closes its source before the caller
traverses it. Check ordinary and failing traversal plus cleanup; a helper that only adds lazy
stages can preserve these contracts. See the
[Stream lifecycle contract](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/stream/Stream.html).
`orElse(x)` evaluates `x` unconditionally where `orElseGet` does not.

**Initialisation order.** Moving a `static final` between classes changes class-init order
and can turn a working constant into a null at first access. The separate hazard of a
compile-time constant being inlined into stale callers is `compatibility.md`'s.

**Identity and publication.** `Integer` caching, interned strings and `==` on boxed types
make "equivalent" rewrites observable. The full class↔record consequence list — finality,
equality, accessor names, serialisation — is `compatibility.md`'s. One it does not carry:
record components are `final`; class→record changes final-field initialization guarantees only
if the original fields lacked them. A record→class conversion can retain final fields and
proper construction; making them non-final removes those guarantees. Incorrectly
published code can then expose default or stale values; architecture-dependent frequency does
not make the program correct on any platform.

## The evidence ladder

Rungs 1–2 are ordered and neither is sufficient alone. **Rungs 3–5 are not a ranking** —
they are different kinds of evidence about different dimensions, and the proof table above
says which ones are owed. Reaching rung 5 does not discharge rung 3. State the rungs
reached as a set.

1. It compiles. Establishes type and symbol checks for the source compiled in this build, not
   that every call still resolves to the same member or that external binaries keep working.
2. Existing suite green. Covers only what the suite already observed.
3. Characterisation tests written **before** the step, on the changed path, pinning the
   selected dimensions (`safety-workflow.md`). Reuse adequate existing assertions and evidence.
   Where sensitivity is uncertain, use a targeted wrong-behavior control (flip a relevant
   comparison or delete a required effect) and identify the assertion that fails. A surviving
   equivalent or deliberately scrubbed/unobserved change does not itself prove a coverage gap;
   verify that the mutation violates the contract the test is meant to protect.
4. Differential test: keep the old implementation for one commit, generate inputs, assert
   `old(x)` equals `new(x)` over a seeded generator or jqwik. Available whenever both forms
   coexist and the computation is pure, and it finds what a hand-written row set does not
   think of — empty, null, locale, rounding mode, the trailing separator. Retire the duplicate
   reference implementation when no longer needed; retain useful generated regression cases
   or a maintainable independent oracle. Never delete the replacement implementation.
5. Contract evidence and dual-run, per the proof table. **Dual-run has a non-negotiable
   precondition:** the compared path is free of external side effects, or the new
   implementation's writes are routed to a sink. Running both halves of a path that writes,
   publishes, charges or sends duplicates every one of those effects — discarding the
   _result_ does not undo the _effect_. Compare a stable projection, not the object. It
   covers the real input distribution and says nothing about inputs that did not arrive, so
   rare-path behaviour still needs rung 3.

If a step's risk row demands a proof the work did not produce, the honest report is that the
refactoring is unverified — not that it is done.
