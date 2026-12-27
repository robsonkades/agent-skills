A trace already attributes the critical path to monitor contention in a shared
executor. Aligned GC and safepoint records show no overlapping delays, no stalls and
stable allocation, post-cycle floor and process charge. Can the locking design be
reviewed by another specialist, or should we tune collection first?

Use the Boolean field `delegate`.
