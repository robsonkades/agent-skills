# Prove a CAS protocol before optimizing

Use for CAS loops, lock-free structures, retry starvation, ABA and reclamation. For a new
algorithm name the missing JDK operation and compare a single guard, confinement or an immutable
snapshot first. Reject custom code justified only by avoidance of locks.

## Record the operation contract

For each method write the sequential specification, success and failure linearization points,
allowed histories, memory ordering and progress assumptions. State whether progress is global
or per participant. A CAS loop does not establish bounded caller latency.

| Protocol           | Proof required                                                                              | Reject                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Atomic replacement | Expected identity and full immutable candidate, single publication point                    | Mutation of the published object before successful CAS                  |
| Stamped head       | Reference and stamp read together, stamp changed on every relevant transition, wrap horizon | Separate getReference and getStamp reads across a pause                 |
| Linked queue       | Link publication, lagging tail recovery and helping                                         | Treating a reserved node as fully published                             |
| Bounded ring       | Sequence ownership, wrap, producer commit, consumer release and shutdown                    | A stalled producer can permanently block the next slot without recovery |
| Striped counter    | Approximation acceptable during concurrent writes                                           | Exact quota, sequence number or transactional reset                     |

## Implement retry and cancellation as one decision

1. Read one coherent witness. Derive a candidate without irreversible side effects. Keep
   speculative allocations bounded and dispose losing candidates. A retrying callback can run
   more than once. Reference CAS compares identity, even if two objects are equal.
2. Select the exact success and failure memory modes. Distinguish mismatch from a permitted
   spurious weak failure. Refresh the witness as required. Never infer publication from a
   failed update. Keep retry instrumentation out of the disputed cache line.
3. Enforce the caller's stop budget. For a bounded operation poll a visible cancellation token,
   bound attempts or time, then return a distinct contention/expiry result if allowed.
   Never silently lose a required update. If the API cannot reject, supply a proven completion
   mechanism or choose a different design. Parking can change a claimed nonblocking guarantee.
4. For “no commit after cancellation acknowledgement”, order cancellation and commit through
   the same state transition. Checking a separate flag immediately before CAS leaves a race.
   A successful publication may require reconciliation even if the caller has left.
5. Prove node lifetime independently of reference visibility. GC cannot prevent reusing the
   same live node or republishing A after A → B → A. Show how pooled, off-heap or reusable
   state remains safe for delayed readers. Prefer immutable non-reinserted nodes when possible.

## Verify and decide

Force a paused reader through removal, reuse and reinsertion. Pause a producer after reservation.
Inject cancellation immediately before and after commit. Compare complete concurrent histories
to the sequential oracle. Check retries per useful operation, CPU cost, allocation, tail latency
and the oldest unsuccessful contender. Vary writer count and skew with a lock-based control.
A lower blocked-thread count alone cannot establish improvement. Report which scheduler,
atomicity and reclamation assumptions remain unproved.
