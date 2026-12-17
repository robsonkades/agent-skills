# Configuring a cache

These are partial snippets, not standalone applications. Caffeine snippets target the 3.x API
(Java 11+), checked with Caffeine 3.2.2 and `javac --release 11`; import the Caffeine cache types,
`java.time.Duration` and `java.util.concurrent.ThreadLocalRandom`. Supply an immutable
`ProductDto` and a bounded `loadFromSource` implementation. The Redis snippet separately requires
Spring Data Redis 4/Jackson 3 and its supported Java baseline; inspect the project's versions.

## Verify the active cache and load path

Before attributing behavior to a configured cache, follow one real operation to the cache it uses.
In Spring, inspect cache names, `cacheManager`/`cacheResolver`, class-level defaults and effective
bean/profile selection. A bounded Caffeine bean does not protect a method resolved to another
manager. For direct caching, check where the instance is constructed and shared; identical names
or settings do not make independently constructed caches one coordination domain.

In Caffeine 3.2.2, `Cache.get(key, mappingFunction)` computes/populates atomically for that key;
`LoadingCache.get(key)` uses its loader. A separate `getIfPresent`, external load and `put` sequence
does not acquire that guarantee, even on a `LoadingCache`. Prefer the coordinating operation when
same-key work should be shared, respecting its loader restrictions, including no recursive updates
to other mappings in that cache. Null results and failures do not establish a stored value, so
later attempts can load again; this is not an exactly-once effect or a cross-instance guarantee.
Spring's `@Cacheable(sync = true)` likewise requires support from the selected provider; it is not
proof of distributed exclusion. Check the target version and permitted annotation combinations.

Verify with a controlled same-key cold burst: hold the origin operation open, start competing
readers, record actual origin attempts, then release the load and inspect returned/stored values.
Keep a split lookup/load/put variant as a negative control, forcing both lookups to miss before
either fills. Repeat with independent cache instances and with a failed load followed by recovery;
do not classify every later attempt as a broken lock. Use latches/barriers rather than sleep-based
ordering. These checks exercise the integration; provider contracts establish its guarantees, and
separate distinct-key admission and invalidation checks still apply.

Sources: [Caffeine 3.2.2 Cache](https://github.com/ben-manes/caffeine/blob/v3.2.2/caffeine/src/main/java/com/github/benmanes/caffeine/cache/Cache.java),
[LoadingCache](https://github.com/ben-manes/caffeine/blob/v3.2.2/caffeine/src/main/java/com/github/benmanes/caffeine/cache/LoadingCache.java),
and [Spring 6.2.11 Cacheable](https://github.com/spring-projects/spring-framework/blob/v6.2.11/spring-context/src/main/java/org/springframework/cache/annotation/Cacheable.java).

## Bounded by weight when entry sizes vary

```java
// maximumSize counts entries and assumes they cost roughly the same
Cache<String, byte[]> cache = Caffeine.newBuilder()
        .maximumWeight(200L * 1024 * 1024)                 // logical weight budget
        .weigher((String url, byte[] bytes) -> Math.max(1, bytes.length))
        .expireAfterWrite(Duration.ofMinutes(10))
        .recordStats()
        .build();
```

When entry sizes vary by orders of magnitude—HTTP responses, lists, documents—logical weight is
usually better than entry count. The example uses value bytes with a positive floor: Caffeine
does not consider zero-weight entries for size eviction, so empty values otherwise escape that
bound. The floor is not an overhead estimate; choose it and the budget together to limit the
permitted entry count as well as payload weight. A floor of one still permits many tiny entries.
Real retained heap also contains keys, arrays/objects, cache nodes and allocator alignment;
calibrate the weigher against a heap profile rather than calling 200 MiB a hard heap bound.

The `byte[]` values are mutable references. Keep the cache private and copy at insertion and
return boundaries, or establish exclusive ownership that prevents mutation through either alias.
Caffeine does not copy values or reweigh an object when its contents mutate; weights are computed
on entry creation/replacement. Test empty values and caller mutation as well as typical payloads.

Choose a memory budget from container/JVM headroom, live non-cache set, allocation rate and pause
SLO. A percentage such as 25% can be an experiment starting point, never a portable limit. Verify
post-GC occupancy and behavior at maximum occupancy; eviction/maintenance may be asynchronous.

## Jitter for bulk-created entries

```java
Cache<Long, ProductDto> cache = Caffeine.newBuilder()
        .maximumSize(10_000)
        .expireAfter(new Expiry<Long, ProductDto>() {
            private final Duration base = Duration.ofMinutes(10);
            private long jittered() {
                long b = base.toNanos();
                return b - ThreadLocalRandom.current().nextLong(b / 5);   // >80%..100%
            }
            public long expireAfterCreate(Long k, ProductDto v, long now) { return jittered(); }
            public long expireAfterUpdate(Long k, ProductDto v, long now, long d) { return jittered(); }
            public long expireAfterRead(Long k, ProductDto v, long now, long d) { return d; }
        })
        .recordStats()
        .build();
```

This uses ten minutes as the maximum local lifetime, not the midpoint. Subtract source lag and
load duration from a business age budget first. Jitter helps when expiry clusters after preload,
deploys or invalidation; measure correlations even when entries usually arrive individually.

Note that `expireAfter(Expiry)` is **mutually exclusive** with `expireAfterWrite`.

## Removing the miss on hot keys

```java
Caffeine.newBuilder()
        .maximumSize(10_000)
        .refreshAfterWrite(Duration.ofMinutes(5))
        .expireAfterWrite(Duration.ofMinutes(30))
        .recordStats()
        .build(key -> loadFromSource(key));
```

`refreshAfterWrite` makes an entry eligible; the first later access initiates asynchronous reload
and normally receives the old value. Failed refresh retains it until expiry; expiration makes it
invisible to cache lookups even if physical cleanup occurs later. A completed reload can itself
be stale, so entry lifetime is not source-data age. Configure an owned executor with bounded
loader concurrency and deadlines when blocking work matters; close it with the application.

For async loading, `AsyncCacheLoader.asyncLoad` takes `(K key, Executor executor)` — **two**
parameters and returns a future. `buildAsync` also accepts a one-argument `CacheLoader` returning
a value, which Caffeine executes asynchronously. Choose the overload by loader contract;
do not accidentally create a cache whose values are themselves futures.

## Bound origin work separately

Separate served requests, hit/miss lookups and actual load attempts. Same-key misses can share
one load; a hit can trigger refresh; scheduled warming can load without a request. Count first
attempts by trigger and retries separately, without counting one refresh twice. The shortcut
`origin rate = request rate × miss ratio` applies only when each miss causes one load and no
other origin work occurs. Background loads can affect foreground latency through shared capacity.

`maximumSize`/`maximumWeight` bound retained cache entries, not admitted loader operations or
their buffers. Test many distinct cold keys against a blocked origin, not only many callers
of one key. Bound concurrent source calls and queued work with an explicit rejection/stale-serve
policy; a fixed-size executor with an unbounded queue merely moves the overload. Cache size,
singleflight and TTL are not substitutes for this admission policy.

Apply the bound where the origin work actually executes. An async loader can ignore Caffeine's
executor and submit to another client/executor. A future timeout need not stop the underlying
request; count work until it actually ends, or abandoned calls can escape the intended limit.
Exercise refresh rejection, timeout and recovery as well as ordinary misses. Sharing a cache's
executor with maintenance requires checking the selected executor/rejection behavior too.

## Authorize cache hits

Derive tenant/principal context from authenticated state; a caller-supplied tenant key is not
proof of access. Keep the authorization check on a path that executes even when the value is
already cached. A per-principal key prevents cross-principal reuse but does not revoke a cached
allow decision when that same principal loses a role or resource access.

For Spring, `@Cacheable` can skip the annotated method body. Inspect the actual proxy/advice
chain and test both hit and miss paths instead of relying on annotation placement alone.
Separate reusable data caching from permission evaluation when useful. If permission decisions
are themselves cached, define their revocation/version/expiry contract explicitly; a long data
TTL must not silently become the access-revocation delay.

Use hostile checks: fill as an authorized caller, revoke access without changing the data key,
then repeat the call; repeat under another tenant and with forged tenant input. The result must
follow the declared authorization contract on hits and misses, without exposing cached data.
These checks target cache integration; they do not establish a complete authorization policy.

Contracts checked 2026-09-19 against the [Caffeine refresh documentation](https://github.com/ben-manes/caffeine/wiki/Refresh),
[3.2.2 builder](https://raw.githubusercontent.com/ben-manes/caffeine/v3.2.2/caffeine/src/main/java/com/github/benmanes/caffeine/cache/Caffeine.java)
and [Spring caching documentation](https://docs.spring.io/spring-framework/reference/integration/cache/annotations.html).
The admission and authorization checks are design consequences, not evidence of a target
application's actual executor, advice order or permission behavior.

## Redis

For direct `RedisTemplate.opsForValue()` access, configure the template used by that operation:

```java
// Spring Data Redis 4 / Jackson 3: use a typed serializer when the cache has one value schema
template.setValueSerializer(new JacksonJsonRedisSerializer<>(ProductDto.class));
```

This does not configure `RedisCacheManager`. For `@Cacheable` using Redis, retain the immutable
configuration returned by `RedisCacheConfiguration.serializeValuesWith(...)`, supplying a
`SerializationPair.fromSerializer(serializer)`, and attach it to the selected manager/cache.
Use per-cache configuration when value types differ. Its default configuration uses JDK value
serialization and no expiration; derive `entryTtl(...)` from the freshness contract rather than
assuming the template or another cache's TTL applies. For template hash operations, configure
the separate hash-key/hash-value serializers too; `setValueSerializer` does not change them.

Check the effective path with an isolated key: write through the real annotated method or
template view, inspect stored bytes and remaining TTL, then read through a fresh application
instance using the intended configuration. Include existing-format values in migration checks;
changing the serializer does not convert stored entries. If manual and annotation-based access
share entries, verify identical key encoding/prefixes, value format and expiry behavior.

These separate configuration paths are defined by the Spring Data Redis 4.0.0
[cache configuration](https://github.com/spring-projects/spring-data-redis/blob/4.0.0/src/main/java/org/springframework/data/redis/cache/RedisCacheConfiguration.java),
[cache manager](https://github.com/spring-projects/spring-data-redis/blob/4.0.0/src/main/java/org/springframework/data/redis/cache/RedisCacheManager.java)
and [template](https://github.com/spring-projects/spring-data-redis/blob/4.0.0/src/main/java/org/springframework/data/redis/core/RedisTemplate.java).
The isolated round trip checks the target integration; source contracts alone do not prove its wiring.

For Spring Data Redis 3.x/Jackson 2 the class names differ. Do not use `Object.class` and then
assume concrete types reappear; untyped JSON normally yields maps unless explicit safe type
metadata is configured. Spring Data Redis 4's generic Jackson 3 serializer does not enable
default typing by default; the deprecated Jackson 2 generic serializer did.

- `maxmemory-policy` explicitly configured — the default `noeviction` **rejects memory-growing writes**
  when full.
- Monitor `evicted_keys`, rejected writes, RSS/allocator fragmentation and host/container swap or
  major faults. `mem_fragmentation_ratio` alone is not a reliable swap detector.
- Version the key prefix for format changes and stage the cold-namespace transition within origin
  capacity. Coexistence also consumes memory; `FLUSHALL` is not a safe warming strategy.

### Write and eviction completion

In Spring Data Redis 4.0.0, the default writer uses asynchronous `put`, `evict` and `clear` when
its connection factory implements `ReactiveRedisConnectionFactory`. Returning from these calls
does not establish that Redis applied the change; observe delayed completion and failure too.
Inspect the actual writer and decorators, not just whether the service method is synchronous.

If the contract permits a bounded stale window, deferred writes may be acceptable with completion
lag inside that age budget and a fallback preserving the bound if a mutation stalls or fails.
If callers depend on completion before proceeding,
configure the selected writer with `RedisCacheWriter.create(connectionFactory,
configurer -> configurer.immediateWrites())`, or use the relevant immediate operation:
`RedisCache.evictIfPresent(key)` or `RedisCache.invalidate()`. These paths block; account for
latency/deadlines and avoid blocking an event-loop thread. They do not make the database and cache
one transaction or prevent an older in-flight fill from restoring stale data. Retain the commit
ordering, late-fill and replica-read checks required by the full consistency contract.

Verify with a controlled delayed operation: seed an old value, hold the cache mutation pending,
invoke the real update/eviction path, and read from another instance before releasing it. Check
the declared visibility boundary, then inject a failed mutation and verify the recovery path.
Test both accepted-staleness and required-completion policies; a fixed sleep or a method-return
timestamp is not proof of completion. These are integration checks to execute, not recorded passes.

Sources: Spring Data Redis 4.0.0
[writer implementation](https://github.com/spring-projects/spring-data-redis/blob/4.0.0/src/main/java/org/springframework/data/redis/cache/DefaultRedisCacheWriter.java),
[immediate-write contract](https://github.com/spring-projects/spring-data-redis/blob/4.0.0/src/main/java/org/springframework/data/redis/cache/RedisCacheWriter.java)
and [cache operations](https://github.com/spring-projects/spring-data-redis/blob/4.0.0/src/main/java/org/springframework/data/redis/cache/RedisCache.java).
Check the resolved release before applying these APIs; no dependency upgrade is implied.

## Near-cache (L1 + L2)

- [ ] Cross-instance freshness contract explicit; invalidation implemented if needed (pub/sub, Kafka or CDC)
- [ ] For changing values, L1 stale-age bound derived across layers; TTL can limit a lost event's impact
- [ ] Metrics separated per layer (L1, L2, source) — an aggregate hit rate hides which
      layer is working
- [ ] L2 outage policy tested: bounded fallback/origin traffic, stale serve, rejection or load shedding
- [ ] Invalidation propagation, or the identity/freshness contract permitting its absence, tested

Redis pub/sub is fire-and-forget. An instance disconnected at publish time misses the
message. TTL removes that local entry, but refilling from stale L2 can extend observed staleness.
Carry source versions/freshness budgets through both layers. Publish only after commit; if loss between commit and publish exceeds the
staleness policy, an `AFTER_COMMIT` listener is insufficient—use transactional outbox/CDC or
version-checked cache reads.

## Query results and invalidation

Use this when an entry is a list, page, count, aggregate or joined projection. Record its source
dependencies and all result-affecting key dimensions, including stable ordering and pagination.
An entity's version is not a version of a query's membership.

Consider a cached empty query `available products in tenant A/category C`. Inserting an available
product into C changes that result, but evicting only `product:<id>` leaves the empty query intact.
A move from category B to C affects both categories; deleting an item can shift subsequent pages.
Tracking only IDs already in a result misses newly qualifying rows and empty results.

Choose the smallest mechanism satisfying the read contract:

- With an accepted stale window, bounded TTL may be sufficient; include upstream lag and avoid
  presenting it as immediate post-commit visibility. If query reuse is low, skip this cache.
- When affected keys can be identified cheaply, invalidate those dependencies after commit,
  including inserts/deletes, with the delivery and concurrent-fill protections described above.
- A per-tenant/category generation can make older query keys unreachable without enumerating
  pages, but generation observation, source reads and fills need an ordering protocol. Broader
  invalidation reduces bookkeeping while increasing misses and origin work. Budget obsolete
  generations for eviction; changing a namespace does not reclaim them automatically.
- For strict post-commit visibility without such a protocol, read an authoritative source that
  meets the required isolation/replica guarantees. Adding an outbox alone does not eliminate the
  interval before its event is applied.

Exercise this adversarial schedule: pause an old query after reading its source snapshot, commit
a qualifying insert, deliver invalidation, then release the old fill and start a new reader.
The new reader must not receive the old result outside the declared stale window. A generation
scheme must not label that old snapshot with a freshly observed generation after the load. Also
test empty-to-nonempty, delete/page shift and a row moving between predicates. These are design
counterexamples and proposed tests, not evidence that a particular application passes them.

The [Spring default key implementation](https://github.com/spring-projects/spring-framework/blob/v6.2.11/spring-context/src/main/java/org/springframework/cache/interceptor/SimpleKeyGenerator.java)
also establishes that operation identity must be supplied separately when sharing a cache:
`getProduct(7L)` and `getStock(7L)` otherwise use equal default keys. Keep cache names/key namespaces
aligned across reads, writes and evictions, and test collisions before testing hit-rate gains.

## Before implementing

- [ ] Source latency distribution, origin work and sustainable capacity measured
- [ ] Access distribution measured from real data
- [ ] `h` projected from that distribution for the intended `maximumSize`
- [ ] Saved origin work and full hit/miss latency costs compared with the uncached path
- [ ] `maximumSize` or `maximumWeight` set — weight if entry sizes vary widely
- [ ] Logical weight calibrated to retained memory; full-cache post-GC/SLO headroom verified
- [ ] TTL/other freshness mechanism derived from stale-data tolerance, or immutable identity verified
- [ ] Jitter in the TTL if expiring entries are created in bulk
- [ ] Values are immutable/versioned projections; entity-cache semantics are explicit
- [ ] `recordStats()` enabled
- [ ] Invalidation strategy defined **and** tested where the freshness contract requires it
- [ ] Query dependencies cover inserts, deletes, membership/order changes and empty results
- [ ] Cache key includes every tenant/authorization/locale dimension affecting the value
- [ ] Authorization/revocation works on warm hits, including hostile tenant input
- [ ] Distinct-key misses, refresh and warm-up share a measured origin admission budget
- [ ] Cache-outage, loader-timeout, stale-fill race and cold-start behavior tested
