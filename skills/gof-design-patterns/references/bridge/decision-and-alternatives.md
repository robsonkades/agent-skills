# Deciding on Bridge

## The N×M test

Write the two axes as a grid and fill in the class names that exist or would exist.

```text
                 S3        LocalFile    SFTP
Encrypted    EncryptedS3  EncryptedFile  EncryptedSftp
Plain        PlainS3      PlainFile      PlainSftp
Compressed   ...          ...            ...
```

Three questions decide it:

1. **Which members and independent change pressures are evidenced?** Multiple members make
   the split visible; a concrete public-provider boundary may matter with one implementation.
   Without a second responsibility or boundary need, a field or Strategy is enough.
2. **Are they independent — is every cell meaningful?** If cells are illegal, see below.
3. **Will both keep growing?** If one axis is closed and small, a sealed set with an exhaustive
   `switch` may beat a second hierarchy.

These are evidence prompts, not mandatory counts. A concrete public boundary can justify one
current provider, a closed abstraction set can vary independently, and sparse legal combinations
can be encoded explicitly. Compare simpler composition rather than inventing future variants.

## Bridge against its neighbours

| Question                                                                            | Answer                                      |
| ----------------------------------------------------------------------------------- | ------------------------------------------- |
| A consumer abstraction and its implementation mechanisms need independent evolution | Bridge                                      |
| An existing interface must be translated to the consumer's required contract        | Adapter ([Adapter](../adapter/guide.md))    |
| Interchangeable algorithms vary behind the same operation contract                  | Strategy ([Strategy](../strategy/guide.md)) |
| Several products that must come from the same family                                | Abstract Factory                            |
| Same interface in and out, behaviour added                                          | Decorator                                   |
| A hierarchy of things that contain each other                                       | Composite                                   |

Bridge and Strategy can use the same delegation structure. Distinguish the responsibility being
separated: a consumer abstraction from independently evolving implementation mechanisms, or an
operation from interchangeable algorithms. Refinements on the abstraction side help expose a Bridge,
but their absence does not make a public provider boundary necessarily Strategy. Neither two open
hierarchies nor simultaneous authorship is required. Preserve adequate composition; documenting its
roles can be more useful than settling a pattern label.

Bridge/Adapter differ in intent, not authorship or timing. Bridge separates evolving roles;
Adapter translates an existing interface. Introducing a bridge while refactoring existing code
and implementing its backend ports with adapters is a normal combination.

## When the matrix has holes

Some combinations are meaningless under a particular contract: a report stream cannot fit a
single SMS payload, or an encrypted random-update store may require capabilities absent from an
append-only backend. Encryption alone does not require random access; name the actual operation.

Reject static illegal pairings at construction where possible. When legality depends on each
message or current configuration, validate before the side effect and keep authoritative validation
in the backend as needed; an earlier capability snapshot may be stale. The following are separate
construction sketches: the first assumes an `Alert(Channel)` abstraction, unlike the render-only
`Notification` input in the worked example. Static options include:

```java
// 1. Enumerate the legal pairs at the composition root
static Notification alert(Severity s) {
    return new Alert(s.isCritical() ? sms : email);      // only legal channels reachable
}

// 2. Type the capability, so illegal pairs do not compile
interface Channel {}
interface StreamingChannel extends Channel {
    // Caller owns and closes the returned stream, including on write failure.
    // Closing it does not close this borrowed, potentially shared channel.
    OutputStream open();
}

record StreamingReport(StreamingChannel channel) { }     // SmsChannel cannot be passed
```

The second is useful when capabilities are stable and few; the first when policy may change.
Static pair constraints belong where the pair is formed; per-input or changing constraints
still need validation at the operation that can enforce them. These capability types do not exclude
null; enforce required collaborators at the construction boundary. For a real stream API, also
declare open/write/close failures, partial effects and any thread affinity; a returned stream's
lifetime is not the duration of `open()`.

If constraints dominate the matrix, compare an explicit set of named legal combinations.
Sparsity alone does not invalidate a useful separation; price its capability and validation cost.

## Designing the implementor interface

Design from required consumer operations and the costs/failures of the backends that must support
them. Preserve useful capabilities rather than reducing every provider to the weakest one:

**Granularity.** An interface with `boolean exists(Key)`, `byte[] read(Key)`, `void write(Key,
byte[])` can produce expensive repeated calls when the abstraction loops over ten thousand
remote keys. Inspect actual call patterns and available measurements; an adequate single lookup
does not need a batch API merely because it is remote. When batching is justified, define size,
partial-result and deadline semantics rather than assuming a loop is equivalent
(`distributed-systems` (RPC and API contracts)).

**Atomicity.** Trace one consumer operation through its implementor calls. If `createIfAbsent`
is implemented as `exists` followed by `write`, another writer can intervene even when each
method is thread-safe. Put the indivisible condition and effect in the backend contract, or use
an existing coordination protocol that covers every writer. Locking one abstraction instance does
not by itself coordinate other instances or processes: Java monitors exclude only threads acquiring
the same monitor ([JLS 17 section 17.1](https://docs.oracle.com/javase/specs/jls/se17/html/jls-17.html#jls-17.1)).
Retain ordinary reads/writes when the consumer allows independent operations; do not add a
transaction or another hierarchy merely because there are several calls.

For a Java 17 example, [`Files.exists`](<https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/nio/file/Files.html#exists(java.nio.file.Path,java.nio.file.LinkOption...)>)
does not reserve the name; `false` can also mean existence could not be determined. Opening with
[`CREATE_NEW`](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/nio/file/StandardOpenOption.html#CREATE_NEW)
combines the absence check and creation atomically. That protects name creation, not atomic
publication of all subsequent bytes, rollback or durability. Define partial-write outcomes and
cleanup separately. Test a competing writer between the former primitive calls and assert both
the returned outcome and the winning content; also retain a case where replacement is allowed.

**Failure.** A method that returns `void` and "cannot fail" locally will fail remotely. Decide up
front whether failure is an exception (with a documented transient/permanent split) or a result
type, and keep it uniform across backends (`java-language`, exception design).

**Time.** Both local and remote work can block. Name the deadline/cancellation owner and what is
bounded: admission, new attempts, caller wait or actual local work. A deadline parameter or injected
policy can carry the contract; a timeout alone does not establish cleanup or undo a remote effect
(`distributed-systems` (Timeouts and deadlines)).

Exercise ordinary and advanced consumer calls against the materially different backends before
committing the interface. Starting with a costly remote path can reveal missing constraints, but
does not replace the consumer contract or force every capability onto every implementation.

## Backend binding and replacement

Read this when "swappable" means more than wiring a different provider for a new object. Establish
when selection may change and what survives it: a method call, session, cursor, resource handle,
stored object or retry identity. Keep constructor injection when it already meets the requirement;
a mutable backend field is not an improvement by itself.

The decisive constraint is whether the operation carries provider-owned state:

- A renderer that accepts portable input and returns a self-contained value can select a
  compatible backend for each independent call, if the contract permits it. There is no need
  to invent session migration; sharing and resource ownership still apply.
- If rendering returns a document handle for subsequent edits, pages and closure, keep those
  calls with the owning backend/session unless transfer is explicitly supported. Re-reading a
  mutable `currentBackend` for each call can mix instances. Even two instances of the same
  provider class need not share resources or identity namespaces.

This distinction also occurs in standard APIs: a Java 17 `Path` identifies its creating file
system through `getFileSystem()`, and `compareTo` rejects paths from different providers
([Path contract](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/nio/file/Path.html)).
That is evidence against assuming arbitrary cross-provider interoperability, not a claim that
every operation or every Bridge has the same restriction.

For required live replacement, define admission to the new provider, the lifetime protection for
old users, and who drains or terminates and closes the old provider. Capturing a reference once
avoids mixed dispatch but does not prevent another owner closing it. Use the project's existing
session/lease/ownership mechanism where adequate; do not prescribe a lock or hot-swap facility
without the concurrency requirement. Test replacement between acquisition and use, including
late cleanup, rather than only two successful calls before and after the switch.

For storage or remote failover, establish retained-data access, identity and ambiguous-effect
recovery separately. Retrying through a new provider is not safe merely because the original
provider deduplicates that ID. Pass the affected operation, provider scopes and required outcome
to `distributed-systems` (Distributed use of GoF) for the boundary analysis; if unavailable, keep failover
conditional and name the missing guarantee. Bridge provides the seam, not state migration or
a cross-provider delivery guarantee. If several related products must share a provider/session,
compare a coherent bundle or [Abstract Factory](../abstract-factory/guide.md) rather than selecting each independently.

## The leak that ends a bridge

```java
// the abstraction reaching around its own interface
if (backend instanceof S3Backend s3) {
    s3.setStorageClass(GLACIER);          // now the abstraction knows a backend
}
```

Once this appears, adding a backend means editing the abstraction, which is the exact cost the
bridge was paying indirection to avoid. The fix is one of:

- Add the concept to the interface, if every backend can meaningfully answer it
  (`Backend.durability(Durability)`, only if the promised durability can actually be met).
- Move the decision to construction: the caller who knows it is S3 configures it when wiring.
- Expose a separate capability contract to consumers that need it, with explicit unsupported cases.
- Reconsider the boundary if it has no independent role; do not delete it merely because one
  backend has an extra operation.

Choosing the first without checking that other backends can implement it honestly is how an
implementor interface acquires methods that half its implementations throw from — the beginning
of the same erosion.

## The contract test

Backends drift unless one test enforces the interface's promises against all of them:

This sketch assumes shared, thread-safe backends that bound their own execution. A confined/session
contract instead needs affinity and ownership tests; a caller-owned deadline needs propagation and
attempt/lifetime checks. Test the declared promises, not a stronger contract borrowed from this example.

```java
abstract class ChannelContractTest {
    protected abstract Channel channel();

    @Test void delivers_and_reports_the_message_id() { ... }
    @Test void rejects_an_oversized_payload_as_DeliveryRejected() { ... }
    @Test void is_safe_for_concurrent_use() { ... }
    @Test void bounds_its_own_execution_time() { ... }
}

class EmailChannelTest extends ChannelContractTest { ... }
class SmsChannelTest   extends ChannelContractTest { ... }
```

An inherited test specification or a parameterized contract fixture can share these checks. Use the
project's conventions and exercise relevant pair interactions as well; reused assertions do not
establish all cross-product behavior or prove a real provider from a fake.

## Source

[Douglas C. Schmidt: An Introduction to Design Patterns](https://www.dre.vanderbilt.edu/~schmidt/PDF/GoF.pdf),
based on material produced by John Vlissides. Slides 44–50 separate the Window consumer abstraction
from WindowRep implementations; slides 27–30 describe interchangeable formatting algorithms as
Strategy. Use those responsibilities to interpret the local design, rather than treating subclass
counts as the definition.
