# Routing, shards and experiments through an ambassador

## Selection unit and long-lived traffic

Establish what the proxy can select independently before promising a split or cutover:

- A TCP proxy selects an upstream for a connection. All opaque requests on that connection
  follow that selection; a 10% connection weight does not establish 10% of RPCs, bytes or users.
- An HTTP-aware proxy can select a route for each new request, including separate HTTP/2
  streams on a reused downstream connection. Upstream connection reuse does not by itself
  force those requests to the same variant. Verify the actual filter/protocol configuration.
- One streaming RPC or upgraded WebSocket session is not a sequence of independently routed
  requests. Moving its later messages requires application/protocol support, not another weight.

If per-operation routing is required but end-to-end encryption must remain opaque to the
proxy, retain client-side routing or a suitable protocol-aware endpoint. Do not silently
terminate TLS or replace the requirement with a connection percentage. If connection-level
assignment satisfies the requirement, a TCP proxy can be adequate without HTTP inspection.

For updates and rollback, distinguish **accepted configuration**, **selection for new work**
and **retirement of old traffic**. Inspect which resource changed: route, endpoint, cluster or
listener updates can have different connection effects. Do not assume hot reload closes every
old flow, or that a drain operation is supported by every network filter. Keep new destinations
ready before routing to them, and retain old destinations as required by active work and rollback.

A finite cutover deadline may require bounded stream lifetimes or deliberate disconnects.
An idle timeout does not bound a continuously active stream. Agree whether interruption is
acceptable and how the client reconnects/resumes, including possible gaps or duplicate effects;
transport reconnection alone does not restore application session state. If the service has no
resume protocol and interruption is forbidden, preserve the old destination until completion
or report the conflicting cutover requirement. Pass container shutdown timing to [Sidecars](../sidecar-pattern/guide.md).

Test with connections and streams opened **before** the update as well as new ones. Record
actual serving destinations, active old flows, interruption/recovery and time to retire them.
Exercise rollback too. Config-version agreement and new-connection smoke tests cannot establish
that long-lived traffic has left the old destination.

## Shard-aware routing

The app issues a request that carries the shard key while delegating physical shard selection.
Illustrative request metadata, not executable proxy configuration:

```
GET /v1/accounts/AC-91823/balance          # key in the path
X-Shard-Key: AC-91823                      # or in a header, when the path is opaque
```

The ambassador extracts the key, evaluates the datastore's agreed placement contract, and
forwards to an eligible owner. It needs agreed key encoding, an authoritative map version and
datastore ownership rules; a generic hash of proxy endpoints is not automatically that contract. Two
mechanical rules follow:

- **Prefer a key in visible request metadata** — path or trusted header. Body extraction
  requires protocol/schema-aware parsing and may require buffering; establish size limits,
  schema compatibility and measured cost before choosing it. Neither body nor headers are
  visible through TLS pass-through. Verify key authorization; a caller-supplied shard key
  must not let the caller select another tenant's data.
- **The shard function is not this guide's.** Whether it is modulo, a range map or a hash
  ring, and how it behaves when a node is added, is `distributed-systems` (Consistent hashing) and
  `distributed-systems` (Sharding and partitioning). The ambassador is where it is _evaluated_, not where it is
  designed.

Multi-key requests require an explicit contract. The app can still form a logical batch, but
an ordinary proxy cannot necessarily partition it by shard. A protocol-aware proxy or upstream
coordinator may do that; otherwise the app must split it or the API must reject cross-shard
batches. Name who owns partial failure and atomicity rather than assuming scatter/gather support.

### Failover preserves shard ownership

Separate **key → logical shard** from **shard → eligible serving endpoint**. Ring-hash host
selection can move a key when hosts change; it does not copy its data or transfer ownership.
Health checks, outlier ejection, retries and priority failover must not redirect stateful
requests to another shard merely because it is healthy. Balance only among replicas authorized
for the operation: a readable follower is not necessarily an eligible writer.

For example, if A owns account K and unrelated shard B remains healthy after A fails, routing
K to B is not recovery. Use the datastore's authorized replica/forwarding protocol, or return
a bounded unavailable result. Stateless frontends that can all reach K are a different case;
do not infer state ownership from a service name or deployment topology.

Record the source and version of the ownership map, plus behavior when it is absent or stale.
A last-known map is usable only while its ownership remains valid or the datastore safely
rejects/forwards stale-owner requests. Test owner loss, ejection, fallback and retry with disjoint shard fixtures;
assert that no request is served by an unauthorized shard, including when only that shard is
healthy. Keep placement/migration protocol design in `distributed-systems` (Sharding and partitioning).

### The resharding window

Moving a key from shard A to shard B has an interval in which both are plausible owners. In
that window:

- Routing alone guarantees **no execution ordering**, even within one shard: concurrent
  connections, streams and retries can reorder operations. Any ordering guarantee needs an
  upstream sequencing/consistency contract. During a move, an in-flight read can hit the old
  owner after a write hit the new one.
- Config distribution is not an atomic fleet-wide cutover. Mixed maps and in-flight requests
  require a migration protocol owned by the datastore: for example fenced ownership with
  forwarding, or quiescing and draining writes before a synchronized handoff. Forwarding or
  read-only mode alone does not prove data transfer, read consistency or stale-writer safety.
  Test stale-map requests and retries during cutover and rollback; do not design the shard
  migration protocol inside a routing change.
- Verify convergence by asserting the config version each ambassador reports, not by waiting a
  fixed number of seconds.

## Canary and A/B

The following request splits require request-visible routing. For TCP connections or messages
inside a long-lived stream, use the selection-unit contract above and measure that population.

| Split by                                           | Selects                                      | Property                                                                            | Use when                                                   |
| -------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Percentage of requests                             | A weighted random or hash-of-request choice  | Not stable per user: consecutive requests can differ                                | Infrastructure canaries where per-user consistency is moot |
| Hash of a trusted subject key plus experiment salt | The same subject usually maps to one variant | Stable for a fixed algorithm/config; weight or algorithm changes can remap subjects | Product A/B tests after privacy and trust-boundary review  |
| Explicit header (`x-variant`)                      | Whoever sets the header                      | Deterministic, and abusable — never trust it from outside the perimeter             | Internal testing, dogfooding, debug routes                 |

Two things go wrong reliably. First, a canary weighted at 5% of _requests_ is not 5% of
_users_, and a single heavy client can be most of the canary traffic — check the distribution
of requests per caller before believing the number. Second, sticky splits become sticky bugs:
a user hashed into a broken variant can stay there after a weight change. Define and test an
explicit disable/override path that removes the broken variant, including persisted assignments.

Distinguish **variant assignment** from **host selection within that variant**. A backend
ring-hash policy alone does not make a weighted cluster split stable per subject. Name the
mechanism that selects the variant, its missing-key behavior, and whether app retries, proxy
retries or failover can change it. Test the same subjects across multiple pods and new client
requests, then during reweighting and rollback. Per-request route stability alone does not
establish per-subject stability across an experiment.

## Shadow (mirrored) traffic

For a shadow experiment, **prevent production side effects** structurally, not by convention.
An intended production dual-write is a different migration contract, not harmless mirroring.

First verify mirroring support for the actual protocol and operation. Envoy 1.40.2's
[request-mirror policy](https://www.envoyproxy.io/docs/envoy/v1.40.2/api-v3/config/route/v3/route_components.proto#envoy-v3-api-msg-config-route-v3-routeaction-requestmirrorpolicy)
does not support HTTP CONNECT or upgrades. A successful ordinary HTTP mirror therefore does
not establish WebSocket-session mirroring. Keep unsupported session replay conditional on a
separate protocol-aware mechanism; do not change TLS or the session contract implicitly.

- the shadow deployment uses an isolated datastore, or verified read-only credentials;
  also constrain queues, caches, object stores and other mutable systems;
- the primary does not wait for the mirror response; disable shadow retries by default and
  verify effective behavior in the selected proxy. Bound mirror buffering, concurrency and
  timeouts, with drops under saturation, so asynchronous work cannot exhaust primary resources;
- outbound calls made _by_ the shadow are themselves stubbed or blocked, or your mirror sends
  duplicate payments to a third party;
- mirrored requests are labelled (a header) so downstream logs and metrics can exclude them.

At mirror fraction f, one shadow attempt adds approximately f times the eligible request count;
100% mirroring doubles that count, not necessarily CPU or downstream load. Fan-out and retries
can amplify it. Ramp against measured headroom, test a stalled shadow, and block external
side effects such as payments and email. Confirm copied payloads and credentials are allowed
in the shadow environment. Response comparison requires an explicit capture mechanism;
many proxies discard mirror responses. Compare offline rather than adding a latency dependency.

## Making a split observable

"The config says 10%" is not evidence. What you must be able to query:

- **Logical request and upstream attempt counts by variant** over matching windows, with
  eligible requests as the split denominator. Reconcile retry, mirror, local rejection and
  telemetry semantics before attributing a discrepancy to lost traffic. A finite random sample
  need not equal the configured percentage exactly; state the observation window and tolerance.
- **Error rate and latency per variant, plus whole-service SLOs.** Compare variants over
  comparable cohorts and windows. With a fixed 5% request share and unchanged control error
  rate, the pooled error-rate change is 5% of the canary's change; dilution can hide a regression,
  but does not guarantee invisibility. Shared backends can degrade both variants together, so
  relative parity is insufficient to continue rollout. See [canary isolation and monitoring](https://sre.google/workbook/canarying-releases/).
  Percentile aggregation rules are `java-performance` (Latency statistics).
- **Correlatable routing evidence.** Use access logs or traces with a request ID, selected
  route, attempt destination and local failure reason. A response header can help internal
  debugging, but is optional and may disclose topology; public responses can carry an opaque
  correlation ID. Route selection alone does not prove the selected upstream served the call.
- **The config version each ambassador is running.** Expose it through a bounded info metric,
  status endpoint or structured log and alert on fleet disagreement. Avoid an ever-growing label
  value on every traffic series; stale proxies holding old routes otherwise look like routing
  bugs in the current config.

An experiment with no metric that could show it failing has not been run — it has been
deployed.

## Source grounding

Rechecked on 2026-11-30 against Envoy **1.40.2**, commit
[`b2d89e0ae53916f28770771fbdd49c5c99c5c5a2`](https://github.com/envoyproxy/envoy/tree/b2d89e0ae53916f28770771fbdd49c5c99c5c5a2).
These release-specific sources replace the moving development links used in checks on
2026-09-05, 2026-09-19 and 2026-09-25. This evidence baseline does not require upgrading the
consumer's proxy; verify the deployed version and protocol before configuring it.

[Envoy HTTP routing](https://www.envoyproxy.io/docs/envoy/v1.40.2/intro/arch_overview/http/http_routing)
documents cluster selection and per-request route stability;
[Envoy load balancers](https://www.envoyproxy.io/docs/envoy/v1.40.2/intro/arch_overview/upstream/load_balancing/load_balancers)
describes ring-hash host selection within a cluster. The distinction motivates the variant
assignment tests above. The [request-mirror API source](https://github.com/envoyproxy/envoy/blob/b2d89e0ae53916f28770771fbdd49c5c99c5c5a2/api/envoy/config/route/v3/route_components.proto)
documents asynchronous duplication, ignored responses and the CONNECT/upgrade exclusions.
The ordering counterexample, mixed-map checks and isolation requirements above are engineering
reasoning and validation criteria, not claims that a particular migration has been tested.

The load-balancer source describes host-set remapping, and
[Envoy priority levels](https://www.envoyproxy.io/docs/envoy/v1.40.2/intro/arch_overview/upstream/load_balancing/priority)
describes health-driven movement between priority levels. The ownership constraint follows
from the stated disjoint-shard contract; neither mechanism transfers datastore ownership.

[Envoy TCP proxy](https://www.envoyproxy.io/docs/envoy/v1.40.2/configuration/listeners/network_filters/tcp_proxy_filter)
documents per-connection cluster selection; the HTTP routing source above documents request
routing. [Envoy draining](https://www.envoyproxy.io/docs/envoy/v1.40.2/intro/arch_overview/operations/draining)
describes filter-dependent drain support and passive completion of existing upstream streams.
[Envoy timeout semantics](https://www.envoyproxy.io/docs/envoy/v1.40.2/faq/configuration/timeouts)
distinguishes idle, connection and stream limits.
[Envoy xDS sequencing](https://www.envoyproxy.io/docs/envoy/v1.40.2/configuration/overview/xds_api#aggregated-discovery-service)
explains why destination resources precede routes referencing them. These sources support
the distinctions, not a guarantee about an unspecified proxy release. Application recovery and
old-flow tests above are required design evidence, not an executed migration.
