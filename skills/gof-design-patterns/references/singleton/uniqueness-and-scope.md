# "There must be only one" — one per what?

Every singleton requirement is really a scope statement with the scope left out. Fill it in
before choosing a mechanism; the wrong row is the defect.

## The ladder

| Scope           | Mechanism that provides it                                                                          | What defeats it                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Thread          | ThreadLocal binding; ScopedValue binds dynamic context, not uniqueness                              | Work handed to another thread; a pooled thread not cleaned up                                     |
| Class loader    | One field per defining Class; inspect other construction paths                                      | Independent definitions in app servers, plugins, hot reload or test runners                       |
| Process (JVM)   | One defining class/static, or one bean definition per container                                     | A second application context (common in tests); a child class loader                              |
| Container / pod | No additional guarantee; inspect actual processes/containers                                        | A sidecar or second JVM in the same pod                                                           |
| Node / host     | OS-enforced lock/socket; pid file alone is not a lock                                               | Separate namespaces; file existence alone does not establish active lock ownership                |
| Cluster         | Leader election (`distributed-systems` (Leader election)) or a lock with a lease (Locks and leases) | Lease expiry under GC pause or network partition — stale actors may overlap without a fixed bound |
| Region / global | Consensus across zones, or a single-writer design                                                   | Partitions between regions; latency making the design unusable                                    |
| "The system"    | Explicit authority/effect protocol; repeated effects may permit idempotency                         | Treating instance identity or repeat suppression as universal effect exclusion                    |

Two rows deserve emphasis.

**Class loader, not JVM.** A static field belongs to its defining Class; other creation paths can
still make objects. The same binary name defined
by two loaders yields two independent "singletons" whose `instanceof` checks against each other
fail. This is a live concern for application servers, OSGi-style plugin systems, and test
frameworks that isolate class paths. It is also why an enum singleton's identity can surprise:
the enum constant is unique per loader, and serialisation across loaders does not preserve
identity.

Parent delegation to the same definition shares that Class; merely having two child loaders does
not prove two definitions. A leftover file likewise does not prove an active OS lock: a
[Java FileLock](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/nio/channels/FileLock.html)
has its own held/released lifetime, separate from the file's existence.

**Election is not effect exclusion by itself.** Elections may use terms/quorums rather than
leases. A paused or partitioned former leader can continue acting on stale authority, with no
universal bound on the overlap. Have the effect-owning resource reject stale authority (for
example through fencing/epochs), and separately address duplicate effects. Idempotency does not
prevent conflicting distinct operations or provide leadership (`distributed-systems` (Failure catalogue)).
For a term/quorum election example, see [Raft §5.2](https://raft.github.io/raft.pdf); protecting
effects outside the replicated state machine still needs its own authority boundary.

## Requirements that look like singletons and are not

| Stated requirement                      | What it actually needs                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------- |
| "The nightly job must run once"         | Durable run identity/progress, idempotent effects and a scheduling/coordination policy |
| "Ids must be unique"                    | A collision policy: probabilistic IDs or coordinated unique node/range allocation      |
| "Only one connection pool"              | Pool per owned datasource/credentials/lifecycle; budget all pools and peak replicas    |
| "Rate limit to 100 req/s"               | Shared enforcement or allocated budgets accounting for bursts, skew and changing N     |
| "Cache must be consistent"              | Explicit consistency/invalidation policy; TTL alone is not coherence                   |
| "Configuration loaded once"             | Owned loading/snapshot/reload policy; inspect actual definitions and lifecycle         |
| "The scheduler must not overlap itself" | Local exclusion or distributed lease as scoped; expiry does not stop running work      |

The pattern in the right-hand column: **the requirement is about an effect, not an instance.**
Once restated as an effect, compare scoped ownership, per-replica budgets and safe repeat handling
with any actual exclusive-writer requirement. Idempotency alone does not eliminate that requirement.

## Per-replica budgets — the arithmetic that gets forgotten

For independent instances with equal limits, these are configured aggregate ceilings or potential
concurrency, not measured demand:

```text
maxPoolSize: 20    ×  8 replicas  = capacity for up to 160 connections
database max_connections: 100     → possible refusal if actual aggregate demand exceeds headroom

rate limiter: 100 rps (in-process)  ×  8 replicas = aggregate allowance 800 rps

warm-up job on startup (singleton per process) × 8 = up to 8 overlapping warm-ups
```

State the limiter's window/burst semantics, skew, rollout overlap and other clients before using
these figures as a resource budget. A single replica can also exceed available capacity; compare
actual usage and rejected work with configured ceilings before diagnosing a failure.

## Choosing a distributed mechanism

```text
Work must happen exactly once, and duplicates are harmful
        → define the logical operation key and atomically couple deduplication
          with its effect/result, or reconcile unknown remote outcomes. A key
          alone and a lock alone do not guarantee exactly-once effects (idempotency).

Duplicate effort is merely wasteful, and missing an individual scheduled
attempt is acceptable
        → a lease-based lock (ShedLock, Redis with a token, a DB row) may suffice.
          Accept possible overlap and skipped attempts under its failure model.

A single writer is needed for correctness
        → leader election with fencing tokens, and reject writes whose
          token is stale. A lease alone cannot stop a paused stale writer.

A resource must be held by one process at a time
        → prefer enforcement at the resource. A unique constraint protects
          a key, not arbitrary work; advisory locks need cooperating users and
          correct lifetime. One active consumer can still redeliver work or leave
          a stale worker running after failover.
```

Excluding competing attempts does not ensure that a required run completes. If each logical
run must eventually finish, retain durable run identity/progress and a recovery policy for
missed triggers or owner failure, alongside repeat-safe effects. Lease expiry permits another
acquisition; it does not replay skipped work or prove that the previous owner finished.
For example, [ShedLock](https://github.com/lukas-krecan/ShedLock#shedlock-is-not-a-distributed-scheduler)
skips contending invocations rather than queueing them. Check failure after acquisition but
before the effect, effect success before progress is recorded, and all replicas being down at
the scheduled time. Reuse an adequate durable scheduler/job protocol rather than adding one
solely because there are multiple replicas.

Match resource guarantees to the effect and failure model. A local constraint or queue assignment
does not imply consensus across deployments; route implementation to the coordination specialists.

## Spring's singleton scope, precisely

`@Scope("singleton")` means one instance per bean definition per container, as documented by
[Spring 6.2.7 bean scopes](https://github.com/spring-projects/spring-framework/blob/v6.2.7/framework-docs/modules/ROOT/pages/core/beans/factory-scopes.adoc).
Consequences worth knowing:

- Two definitions of one class can produce two instances even in one context. Child contexts may
  inherit a parent's instance or define another; inspect actual registration and lookup.
- A single definition does not constrain every Java call to its factory. With
  `@Configuration(proxyBeanMethods=false)` or other lite `@Bean` processing, an inter-bean call
  such as `new Worker(client())` executes `client()` as an ordinary method. If that method
  allocates, it can create an extra object outside the cached bean and its managed lifecycle.
  Use a factory parameter such as `worker(Client client)` to receive the managed collaborator.
  Conversely, an interceptable call on a container-enhanced full configuration can legitimately
  reuse the singleton; a manually constructed configuration object is not that enhanced instance.
  Check the mode and receiver before changing adequate wiring. See
  [Spring 6.2.7 `proxyBeanMethods`](<https://docs.spring.io/spring-framework/docs/6.2.7/javadoc-api/org/springframework/context/annotation/Configuration.html#proxyBeanMethods()>).
- For container-managed creation/destruction, lifecycle configuration gives initialization an
  owner. Still establish who closes the context/resource and whether an injected object is borrowed;
  injection alone does not transfer lifetime ownership.
  For resource-holding beans, compare the objects actually used by consumers with the managed
  instance and check creation/close counts across context shutdown. Counting bean definitions or
  repeated `getBean` results alone misses extra objects made by direct factory calls;
  closing every borrowed reference separately is not the repair.
- A prototype directly injected into a singleton is resolved during singleton creation and retained;
  prototype scope does not supply a new object on each method call. If each operation needs a fresh
  instance, obtain it from a configured provider/factory at that operation's boundary and assign
  its cleanup owner: the container does not invoke prototype destruction callbacks.
- Injecting it avoids a global accessor; a static ApplicationContext/service locator reintroduces
  global access despite the bean scope. Inspect callers rather than inferring this from annotations.
- Mutable request state needs correct isolation, ownership and synchronization as applicable;
  singleton scope alone does not protect concurrent or successive requests
  (`java-language`, dependency inversion).
