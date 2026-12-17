# Overload and amplification patterns

Uniform entry shape: **Symptom** → **Mechanism** → **Where it hides** (the code or config that
produces it) → **Owner** (the skill with the fix). No entry contains a remedy.

## Thundering herd

- **Symptom** — a synchronised spike in requests, connections or cache misses at one instant:
  a restart, a deploy, a TTL boundary, or the moment a dependency comes back.
- **Mechanism** — many clients were made to act at the same time by a shared event and nothing
  spread them out. Unjittered backoff makes it worse: they failed together, so they wake
  together.
- **Where it hides** — one fixed TTL over entries created in a bulk load; a job at `0 * * * *`
  on every replica; a fixed reconnect delay; a fleet restart with no stagger; a cache warmed
  on startup by every instance at once.
- **Discriminator** — correlate request starts with the shared event and attempt identity.
  Synchronized first attempts/cache misses support a trigger-driven herd; repeated attempts
  after failures support retry amplification, and both can coexist. Compare logical arrivals
  and available capacity before confusing demand growth or replica removal with a herd.
- **Owner** — [Cascading failures](../cascading-failures/guide.md) (recovery herd, staggered restart); [Caching strategies](../caching-strategies/guide.md)
  (stampede, TTL jitter); [Retries and backoff](../retries-and-backoff/guide.md) (jitter).

## Retry storm

- **Symptom** — a dependency's inbound request rate **rises** while its success rate **falls**.
  The stronger discriminator is attempts per logical request rising after failures/timeouts;
  failover, demand growth and cache-miss amplification can produce the same first two series.
- **Mechanism** — each timeout produces N attempts, multiplying load onto the thing that is
  already slow. Three nested layers allowing three total attempts each can produce up to 27
  leaf attempts; three retries plus the initial attempt at each layer can produce 64.
  Early success, deadlines and retry budgets reduce the realized count.
- **Where it hides** — retries in more than one layer, two of which are usually invisible in
  the repository: a mesh sidecar default, an SDK's built-in retries, a driver reconnect.
- **Owner** — [Retries and backoff](../retries-and-backoff/guide.md) (budgets, jitter, one owner of the end-to-end policy;
  nested retries require explicit safe attempt/deadline accounting).

## Cascading failure

- **Symptom** — the failure spreads beyond direct callers, or the system stays degraded after
  the trigger is removed. These are related but distinct propagation/metastability clues.
- **Mechanism** — a slow dependency holds caller threads and connections; the caller
  saturates; its callers slow; retries add load; it slows further. The loop feeds itself, and
  the system does more work while completing less.
- **Where it hides** — one pool shared across dependencies; a health check that calls
  downstream; an unbounded queue; no concurrency limit on the path. Also in the response:
  adding cold replicas mid-cascade can deepen it when startup, cache warm-up or connection
  creation adds load; warm isolated capacity can instead help.
- **Owner** — [Cascading failures](../cascading-failures/guide.md).

## Timeout stacking

- **Symptom** — request-owned work outlives its intended lifetime after caller expiry:
  in-flight counts at the callee exceeding anything the caller admits to.
- **Mechanism** — an inner timeout longer than the remaining caller budget, or a timeout with
  no effective cancellation. Sequential hop/attempt budgets can add; parallel branches take
  a maximum, and retries add further terms. Stopping the wait and stopping the work are
  separate mechanisms.
- **Discriminator** — inspect the accepted operation lifetime, effective outer/server bounds
  and observed resource release. Compare the budget passed at each hop with the remaining
  caller budget: granting a fresh full timeout can extend work even with synchronized clocks.
  Deliberately accepted durable work has a separate lifetime;
  continuing inside that contract is not abandoned request work. Missing one timeout/cancel API
  does not establish a defect, and a cancellation signal does not prove termination or no effect.
- **Where it hides** — `future.get()` with no effective enclosing bound; a connect timeout
  with no read or request timeout; a relative timeout reset at every hop; a retry policy whose
  total exceeds the caller's budget; `TimeoutException` caught
  without cancelling; a JDBC call with no `setQueryTimeout`.
- **Owner** — [Timeouts and deadlines](../timeouts-and-deadlines/guide.md) (deadline propagation and cancellation).

## Unbounded queue growth

- **Symptom** — queue depth and age trend upward while arrival exceeds sustainable goodput;
  latency grows and may eventually hit memory, retention or caller-deadline limits.
- **Mechanism** — buffering absorbs finite bursts but cannot solve sustained overload.
  Work that no longer has a valid purpose consumes capacity if still executed; a caller
  timeout alone does not make a durable payment or background job worthless.
- **Discriminator** — compare arrival/completion trends, oldest age and demand deadlines;
  separate sustained overload from a finite backlog that is draining at positive net capacity.
- **Where it hides** — `new LinkedBlockingQueue<>()` with no capacity in an executor;
  unlimited consumer prefetch; an in-memory batch accumulator; an HTTP client's pending-acquire
  queue; any `submit()` whose rejection path was never written.
- **Owner** — [Admission and shedding](../rate-limiting-and-load-shedding/guide.md) (bounds, rejection, scheduling policy);
  `java-performance` (Little’s law) for the arithmetic that predicts it.

## Resource exhaustion

- **Symptom** — failures on endpoints unrelated to the fault: pool acquisition timeouts,
  `Too many open files`, `unable to create native thread`, heap growing with in-flight count.
  The blast radius is wrong for the trigger, which is the tell.
- **Mechanism** — a finite resource (pooled connections, request threads, file descriptors,
  memory per in-flight request) is exhausted by waiting work, failed release or demand beyond
  capacity. Other paths fail on the shared resource even if their own dependencies are healthy.
- **Where it hides** — one pool shared across dependencies; ownership paths missing release
  on cancellation/rejection/failure; a retry sleeping while holding a pooled connection or an open transaction;
  unbounded per-request fan-out after virtual threads removed the bounding pool.
- **Discriminator** — compare acquisition/release counts and borrowed/in-use resources with
  owned work lifetime. Recovery after work terminates supports transient occupancy; outstanding
  borrows after verified quiescence suggest a leak or unaccounted work. Retained idle pool
  capacity alone is not a leak, and missing lifetime evidence keeps the cause unresolved.
- **Owner** — `java-concurrency` (Bulkheads); `database-performance` (Connection pools) for the database
  pool; [Cascading failures](../cascading-failures/guide.md) for the propagation.

## Input explosion

- **Symptom** — one request produces an enormous amount of downstream work: millions of
  queries, a multi-gigabyte response, an exhausted heap. No rate limit was violated.
- **Mechanism** — cost per request is unbounded because the input is. A requests-per-second
  limit is not a limit on work when one request can cost a million times another.
- **Where it hides** — a list field with no maximum length; a query with no `LIMIT` over a
  client-controlled filter; a batch endpoint with no cap; a date range defaulting to "all".
- **Discriminator** — compare actual work per logical request with input size/depth/range,
  separating fan-out from repeated attempts. Rising work with stable attempt counts supports
  input amplification; a high aggregate request rate alone does not. Compare the input with
  its accepted contract before classifying a legitimate large job as malformed.
- **Owner** — [RPC and API contracts](../rpc-and-api-contracts/guide.md) (bound it in the contract) and
  [Admission and shedding](../rate-limiting-and-load-shedding/guide.md) (cost-weighted limits).

## Duplicate processing

- **Symptom** — two records, charges or emails for one intent. Timestamps differ by roughly
  the client timeout plus one backoff, or by a consumer rebalance interval.
- **Mechanism** — delivery is at-least-once and application was not made idempotent. A timeout
  is ambiguous, so a retry may reapply a write that already happened; separately, a consumer
  that processes before committing its offset reprocesses after a rebalance or a crash.
- **Where it hides** — a POST retried after a timeout with no idempotency key; a dedup guard
  written as `if (exists) return;` before an insert, which duplicates under two concurrent
  copies; an effect committed before its acknowledgement was durably recorded.
- **Discriminator** — correlate stable logical IDs and attempt/commit evidence. Two valid
  customer intents or duplicated telemetry can resemble double application; ack-before-effect
  primarily opens a loss window, not this duplicate window.
- **Owner** — [Delivery semantics](../delivery-semantics/guide.md) (why duplicates arrive); [Idempotency](../idempotency/guide.md) (surviving them).

## Gray failure / slow node

- **Symptom** — one instance is up and passing its health check while its clients see ten
  times the normal latency. Fleet averages look fine; per-instance percentiles do not.
- **Mechanism** — health detection and affected clients observe different behavior: the
  probe may omit the failing operation, path, data or load. A node need not be uniformly slow
  for this differential observability to matter.
- **Discriminator** — compare probe and affected operation on the same instance/path/time
  under representative inputs. Rule out a client-only bottleneck or routing skew before
  calling the target faulty.
- **Where it hides** — a health endpoint returning a static 200; a check whose timeout exceeds
  the client's; balancing on liveness but not latency; a dashboard of aggregates only, hiding
  the max-to-mean ratio across instances.
- **Owner** — [Failure models](../failure-models/guide.md) (the fault class, differential observability);
  [Load balancing](../load-balancing-and-routing/guide.md) (outlier ejection and its fleet-ejection hazard);
  `jvm-platform` (Kubernetes lifecycle) (probe design).

## Asymmetric partition

- **Symptom** — the dependency is healthy from one region, node or protocol path and
  unreachable from another; aggregate availability hides a sharply segmented failure.
- **Mechanism** — routing, ACL, DNS, MTU, address-family or one-way network failure violates
  the assumption that reachability is symmetric and global.
- **Where it hides** — one synthetic probe location; only server-side metrics; dual-stack
  resolution with a broken IPv6 path; return traffic through a different firewall.
- **Discriminator** — a source×destination×protocol reachability matrix, including request
  and response direction, differs while target process health remains stable.
- **Owner** — [Failure models](../failure-models/guide.md); `java-performance` (Distributed tracing) and `jvm-platform` (Linux diagnostics) for evidence.

## Metastable failure

- **Symptom** — the initiating load spike or dependency fault is gone, yet retries, queues,
  cache misses or recovery work keep goodput below arrivals and the system does not recover.
- **Mechanism** — feedback maintains a bad equilibrium: expired work consumes capacity,
  retries amplify it, cold caches raise dependency load, or recovery competes with serving.
  Feedback can also reduce useful capacity: growing queues increase GC or contention, which
  lowers goodput and grows queues further. Attempt counts need not rise.
- **Where it hides** — FIFO processing of already-expired work, eager fleet reconnect, cache
  flush on restart, recovery without bandwidth/CPU limits.
- **Discriminator** — after the trigger ends, correlate logical arrivals, attempts/cost per
  request, useful completions and resource pressure to identify the sustaining feedback.
  Compare with a finite backlog shrinking at positive net capacity, or capacity still lost to
  an unresolved trigger. Persistent latency alone does not distinguish these cases. Carry
  evidence from already-authorized containment to the owner; the label does not establish
  which recovery action will work or justify discarding durable obligations.
- **Owner** — [Cascading failures](../cascading-failures/guide.md) and [Admission and shedding](../rate-limiting-and-load-shedding/guide.md).

## Correlated/common-mode failure

- **Symptom** — replicas intended to be independent fail nearly together.
- **Mechanism** — they share software version, credentials, DNS/control plane, quota,
  availability zone, deployment action or workload trigger; replica count overstated fault
  independence.
- **Where it hides** — all replicas in one failure domain; one global secret expiry; one bad
  configuration rolled everywhere; shared connection pool or upstream quota.
- **Discriminator** — group failures by failure-domain labels and change/event timeline, not
  instance ID. Correlation follows a shared dimension.
- **Owner** — [Failure models](../failure-models/guide.md); `architecture-governance` (Architecture characteristics) for required independence.

## Source

- [gRPC deadline propagation](https://grpc.io/docs/guides/deadlines/#deadline-propagation) —
  propagation deducts elapsed time; a fresh full timeout does not preserve the caller's budget.
- [Metastable Failures in the Wild, OSDI 2022](https://www.usenix.org/system/files/osdi22-huang-lexiang.pdf) —
  sections 3.1–3.3 distinguish a trigger from sustaining feedback, including increased work
  and decreased useful capacity.
