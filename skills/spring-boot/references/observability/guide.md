# Trace a missing or incorrect production signal

Identify the consumer decision, affected deployment, time window, entry point and expected
signal. Trace one synthetic operation. Inventory Boot auto-configuration, custom registries,
agents, exporters and platform instrumentation before adding anything.

## Mandatory routes

- For missing, duplicate or unsafe signals, logging, async boundaries or HTTP propagation
  read [instrumentation and propagation](instrumentation-and-propagation.md).
- For Actuator, probes or management exposure read [management and probes](management-and-probes.md).
  For access decisions also read security `references/security-for-apis/guide.md`.

## Find the first broken boundary

1. Confirm the operation completed or failed. Distinguish HTTP acceptance, execution attempts
   and final business outcome. Check the active registry, predicates, sampling and meter filters.
2. Compare local records with exporter queue, dropped items, retry and transport evidence.
   Check protocol, credentials source and collector acceptance without revealing secrets.
3. If accepted by the collector, verify downstream routing, storage, service name, time
   window, aggregation and actual dashboard query. A local span proves only local recording.
4. Exercise success and failure with varying synthetic identities. Check count deltas,
   bounded labels, missing or duplicate series and absence of sensitive details. For a trace
   assert parent relationships, including across a real asynchronous boundary.

Report the first unsupported step and smallest next observation. Include the operational
query or reproduction and remaining assumptions. NEVER use sampled telemetry as a durable
ledger of required business effects or add a second instrumentation stack by default.
