# Trace the outgoing call

Map the consuming operation, peer contract, selected client, builder, actual factory,
interceptors, retries, credentials and the last authoritative result. Identify every
attempt owner, including gateway and transport. Never interpret a timeout after dispatch
as proof of no effect.

## Mandatory routes

- New clients, affected transport, TLS, destination, credentials, deadlines or pool behavior
  require [transport and timeouts](transport-and-timeouts.md).
- New calls, response mapping, body consumption, status handling, retries and resource
  release require [response and retry safety](response-and-retry-safety.md).
- For HTTP service interfaces or group properties read [declarative clients](declarative-clients.md).

## Choose the implementation

Use the injected Boot `RestClient.Builder` for new finite imperative calls and
`WebClient.Builder` for reactive pipelines or streaming. Preserve existing adequate
integrations. BAN `.block()` and blocking I/O on event loops. Virtual threads do not
bound peer concurrency. Avoid starting a web server merely to get a client builder.

Clone a reused builder before applying peer-specific secrets or settings. Static factories
can bypass Boot customizers. Verify the actual request carries the intended configuration.
Build URIs from templates and variables. Test reserved characters, repeated parameters,
base paths and encoding. Check what an empty 2xx, 404 and malformed success mean to
the application. For a bodiless call use a terminal operation such as
`retrieve().toBodilessEntity()`. Never collapse provider failure into absence.

Use `@RestClientTest` with a bound mock server for request/response mapping. Real
transport claims require a controlled peer through the configured transport. Report
observed attempts, budgets, failure mapping and resources released. Document the peer's
configuration, recovery owner and any ambiguous mutation result.
