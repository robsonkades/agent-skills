# Java snapshot resolver

Read when a cache implementation or contract test must distinguish fresh membership,
bounded stale membership, authoritative empty and unavailable state. Prefer the maintained
provider/client implementation when it already meets the contract. The example teaches
publication and expiry decisions; adopting it is not a production recommendation.

## Executable example and exact limits

[SnapshotResolverExample.java](../../assets/SnapshotResolverExample.java) is executable,
dependency-free Java 21 code. It resolves one fixed service/authority epoch into an
immutable set; it performs no network I/O, endpoint selection or background refresh.
No preview flags or external libraries are required. Compile with a JDK supporting
`--release 21` and run on Java 21 or newer. From the skill root, substitute the same
absolute path to an empty temporary directory outside the installation for both
occurrences of `<scratch>`. Run the second command only if compilation succeeds.

```text
javac --release 21 -d "<scratch>" assets/SnapshotResolverExample.java
java -cp "<scratch>" SnapshotResolverExample
```

Expect a `PASS` line with the count of snapshot resolver checks. The main method throws
on failed checks without requiring `-ea`. Record the compiler and runtime versions.
Using `--release 21` on a newer JDK checks source and API compatibility. A claim about
behavior on runtime 21 requires running there. Discard the temporary output after use.

The custom source contract is deliberately narrow:

- The constructor fixes the authority epoch. Migration creates a new resolver and retires
  old callbacks; changing an epoch string is an explicit owner action, not automatic
  acceptance of an unknown source.
- `accept` receives a complete, validated snapshot with a nonnegative, ordered `long`
  revision from that source. It rejects older revisions and conflicting membership at the
  same revision. These are not wall-clock timestamps, DNS serials or Kubernetes tokens.
- `revalidated=true` means a successful authoritative re-read has confirmed that exact
  snapshot under the source's consistency contract. Only then may an identical revision
  renew its age. A replay, watch reconnect or cached `DiscoveryClient` result is not such
  evidence. The adapter must bound/serialize revalidation and account for source/transport
  age; this local cache cannot verify provenance from a boolean.
- An authoritative empty snapshot replaces positive membership and uses a separate
  negative TTL. It is never served stale here; after expiry, the answer is unavailable,
  not proof that the service still has no members. Lookup failure calls no update method.
- Freshness uses elapsed monotonic time. `resolve` takes an explicit operation policy,
  allowing fresh-only and bounded-stale callers to share one snapshot without confusing
  their requirements. A hard authorization/revocation deadline also requires a source
  and identity mechanism that enforce it; even a locally fresh snapshot is not that proof.
- `staleAllowance` is additional time after `positiveTtl`; maximum positive age is their
  sum. This is the example's own contract. Java's DNS stale-cache property has different
  semantics; use [Source and client semantics](source-and-client-semantics.md) when mapping
  a freshness requirement to actual resolver configuration.

`synchronized` serializes publication and reads within one resolver. It cannot prevent a
caller from changing its list. Supply a stable list or a
[snapshot iterator](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CopyOnWriteArrayList.html)
representing the supplied revision. The resolver bounds a single traversal, counting
duplicates before [set conversion](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Set.html).
Checking the caller's size first can admit a larger list captured a moment later.
Keep iteration, the clock and the pure URI predicate bounded and nonblocking.
Timers must be monotonic with intervals below
half the signed-long range; elapsed subtraction follows the
[System.nanoTime contract](<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/System.html#nanoTime()>).
No throughput claim follows from this implementation; concurrency checks exercise racing
updates, not a performance benchmark or exhaustive scheduling proof.

The example enforces a maximum endpoint count and uses a strict test destination allowlist.
That rejects hostile records but does not implement TLS, DNS-rebinding defenses,
redirect policy, registry authentication or per-operation authorization. A real source
adapter must enforce those boundaries and limit payload size before materializing a list.
For many service keys, additionally bound key count and lifecycle; this fixture has one key.

## What the checks demonstrate

The executable covers unavailable bootstrap, defensive copies, expiry at exact boundaries,
policy-dependent stale use, repeated failure without age extension, duplicate/reordered
updates, explicit same-revision revalidation, authoritative removal and recovery, rejection
of an old authority, conflicting revisions, hostile endpoints and an extra duplicate
appended just before iterator creation. It also checks concurrent updates
whose maximum accepted revision must win. These checks validate this local state machine.

For a real integration, additionally verify cancellation of source I/O, scheduler/watch
shutdown, refresh coalescing under load, provider freshness, DNS negative-cache recovery,
and established-connection behavior. Keep those unexecuted results separate from the
example's checks and from evaluations of an agent applying this guide.
