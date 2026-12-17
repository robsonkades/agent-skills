# Routing modes: algorithms, health, ejection and drain

## Algorithms, by the property each equalises

Round-robin rows below describe request-level routing; at L4 their unit is a transport flow.

| Algorithm                      | Equalises                                              | Right when                                                             | Fails when                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Round-robin                    | Request **count** per backend                          | Request cost is uniform and backends are homogeneous                   | Cost varies: counts are even, latency is not. A slow backend receives its full share until ejected                                                   |
| Weighted round-robin           | Count in proportion to a static weight                 | Backends differ in capacity by a known, stable factor                  | The weight is a guess that nobody revisits after the instance types change                                                                           |
| Least-request                  | Outstanding request count (often weighted)             | Duration varies and active count correlates with remaining work        | Long streams, heterogeneous costs/capacity or cold endpoints distort the signal                                                                      |
| Least-connections              | Open transport connections                             | Connections are comparable units of work                               | HTTP/2 multiplexing or idle pools make connections incomparable                                                                                      |
| Power of two random choices    | Chosen load signal over two candidates                 | Global load state is costly/stale and endpoint set is large            | Tiny/locality-constrained pools, bad load signal, or heterogeneous weights need adaptation                                                           |
| Random                         | Expected routing-unit share under chosen probabilities | Backends are homogeneous and you want no load coordination             | Too few selections or unequal request cost can leave work skew; no load signal corrects it                                                           |
| Consistent hashing on a key    | Key → backend **placement**                            | The backend caches or owns per-key state                               | A backend is added or removed: some fraction of keys move. This is [Sharding and partitioning](../sharding-and-partitioning/guide.md), not balancing |
| Session affinity (cookie / IP) | Client → backend stickiness                            | Locality is useful and loss/rebinding is allowed by the state contract | The backend dies, drains, or the affinity table rebuilds — see [Stateless services](../stateless-service-design/guide.md)                            |

### When random candidates reduce herding

A least-loaded policy with a fresh view can select the smallest measured load. Distributed
balancers may instead share a stale picture. If they choose deterministically from it,
multiple balancers identify the same replica as
idlest and send their next requests there, so the fleet can herd onto whichever replica most
recently looked free. The replica becomes the hottest, the next update herds everyone onto a
different one, and load oscillates.

Picking two candidates independently and choosing the less loaded reduces shared herding and
gives strong theoretical balance under assumptions of homogeneous servers and independent
arrivals. Real implementations need weighting, locality, circuit state and a meaningful local
load signal; it is a candidate default, not universally best.

### Newly ready endpoints and warm capacity

A new endpoint's zero outstanding requests do not establish that it can handle its full share.
If measured capacity rises after readiness, compare a supported slow-start/weight ramp with
prewarming before routing eligibility. Keep full weight when the endpoint already meets the
required latency and throughput; do not add a ramp merely because a process is new. If it
cannot yet serve correct responses, keep it ineligible instead of disguising that failure with
a small routing weight; lifecycle readiness belongs to `jvm-platform` (Kubernetes lifecycle).

Envoy 1.35.0 supports slow start for round-robin and least-request policies. Verify the deployed
algorithm, effective window, minimum weight and entry/re-entry conditions. A timer expiring is
not evidence that caches or code paths warmed, especially with sparse traffic. Low weights can
starve an endpoint of the work it needs to warm up.

A weight ramp redistributes traffic; it does not reduce offered load. The remaining endpoints
must carry the displaced work while added capacity ramps. Equal ramps for an entirely new pool
provide little relative protection, and a single eligible endpoint still receives that pool's
traffic. During a demand surge, compare earlier scale-out, prewarming or admission control when
a longer ramp would overload the old pool. Measure time to usable capacity as well as the new
endpoint's latency; no universal warm-up duration follows from a successful health check.

## Health checking and outlier ejection

Two different mechanisms; keep them distinct.

- **Active health check** — the balancer probes the backend on an interval. It costs a request
  per backend per interval and detects an unresponsive backend even with no traffic.
- **Passive health check / outlier ejection** — the balancer observes request outcomes or
  upstream connection failures; the configured policy decides whether to remove a detected
  outlier temporarily. It costs no additional probe traffic, but needs counters/processing
  and detects only what traffic reveals.

Settings that decide the behaviour, by role:

| Setting                     | Role                                                                   | Getting it wrong                                                                                          |
| --------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Interval                    | How often the backend is probed                                        | Too short: probe load is real background traffic on every backend, forever                                |
| Unhealthy threshold         | Consecutive failures before removal                                    | 1 means a single blip removes a healthy backend                                                           |
| Healthy threshold           | Consecutive successes before return                                    | 1 means a flapping backend re-enters and fails again, repeatedly                                          |
| Timeout                     | How long a probe may take                                              | Below the check's own p99 the probe fails exactly under the load it exists to survive                     |
| Ejection duration / base    | How long an ejected backend stays out, usually growing per ejection    | Too long: capacity you still need is idle; too short: flapping                                            |
| **Max ejection percentage** | Cap on passive outlier ejection, with implementation-specific defaults | Too permissive can remove excess capacity; other health/membership mechanisms are not bounded by this cap |

**The fleet-ejection hazard.** A policy that assumes independent failures can mishandle a shared
dependency. When every
replica depends on the same database, the same cache or the same downstream, a blip fails all
of them simultaneously, the balancer can eject all of them — turning a partial degradation
into a total outage exactly like a liveness probe that checks a dependency
(`jvm-platform` (Kubernetes lifecycle)). Select controls by failure semantics:

1. Cap passive ejection, then test the complete eligible set: active health, readiness,
   locality and membership removal can still leave zero usable backends. The cap is not a
   healthy-capacity guarantee; inspect rounding/minimum-ejection behavior for small pools
   and the deployed implementation's default when the setting is absent.
2. Reserve overload headroom and couple ejection to admission control; otherwise ejecting one
   endpoint overloads the next.
3. Use **fail-open** panic behaviour only when degraded attempts are safer than rejection. For
   corruption, identity or incompatible-version signals, fail closed or use a known-good set.

Kubernetes readiness and balancer checks can be complementary: one reports endpoint lifecycle,
the other observes a specific network path or request class. Align semantics/timing and expose
why each excluded a host. Choose shared-downstream readiness from the service contract.
If correct degraded/fallback responses remain available, retaining readiness may preserve
useful service. If the required dependency is
necessary to serve correct traffic, deliberate fail-closed readiness can be appropriate.
Compare all-unready routing, retries/admission and recovery with application-level rejection;
a passive ejection cap cannot override readiness or guarantee a usable backend.

### When detection and removal disagree in Envoy

Inspect the observing proxy's effective cluster/runtime configuration, host health flags and
ejection/unejection events. Do not infer fleet-wide exclusion from one proxy's observation.
The following behavior is verified against Envoy 1.35.0; check the deployed version and any
control-plane overrides before applying it:

- **Detection is not enforcement.** `enforcing_consecutive_gateway_failure` defaults to 0%,
  while `enforcing_consecutive_5xx` defaults to 100%. Gateway errors can contribute to both
  detectors. Compare `ejections_detected_*`, `ejections_enforced_*`, `ejections_overflow`
  and current host state: reaching a threshold need not cause removal, and the cap can
  prevent it. Disabled or gradual enforcement may be intentional; do not automatically
  turn every detector up to 100%.
- **Statistical detectors need observations.** Success-rate and failure-percentage checks
  have minimum-host and per-host request-volume requirements over an interval. Below those
  gates, absence of detection does not establish health. Check actual eligible sample counts
  before tuning thresholds; a consecutive-failure detector may fit sparse traffic, with its
  own false-ejection and capacity trade-offs.
- **Active success can end passive ejection early.**
  `successful_active_health_check_uneject_host` defaults to `true`. With active health already
  healthy, one successful probe can clear passive ejection and reset consecutive-failure
  counters. If active health is marked failed, its healthy threshold also governs return.
  A shallow `/healthz` can therefore keep returning a host whose real requests still fail.
  Compare a probe that meaningfully verifies recovery with setting this option to `false`.
  The latter leaves passive recovery to its ejection timing and can delay useful capacity's
  return; neither choice overrides the other health, membership or panic rules above.

Correlate probe results, request outcomes and ejection/unejection timestamps. Increasing the
ejection duration alone will not fix an active check that keeps clearing the ejection.

### When an enforced ejection still receives new selections

An ejected host remains a cluster member marked unhealthy. In Envoy 1.35.0, round-robin and
least-request can select it through **fail-open panic**, without an unejection. Inspect the
effective policy, runtime override of `healthy_panic_threshold` (default 50%), and availability
across priorities. When normalized total availability is 100%, sufficient capacity in other
priorities prevents panic; a low healthy fraction in one priority alone is not proof of panic.
Below that total availability, a priority below its panic threshold may use all its hosts.

Correlate the observing proxy/cluster, current host flags, `lb_healthy_panic` counter deltas and
actual upstream selections in the same window. The counter can increase in both fail-open and
fail-closed panic; it does not prove an unhealthy host received work. Distinguish a **new
attempt's selection** from completion of work selected before ejection or an existing stream.
Traffic through another proxy, route or cluster does not establish this proxy ignored its state.

If panic explains the new selections, increasing ejection duration does not change the selection
rule. Retain fail-open when degraded attempts satisfy the service's contract. Otherwise compare
setting `healthy_panic_threshold` to 0%, which disables panic and retains normal health-based selection,
with the applicable policy's `fail_traffic_on_panic: true`, which selects no host from a priority
in panic even when some hosts remain available. In the legacy cluster API the latter is under
`common_lb_config.zone_aware_lb_config`; verify the deployed policy's configuration surface.
Disabling panic can concentrate load on survivors; failing traffic on panic sacrifices those
remaining attempts. Neither creates capacity, and zero available hosts still requires an
explicit rejection/fallback contract. Confirm the chosen behavior with actual destinations and
request outcomes before claiming exclusion or availability.

## The drain sequence

Coordinate these phases against the real control/data planes. Some overlap; choose ordering
from dependencies (stop producers before draining their executor), not a universal list.

1. The pod is marked not-ready or deregistered; the balancer's data plane begins converging.
2. **Allow for measured propagation.** New flows/requests may still arrive because
   EndpointSlice, proxies, DNS/client discovery and external LBs converge independently. A
   `preStop` sleep is one coarse guard, not proof of removal.
3. The process stops accepting new work and finishes in-flight requests (Spring Boot:
   `server.shutdown=graceful`).
4. Non-HTTP work drains: consumers, schedulers, executors.
5. The process exits, inside `terminationGracePeriodSeconds`.

Propagation exceeding the drain allowance is one hypothesis for deploy-time 502s; correlate
arrivals, resets and shutdown timestamps. HTTP/2 GOAWAY tells the peer to stop opening streams
on that connection while eligible existing streams may finish. It does not migrate an existing stream; bounded
termination may require application-level resume or an explicit interrupted outcome.

## Choosing among the three placements

| Question                                  | L4                             | L7 proxy                                                | Client-side                                                     |
| ----------------------------------------- | ------------------------------ | ------------------------------------------------------- | --------------------------------------------------------------- |
| Balances per request/stream               | No — per flow                  | Usually, at configured L7 unit                          | Depends on resolver/policy                                      |
| Handles HTTP/2/gRPC multiplexing          | One backend per TCP connection | Can route new streams; one streaming RPC remains pinned | Can spread calls/channels                                       |
| Can retry, route by header, split traffic | No                             | Yes                                                     | Yes, if every client implements it                              |
| Additional application-proxy hop          | No                             | Maybe — depends on topology                             | No centralized hop                                              |
| Policy change without redeploying callers | implementation-dependent       | Usually via control/configuration plane                 | Possible with supported resolver/service config/control plane   |
| Works for third-party or polyglot callers | Yes                            | Yes                                                     | Requires every participating client to support discovery/policy |
| Per-request observability at the balancer | No                             | Yes                                                     | Only in the client's own metrics                                |

An in-pod proxy (the ambassador form) is client-side balancing with the policy moved out of
the application process — `jvm-platform` (Ambassador) owns that shape.

## Verifying routing changes

Choose tests for the behavior changed or claimed, and reuse adequate existing evidence.
Configuration/source review can establish a supported option or identify a risk; it cannot
prove runtime work distribution or rollout continuity. A narrow explanation needs no new
rollout or fault injection. State the workload, endpoint eligibility, expected outcomes and
coverage limits before interpreting a test as success.

- **Skew test.** Under steady realistic load, report capacity-normalized work distribution,
  max/median and top-endpoint share. Avoid `max/min` when idle/zero endpoints make it infinite.
- **Scale-up test.** Add a replica under load and watch how long it takes to reach its share.
  Existing flows do not move; new connections may use the replica. If the workload creates
  no new eligible flows, the added capacity may receive no work during the test window.
- **Cold endpoint test**, when introducing or changing a ramp. Compare cold and prewarmed joins
  under the same offered workload. Track per-endpoint work, errors/latency, existing endpoints'
  saturation and time to usable capacity. Include an all-new or single-endpoint eligible pool
  when that rollout/failover is supported; reduced weights alone cannot reduce its offered load.
- **Rollout test.** Exercise the relevant deployment transition using the actual workload
  model. For independent arrivals, keep an open schedule and reconcile offered versus
  started work, start delay and dropped starts; a closed loop suppresses arrivals during
  disruption and cannot establish that arrival-rate claim. For completion-paced users or
  workers, a closed population with representative concurrency and think times is valid.
  In either model, retain latency, unexpected HTTP outcomes, gRPC terminal statuses,
  timeouts, resets and incomplete work. An open configuration alone does not prove schedule
  fidelity; use `java-performance` (Coordinated omission) to assess missing arrivals and timing boundaries.
- **Ejection drill.** Specify the error class, detector, sample requirements and enforcement
  first. Fault-inject into one backend and compare detection with the expected removal or
  observation-only behavior; then inject into all backends and confirm the chosen cap,
  admission and fail-open/closed contract. Include a failing request path whose active probe
  still passes, followed by genuine recovery, to check early unejection. For a panic-policy
  change, include below-threshold pools with some available hosts and with none; check new
  attempt destinations or intentional rejection, not just enforced-ejection counters. Assert
  survivor saturation and recovery hysteresis, not merely that traffic kept flowing.

## Primary references

- [Envoy load-balancing architecture](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/overview)
- [Envoy 1.35.0 slow start](https://github.com/envoyproxy/envoy/blob/v1.35.0/docs/root/intro/arch_overview/upstream/load_balancing/slow_start.rst) — supported policies, ramp entry and sparse-traffic/all-new-pool limitations.
- [Envoy outlier detection](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/outlier)
- [Envoy 1.35.0 outlier configuration](https://github.com/envoyproxy/envoy/blob/v1.35.0/api/envoy/config/cluster/v3/outlier_detection.proto) — enforcement defaults, statistical prerequisites and active-check unejection option.
- [Envoy 1.35.0 outlier implementation](https://github.com/envoyproxy/envoy/blob/v1.35.0/source/common/upstream/outlier_detection_impl.cc) — detected versus enforced counters and active-health recovery precedence.
- [Envoy 1.35.0 panic routing](https://github.com/envoyproxy/envoy/blob/v1.35.0/docs/root/intro/arch_overview/upstream/load_balancing/panic_threshold.rst) — priority availability, panic thresholds and all-host versus no-host behavior.
- [Envoy 1.35.0 cluster configuration](https://github.com/envoyproxy/envoy/blob/v1.35.0/api/envoy/config/cluster/v3/cluster.proto) — panic defaults and the legacy configuration fields.
- [Envoy 1.35.0 host selection](https://github.com/envoyproxy/envoy/blob/v1.35.0/source/extensions/load_balancing_policies/common/load_balancer_impl.cc) — priority panic calculation, counter increment and all-host/no-host selection.
- [Kubernetes Services networking](https://kubernetes.io/docs/concepts/services-networking/service/)
- [The Power of Two Random Choices](https://www.eecs.harvard.edu/~michaelm/postscripts/handbook2001.pdf)
- [k6 open and closed workload models](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/)
