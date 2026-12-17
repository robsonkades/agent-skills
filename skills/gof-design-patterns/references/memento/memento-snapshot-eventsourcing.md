# Memento, snapshot and event sourcing

## The comparison

| Dimension              | Memento                            | Snapshot                                | Event sourcing                             |
| ---------------------- | ---------------------------------- | --------------------------------------- | ------------------------------------------ |
| Lives                  | Transient or durable               | Transient or durable                    | In storage, as an append-only log          |
| Readable by others     | No — opaque by design              | Depends on the consumer contract        | Yes — events are the contract              |
| Schema and versioning  | Needed when persisted              | When persisted or crossing versions     | Required while retained events need replay |
| Answers "what was it?" | Yes                                | Yes                                     | Yes, by replay                             |
| Answers "why?"         | No                                 | No                                      | Only recorded reasons                      |
| Cost                   | Retained state and any persistence | Capture plus any durable format/storage | Replay, projections, schema evolution      |
| Undo                   | Natural                            | Coarse                                  | New compensating facts; not erasure        |
| Typical use            | Editor undo, what-if branch        | Job checkpoint, aggregate snapshot      | Audit-critical domains, temporal queries   |

Decision sequence that works:

1. **Must the caretaker be unable to inspect the state?** Use an opaque memento boundary.
2. **Must it survive storage or cross versions?** Add snapshot schema/recovery policy; a durable
   memento can also be a snapshot.
3. **Must authoritative events reconstruct state?** Consider event sourcing. If only audit
   reasons matter, compare a separate audit trail; events explain only what was recorded.

These properties overlap: an opaque capture can also be a transient or durable snapshot.
Choose the contract from its consumers rather than making snapshots public by definition.

Do not arrive at event sourcing by accumulating snapshots. State-only captures do not establish
unrecorded intervening events or reasons. Existing audit/effect records may provide that evidence;
taking a snapshot neither creates it nor destroys those separate records.

## Encapsulation in Java

The classical requirement — the caretaker can hold the memento and nothing else — has three
workable expressions.

```java
// 1. Sealed public interface, private record implementation. Best default.
public final class Editor {
    public sealed interface Snapshot permits State { }
    private record State(String text, int caret) implements Snapshot {
        @Override public String toString() { return "Editor snapshot"; }
    }

    public Snapshot capture() { return new State(text, caret); }
    public void restore(Snapshot s) { var st = (State) s; text = st.text(); caret = st.caret(); }
}

// 2. Marker interface with no members (pre-sealed style). Opaque, but any class can implement it.
public interface Snapshot { }

// 3. Package-private class. Opaque outside the package only; fine within a module.
final class EditorState { }
```

Sealing controls implementation types, not originating instances. The short sketch above permits
cross-instance restoration and does not reject null explicitly; use the owner-token variant in
the entrypoint when captures belong to one originator. The following type guard alone only rejects
null or a different implementation, not another Editor's State:

```java
public void restore(Snapshot s) {
    if (!(s instanceof State state)) throw new IllegalArgumentException("foreign snapshot");
    ...
}
```

Records generate toString(), equals() and hashCode() over components; private nesting does not
hide those Object methods. Override rendering to avoid accidental disclosure, or use a private
class with identity equality when comparisons must not reveal state. Neither is a sandbox against
reflection. See [Java 17 records](https://docs.oracle.com/en/java/javase/17/language/records.html).

What exposes a public state contract:

```java
public Map<String, Object> getState();      // anyone can read and edit it
public EditorState getState();              // public type with public accessors
```

Both make the capture's shape a contract. Sometimes that is what you want — then call it a DTO and
version it — but it is no longer this pattern's guarantee.

## State and history must move together

A valid memento does not itself implement an undo manager. Reuse an existing history mechanism
when it already meets the consumer contract. For a simple linear history, define these transitions
under the same thread confinement or synchronization that protects the originator:

- **Edit:** capture the pre-state and prepare any needed history storage. Record a successful
  state-changing edit, then discard obsolete redo. A rejected or semantic no-op edit need not
  consume an undo step or destroy redo; let the originator report whether a change occurred
  rather than exposing snapshot internals to the caretaker.
- **Undo:** inspect the target without removing it, retain the current state for redo, and
  prepare the replacement and history update. Commit the restore and history transition only
  when preparation/validation succeeds. Redo is the symmetric transition.
- **Failure:** stage fallible allocation/validation before publication where possible. A rejected
  restore leaves both state and the history cursor unchanged. If an edit mutates before failing,
  require an explicit local rollback/recovery policy; only roll back effects that the originator
  actually owns. Snapshot existence does not make external effects transactional.

Do not perform `restore(undo.pop())` when restore can reject the capture: it loses the entry
first. Nor does a thread-safe deque make state-plus-history atomic. If separate publication
steps can fail, redesign the commit boundary or define recovery; do not claim all-or-nothing
behavior merely because every method takes a lock. Publish callbacks after a coherent state
and history are established, with a separate notification-failure policy.

Linear redo invalidation has an established example in [Java 17 UndoManager](https://docs.oracle.com/en/java/javase/17/docs/api/java.desktop/javax/swing/undo/UndoManager.html):
adding an edit after undo removes the abandoned suffix. This is a consumer policy, not a
requirement to adopt Swing or a universal Memento rule. If users must revisit alternative
what-if branches, keep named/versioned roots with explicit selection and memory bounds instead
of clearing them. Decide grouping (one user action versus each sub-edit) from the requested
undo unit; operation execution belongs to [Command](../command/guide.md).

Java exceptions do not undo earlier assignments; see [JLS 17 evaluation and abrupt completion](https://docs.oracle.com/javase/specs/jls/se17/html/jls-15.html#jls-15.6).
Preparing copies before field assignments narrows the failure window. It does not provide crash
recovery, reverse external effects or guarantee progress after an `OutOfMemoryError`.

## Memory strategies for undo

```text
Independent full copies      depth × copied size, plus other retained state.
                             Simple and often adequate for bounded small objects.

Command inverses             store what to undo, not what it was. Cheapest
                             when inverses are exact (Command).

Diffs                        store the delta. Compact; restoring the k-th
                             prior state costs k applications.

Persistent (immutable)       each edit produces a new version sharing the
structures                   unchanged parts. The undo stack becomes a
                             stack of references; retention depends on copied
                             paths, shared values and all live history roots.

Bounded depth                cap the stack; the oldest entries are
                             discarded. Almost always also needed.
```

Immutable state can make capture a reference read, provided collections and their elements are
immutable. Records do not enforce deep immutability or persistent collection algorithms; copying
a modified list still costs its length. Compare this with full copies/diffs using actual edit
patterns and retained bytes. Full copies are adequate when they already fit the budget. Bound
history whichever representation is chosen; a count alone does not bound arbitrarily large captures.

Retention includes everything reachable from retained versions: shared subgraphs count once, but
redo stacks or what-if branches can keep versions alive after the main undo stack drops them.
Loaded entities and buffers can make history much larger than the visible state suggests
(`jvm-memory-gc` (Heap dumps)).

## Torn captures

```java
// capture reads five fields; a concurrent mutation between the first and last
// produces a state the object never had
public Snapshot capture() { return new State(text, caret, marks, selection, dirty); }
```

Two correct designs:

```java
// (a) capture under the lock that guards mutation
public synchronized Snapshot capture() { return new State(...); }

// (b) the state IS an immutable value behind one reference
private volatile State state;
public Snapshot capture() { return state; }                  // one read, atomic
public void restore(Snapshot s) { state = (State) s; }       // one write, atomic
```

(b) publishes each immutable value atomically. Readers must load the reference once; multiple
reads can observe different versions. Concurrent read-modify-write edits still need writer
serialization or CAS, and restore needs an explicit stale-edit policy. A lock may be simpler for
coupled state. CAS update functions must be side-effect-free because retries can repeat them;
see [AtomicReference 17](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/atomic/AtomicReference.html).

Restoring the exact old reference can produce A → B → A: identity-based CAS sees A again, not the
intervening transitions. If those transitions must invalidate a writer, retain a non-restored
generation/version or equivalent protocol. Compare and update state plus generation as one
operation: use the same lock for all edits/restores, or CAS one immutable holder containing both.
A separate generation check followed by a state-only CAS is still a race. Advance the generation
on edits and restores; do not restore or reuse it while an old writer can still present it.
[AtomicStampedReference 17](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/concurrent/atomic/AtomicStampedReference.html)
provides a joint reference/stamp comparison, but stamp advancement and wrap/reuse policy remain
the application's responsibility. Checking only current identity is valid when that is the
accepted policy; atomic publication alone does not choose the conflict rule.

## Versioning, once it is durable

A capture written to disk, a queue or a database may be read after a restart or upgrade; its
readers and retention policy determine the compatibility requirements.

```java
public record CheckpointV2(
        int version,                 // one possible schema identity convention
        long processedCount,
        Cursor position,
        Optional<Instant> pausedAt   // added in v2; absent in v1 data
) { }
```

Rules:

- **Identify the schema explicitly.** A field, envelope or schema identifier can do this;
  positional order of a JSON version field is not significant.
- **Validate missing/default and changed-field semantics for actual readers.** An optional new
  field can change recovery meaning; successful decoding is not compatibility. Use the schema's
  evolution rules and an explicit migration/new version when required.
- **Decide what an older reader does with a newer capture.** Reject unsupported semantics;
  ignoring unknown fields is safe only under a proven compatibility policy, for events too.
- **Prefer an explicit durable schema over native Java serialization.** Existing serialized
  formats require compatibility review and hardened deserialization; do not replace a deployed
  format without a migration (`java-language`, serialization hardening).

## Restore is not compensation

Restoring an object's fields does not unsend an email, unpublish an event, or unmove money. A
design that offers "undo" over operations with external effects must define available compensation
or reconciliation, including their outcomes and failure modes. Some effects cannot be undone;
none of these policies can be inferred from a `restore` call
(`distributed-systems` (Transactions and sagas), Idempotency).

State the boundary in the API: restore changes only the state it owns. Reject or reconcile a
capture that conflicts with already committed external facts; compensation is a separate business
operation with its own authorization and failure handling.
