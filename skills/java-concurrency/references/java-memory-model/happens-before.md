# Happens-before and publication proofs

## Build the graph

For each execution sketch:

1. Name actions: ordinary/volatile reads/writes, locks/unlocks, start/join, interrupts, external
   actions, and API synchronization actions.
2. Add program-order edges within each thread.
3. Add only synchronization edges guaranteed by JLS or exact API documentation.
4. Take transitive closure where needed.
5. For every read, enumerate candidate writes under JLS allowed-to-see rules.
6. Check the state invariant, not only individual values.

Do not infer an edge from real time, thread names, executor choice, CPU coherence, safepoints, method
calls, logging, exceptions, or “the writer finished first” unless a specified lifecycle action
communicates that fact.

Instrumentation may itself acquire shared locks and introduce incidental edges; include its
actual actions when explaining a measured execution, then prove the production protocol without
depending on optional logging. Absence of a named JMM edge does not authorize every imagined
value: happens-before consistency is necessary but the full execution/causality rules also apply.

## Publication patterns

### Volatile immutable snapshot

```java
private volatile State state = State.empty();

void replace(Input input) {
    State next = buildImmutable(input);
    state = next;
}

Result read() {
    State snapshot = state;
    return snapshot.result();
}
```

One volatile read selects one internally consistent immutable version. This can replace a lock for
read-dominated replace-whole-state semantics; writes may still need serialization/CAS to avoid lost
updates.

### Lock-guarded invariant

```java
synchronized (lock) {
    balance -= amount;
    sequence++;
}
```

Every access participating in the invariant—including reads—must follow the same guard protocol.
Escaping a mutable reference allows access outside the lock and breaks the proof.

### Concurrent handoff

Queues, futures, executors and concurrent collections publish according to their documented
memory-consistency effects. Quote the exact API clause and ensure the operations used are the ones
forming the handoff. For example, a side channel that reads a field before obtaining the queued
element does not benefit retroactively.

### Class initialization

Static holder initialization is synchronized by JVM class-initialization rules. It is useful for
lazy static state when initialization failure/recursive initialization/class-loader scope are
acceptable. “No hot-path lock” is not “zero cost”; class init and first use still have lifecycle
cost/failure semantics.

## Double-checked initialization

```java
private volatile Resource resource;

Resource resource() {
    Resource r = resource;
    if (r == null) {
        synchronized (lock) {
            r = resource;
            if (r == null) {
                r = create();
                resource = r;
            }
        }
    }
    return r;
}
```

The volatile field supplies the general publication guarantee for the `Resource` pattern above;
keep it by default. Also define initialization exception/retry, reentrancy, shutdown and whether
duplicate speculative construction is permitted in alternative CAS designs. Prefer eager or holder
initialization when lifecycle permits.

For a nonvolatile variant relying on final-field semantics, require a separate proof of the
accepted contract:

- The holder and its lock are safely shared with every participant.
- Construction completes successfully with a non-null result before publication, without escape
  or reentrant access.
- The resource state read on the fast path is covered by correctly initialized final fields or
  their protected dereference chains, and never mutates after construction.
- The null check and return use one captured local reference. A null observation, including a
  stale null, takes a recheck under the same monitor guarding construction and publication.
- The lifecycle permits one initialization, with no reset, replacement or shutdown invalidation.

Under those conditions, final-field initialization guarantees can protect the observed state
while the monitor recheck handles a stale outer null. A local variable or an immutable label alone
does not establish this proof. This is a narrow application of
[JLS 17.5.1](https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html#jls-17.5.1), not generic
happens-before publication for ordinary mutable resources or a reason to remove volatile from
arbitrary double-checked initialization.

## Final-field freeze versus publication

Final-field semantics provide special visibility for correctly constructed objects even in some
racy publication executions. They do not create a generic synchronizes-with/happens-before edge.
They do not guarantee unrelated non-final fields on the containing object, later mutations, or
that a reader sees a non-null reference. Initialization writes to object/array state reached through
a final field can be covered by JLS 17.5.1's freeze/dereference rules even when that reachable state
is non-final. Follow the actual read path; an ordinary alias pointing to the same object does not
by itself establish that protection.

For each reachable-state write `w` and relevant freeze `f`, prove `hb(w, f)` as well as the
publication/dereference conditions in JLS 17.5.1. A writes an ordinary array, then passes its
reference through a plain shared field to constructor thread B: storing that reference in a new
holder's final field does not retroactively order A's element writes, even if B constructs the
holder without escape and never mutates the array. Construct the payload in B or establish an
ordered producer-to-constructor handoff. Replacing only that transfer with a documented concurrent
queue handoff can supply the missing path into the freeze; retain the other final-field conditions.

Review reachable mutable objects separately:

```java
final List<String> values;
```

The final reference is fixed. If the list mutates after construction, those mutations need a
concurrency protocol. Use an immutable copy when immutable semantics are intended.

## Common litmus shapes

### Message passing

```text
Writer: data = 1; volatileReady = true
Reader: if (volatileReady) observe data
```

Assume zero/false initial state, one writer performing this sequence once and no later data writes.
With volatile access on the anchor and order as shown, observing ready true establishes the chain to
the earlier data write. Plain anchor accesses do not.

Initial false may be read before publication; true with data zero is forbidden under those
assumptions. Reusing the flag for successive payloads invalidates this one-shot argument.

### Store buffering

```text
T1: x = 1; r1 = y
T2: y = 1; r2 = x
```

Allowed outcomes depend on access modes and JMM rules. Acquire/release operations that do not pair
through an observed synchronization may not establish the total ordering the algorithm expects.
Use [VarHandle](../varhandles-and-memory-ordering/guide.md) for the access-mode proof; add jcstress when a custom or changed
protocol warrants schedule exploration. Do not reason solely from x86 instructions.

### Check-then-act

```java
if (!map.containsKey(k)) map.put(k, create());
```

Thread-safe individual methods do not make the sequence atomic. Use an operation whose contract
matches the semantics (`putIfAbsent`, `computeIfAbsent`, lock, immutable update), noting that mapping
functions may run under library-specific contention/retry constraints and must obey their contract.

## Authoritative references

- [JLS 17.4.5: Happens-before order](https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html#jls-17.4.5)
- [JLS 17.5: Final field semantics](https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html#jls-17.5)
- [Java concurrency package memory-consistency properties](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/package-summary.html#MemoryVisibility)
- [OpenJDK jcstress](https://github.com/openjdk/jcstress)
