# Verify management reachability and health

Map endpoint availability, access level, HTTP and JMX exposure, base path, port, network
route and authentication separately. Reject wildcard exposure as a diagnostic shortcut.
Test the winning chain on both the serving and management ports.

`metrics` is a diagnostic endpoint, not a Prometheus scrape endpoint. If the chosen
consumer needs Prometheus, the registry dependency and `prometheus` endpoint are separate
choices; an OTLP registry instead pushes. Preserve the project's existing exporter and
credentials. Inspect the backend's actual naming and histogram representation rather
than assuming `/actuator/metrics` is its exported format.
[Boot metrics](https://docs.spring.io/spring-boot/reference/actuator/metrics.html)
describes the registry and endpoint integrations.

Health group inclusion is independent of aggregate health. An optional dependency can
make aggregate health DOWN while liveness/readiness remain UP by deliberate policy.
Readiness dependencies require an explicit all-replicas-unready decision; liveness must
not trigger restart because a remote service failed. Test the HTTP response during
`REFUSING_TRAFFIC` and `BROKEN`, not just the JSON status after startup. Custom status
mappings must retain the required DOWN/OUT_OF_SERVICE failure mappings.

Bound a custom health indicator's dependency call with the client's actual acquisition,
connect and response/query timeouts as applicable. Keep the overall check below the probe
budget, including retries; avoid mutating business state or doing expensive full scans.
`management.endpoint.health.logging.slow-indicator-threshold` only controls a warning after
the indicator responds; it does not interrupt a blocked check. Inject a stalled dependency
in a test and verify bounded completion and the intended status. Polling must not consume
the resources the application needs to recover. The
[Boot 4.1.1 health implementation](https://github.com/spring-projects/spring-boot/blob/v4.1.1/module/spring-boot-health/src/main/java/org/springframework/boot/health/actuate/endpoint/HealthEndpointSupport.java)
logs elapsed time in `finally`; configure the timeout at the dependency boundary.

For a separate management server, consider
`management.endpoint.health.probes.add-additional-paths=true` and verify `/livez` and
`/readyz` on the application port with its security rules. Management-port success alone
does not prove the serving connector works. Test those paths on the actual serving port;
a loopback propagation probe does not establish this contract. See the version-matched
[Boot endpoint and probe contract](https://docs.spring.io/spring-boot/reference/actuator/endpoints.html).

For a changed access rule, use hostile requests containing a secret canary and a principal
with insufficient authority. Assert response status, absent protected data, unavailable
diagnostic endpoints, and the actual unhealthy probe status. Never put production secrets
in test fixtures. Network reachability, TLS, proxy policy and deployment probe timing
still require checks at their own boundaries.

Use the project's existing Boot integration test for a changed management contract:

| Change             | Discriminating check                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Metrics access     | Anonymous and insufficient-authority requests are denied; the intended scraper can read only the required endpoint.                     |
| Endpoint exposure  | Sensitive endpoints such as `env` and `heapdump` remain unavailable unless explicitly required and protected.                           |
| Health details     | An authorized or anonymous response contains only the fields permitted for that consumer; seed fake secret data to detect leakage.      |
| Probe membership   | Fail an optional dependency and inspect aggregate health separately from dedicated liveness/readiness groups.                           |
| Availability state | Publish `REFUSING_TRAFFIC` and `BROKEN` in a test and verify the intended probe responds HTTP 503; restore shared test state afterward. |

Adapt statuses to the application's authentication scheme and explicit health mappings.

Keep shared dependencies out of liveness. Include a dependency in readiness only when
the serving policy needs it and the fleet can tolerate the result. Verify context startup,
loss, recovery and drain at the endpoint actually polled. Restore test state afterward.
