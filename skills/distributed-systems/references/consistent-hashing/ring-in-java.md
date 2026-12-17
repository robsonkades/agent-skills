# The ring in Java

The canonical shape is an ordered map from a collision-safe ring point to physical node.
`ceilingEntry` finds the first point clockwise; `firstEntry` is the wrap-around. A plain
`Map<Long, String>` is subtly wrong: two virtual points with the same 64-bit hash cause one
to overwrite the other, and removing either cannot reconstruct the lost point.

The class below assumes callers supply non-null keys and enforce the placement contract's
allowed strings before calling `add`, `owner` or `owners`. It does not reject malformed UTF-16:
the pinned Guava UTF-8 path replaces unpaired surrogates. Require well-formed input at the boundary
or specify identical replacement behavior across clients; validate node IDs before mutating membership.

Application keys and virtual-point tokens share `position(s)` in this example. If hostile key
choice is in scope, read the [adversarial-key guidance](mapping-functions.md#adversarial-key-choice)
before adapting it: a key equal to a point token shares its position even with a keyed hash.
Changing the input domains changes the placement contract and needs a versioned handoff.

```java
import com.google.common.hash.HashFunction;
import com.google.common.hash.Hashing;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.stream.Stream;

public final class HashRing {
    // Fixed, specified algorithm. Never Object.hashCode(), a record's hashCode, or any
    // hash documented as unstable across versions (Guava's Hashing.goodFastHash says so).
    private static final HashFunction HASH = Hashing.murmur3_128();

    private record RingPoint(long hash, String token) implements Comparable<RingPoint> {
        @Override public int compareTo(RingPoint other) {
            int byHash = Long.compareUnsigned(hash, other.hash);
            return byHash != 0 ? byHash : token.compareTo(other.token);
        }
    }

    private final NavigableMap<RingPoint, String> ring = new TreeMap<>();
    private final Map<String, Integer> weights = new HashMap<>();
    private final int vnodesPerWeight;

    public HashRing(int vnodesPerWeight) {
        if (vnodesPerWeight <= 0) throw new IllegalArgumentException("vnodesPerWeight");
        this.vnodesPerWeight = vnodesPerWeight;
    }

    private static long position(String s) {
        return HASH.hashString(s, StandardCharsets.UTF_8).asLong();
    }

    // The exact string hashed here is part of the wire contract: every process that
    // resolves a key must build identical positions, so "node#i" may never be reformatted.
    private static String point(String node, int i) { return node + '#' + i; }

    public synchronized void add(String node, int weight) {
        if (node == null || node.isBlank()) throw new IllegalArgumentException("node");
        if (weight <= 0) throw new IllegalArgumentException("weight");
        int count = Math.multiplyExact(vnodesPerWeight, weight);
        Integer existing = weights.get(node);
        if (existing != null) {
            if (existing != weight) throw new IllegalArgumentException("weight change requires reconfiguration");
            return;
        }
        weights.put(node, weight);
        for (int i = 0; i < count; i++) {
            String token = point(node, i);
            ring.put(new RingPoint(position(token), token), node);
        }
    }

    public synchronized void remove(String node) {
        Integer weight = weights.remove(node);
        if (weight == null) return;
        int count = Math.multiplyExact(vnodesPerWeight, weight);
        for (int i = 0; i < count; i++) {
            String token = point(node, i);
            ring.remove(new RingPoint(position(token), token));
        }
    }

    public synchronized String owner(String key) {
        if (ring.isEmpty()) throw new IllegalStateException("empty ring");
        RingPoint h = new RingPoint(position(key), "");
        Map.Entry<RingPoint, String> e = ring.ceilingEntry(h);
        return e != null ? e.getValue() : ring.firstEntry().getValue();   // wrap-around
    }

    /** Primary first, then successors, skipping further vnodes of a node already chosen. */
    public synchronized List<String> owners(String key, int replicas) {
        if (replicas <= 0 || replicas > weights.size()) {
            throw new IllegalArgumentException("replicas");
        }
        RingPoint h = new RingPoint(position(key), "");
        return Stream.concat(ring.tailMap(h, true).values().stream(),
                             ring.headMap(h, false).values().stream())
                .distinct()          // distinct PHYSICAL nodes — see below
                .limit(replicas)
                .toList();
    }
}
```

This complete class uses Java 16+ records and `Stream.toList()` plus Guava on the classpath.
Pin the project's Guava version and hash contract; a reproducible compatibility check can use
`javac --release 16` with Guava 33.4.8-jre on the classpath. The snippets below are partial test/measurement
fragments: the test uses JUnit Jupiter and AssertJ, with `ringOf` and V supplied by the fixture.

Details that affect correctness:

- **The wrap-around.** `ceilingEntry` returns `null` for any key hashing past the last point;
  omitting the `firstEntry()` fallback throws `NullPointerException` for exactly those keys —
  a slice small enough to survive a smoke test.
- **`distinct()` in `owners`.** Without it, walking clockwise returns the _next virtual nodes_,
  which can include several points of the same physical node. A list of R entries may then
  contain fewer than R physical copies, even though some keys happen to select distinct nodes.
  The walk may visit every point before finding R distinct owners. Do not price this operation
  as one primary lookup or assume it visits only R points; benchmark the full replica path.
- **Collision-safe ordering.** The token is a deterministic tie-breaker, so equal 64-bit
  positions coexist. `asLong()` truncation is acceptable only as part of a pinned library,
  version and byte-order contract. A collision should affect ordering, never delete topology.
- **Input and overflow validation.** Zero/negative weights, blank node IDs, multiplication
  overflow and impossible replica counts are rejected before mutation. Re-adding the same
  weight is idempotent; a different weight is rejected instead of silently ignored.
  An empty ring has no valid positive replica count. Arithmetic validation is not a memory
  budget: enforce a topology-size limit before accepting untrusted configuration, and build
  replacement snapshots off-path for all-or-nothing publication on allocation failures.
- **Per-method synchronization** keeps each call coherent, but separate calls may observe
  different membership states. Capture one topology snapshot/epoch when several lookups must
  agree. Keep this locking design if measured contention and rebuild time fit the budget; immutable
  snapshot publication can remove reader lock acquisition when needed, not all latency or allocation
  costs. The visibility rules are `java-concurrency` (Java Memory Model).

This class selects distinct node IDs, not failure domains, residency or tenant permissions. Those
constraints need an explicit placement policy; do not count two nodes in one failure domain as two
independent copies. `owners` returns one coherent list per invocation, not a migration guarantee.

## Choosing V

There is no correct constant. Measure over relevant node counts, multiple seeds and realistic
key sets. For a nonempty sample and equal target shares:

```java
Map<String, Long> perNode = keys.stream()
        .collect(Collectors.groupingBy(ring::owner, Collectors.counting()));
double worstRatio = Collections.max(perNode.values()) * (double) nodeCount / keys.size();
```

For unequal positive target shares, use `max_i(load_i / (totalLoad * targetShare_i))` across all nodes.
With proportional point weighting, the intended primary-key share is `weight_i / sum(weights)`;
it is an expectation, not a guarantee for one ring. A 1:3 weighting with 25/75 keys has normalized
worst ratio 1, whereas the equal-node formula reports 1.5 and can prompt pointless increases in V.
Define targets for the resource being evaluated, and treat zero total load as insufficient evidence
rather than a balance result.

Repeat the calculation with appropriate targets for key count, bytes, requests per second and estimated service cost;
uniform key count can hide a catastrophically skewed workload. Raise V until the relevant
ratios are inside tolerance, then stop. This weighted implementation holds
`P = V × sum(weights)` points, reducing to `V × N` when every weight is one. Primary lookup
costs `O(log P)`; `owners` also traverses points to find distinct replicas. Record V, weights
and the evidence next to the configuration. Heterogeneous
hardware can be approximated with `weight`, but twice the memory does not necessarily mean
twice the CPU, I/O or safe request rate. Validate weights under load.

Treat deployed V, weight and token-format changes as reconfigurations. Increasing V adds points
for existing nodes and can transfer ownership between them; the one-new-node monotonicity test
below does not cover this operation. Compare old/new maps for the same representative keys,
including bytes, request share and replica changes, and apply the membership handoff contract.
Reject tuning whose transfer or rebuild cost exceeds the budget even if sampled balance improves.

## Primary balance is not replicated load

The measurement above counts `owner(key)`, so it measures primary placement. For full-copy
storage, charge each key's bytes to every distinct node in `owners(key, R)`. Measure serving
load from actual read routing and write fan-out; the number of stored copies does not tell
you which replica serves requests. Include survivor and repair load for the failures the
system must tolerate.

Do not reuse `weight_i / sum(weights)` as an automatic target for all replica bytes. With two
nodes weighted 1:3 and R=2, both store every key: their logical stored bytes are equal even
when primaries approach 1:3. More virtual points cannot make the stored copies follow 1:3.
In general, when each key has R full copies on distinct nodes, a node holds at most one copy
of each key, so it cannot hold more than `1/R` of all logical replica bytes. This bound assumes
the same R for every key and excludes compression, metadata and temporary migration copies.

This follows from the distinct-successor replication rule described in
[Dynamo section 4.3](https://cdn.amazon.science/ac/1d/eb50c4064c538c8ac440ce6a1d91/dynamo-amazons-highly-available-key-value-store.pdf).
Failure-domain filters constrain the eligible sets further. If the required capacity targets
are infeasible, reconsider capacity or the placement/replication policy under the durability
requirements; do not keep raising V or silently weaken the replica policy.

## Testing monotonicity and sampled balance

```java
@Test
void addingANodeOnlyStealsKeys() {
    List<String> keys = IntStream.range(0, 100_000).mapToObj(i -> "user:" + i).toList();
    HashRing before = ringOf(V, "n1", "n2", "n3", "n4");
    Map<String, String> was = keys.stream().collect(Collectors.toMap(k -> k, before::owner));
    HashRing after = ringOf(V, "n1", "n2", "n3", "n4", "n5");

    List<String> moved =
            keys.stream().filter(k -> !after.owner(k).equals(was.get(k))).toList();

    // 1. Sampled balance: choose V and justify this tolerance for this fixture.
    assertThat(moved.size() / (double) keys.size()).isCloseTo(1.0 / 5, within(0.02));

    // 2. Deterministic monotonicity with unchanged existing points: a join may
    //    only take keys FOR the new node. No key may move between two pre-existing nodes.
    assertThat(moved).allSatisfy(k -> assertThat(after.owner(k)).isEqualTo("n5"));
}
```

Assertion 2 detects movement between existing owners on a join. It does not establish hash
quality: a consistently signed ordering or even a low-width hash can preserve monotonicity.
The 2% tolerance is a fixture-specific statistical check, not a universal bound; specify V,
keys and hash parameters before running it. Test removal separately: only keys previously
owned by the removed node may move. Add deterministic collision, wrap-around, replica
distinctness, rejected-overflow-then-valid-retry and conflicting-weight cases.
Measure replica additions/removals separately: a stable primary can have changed successors.
If placement filters replicas by zone, capacity or residency, test those rules and their movement
properties rather than assuming the unconstrained ring's primary-owner invariants still apply.

**Balance:** with the chosen V, count/byte/rate/cost ratios stay under the recorded tolerance
across several node counts and key sets.

**Cross-process agreement:** matching node positions is necessary but insufficient. One client
can hash `key`, another `"cache:" + key`, and both can preserve join monotonicity while choosing
different owners. The [Guava hash contract](https://guava.dev/releases/33.4.8-jre/api/docs/com/google/common/hash/HashFunction.html)
depends on the exact input bytes; a correct ring helper does not validate its caller's serializer.

Version a golden fixture with the placement contract and fixed topology (node IDs, weights, V,
epoch and replica policy). Record raw key input, encoded bytes, hash, expected primary and
ordered physical replicas, or the expected rejection for invalid input. Retain node-point vectors
and cover algorithm variant, seed, normalization, malformed input, framing, unsigned order,
collisions and wrap-around. Trace which implementation/configuration each client actually selects,
then run the fixture through its request-to-owner path, including key construction and replica
filtering. A helper-only test cannot establish agreement for an untested router.

Freeze expected values from the accepted contract or a known-compatible implementation, recording
their provenance and checking independently where available; do not regenerate them from the
candidate during the test. As a negative control, change only one client's key prefix while keeping
node points fixed and require the agreement check to fail. Restore the prefix and require agreement.
These checks cover the fixture, not every key or the safety of a membership handoff.

## Membership handoff

A deterministic ring is not a safe reconfiguration protocol. Authoritative stored state needs
an explicit transition state machine, for example:

1. Propose epoch E+1 and reject concurrent incompatible topology changes.
2. Copy newly owned ranges while E remains authoritative; checkpoint progress and verify
   counts, checksums or application invariants.
3. Cover concurrent writes with versioned dual-write, write forwarding, or a change log. Use
   fencing/epochs so an old owner cannot accept an unobservable late write.
4. Atomically publish E+1 to routers or use request-carried epochs plus compatible reads.
5. Retire E only after in-flight requests, stale clients and rollback requirements are
   bounded; observe migration bandwidth, errors and per-owner load throughout.

Recomputable cache entries can instead be discarded/refilled when the authoritative source,
origin protection and recovery/staleness budgets support it; copying is not always necessary.
The exact mechanism is datastore-specific. Merely broadcasting a new node list and copying
in the background creates split ownership, stale reads and lost writes during the interval.
