# Compare database behavior

Limit this route to database constraints, SQL compatibility and measured trials.
Send adoption, licensing and organizational trade-offs to `architecture-governance`.
Send sharding, replication and service cutover design to `distributed-systems`.
If the motivation is an unexplained slowdown, diagnose the existing engine first.

## Define a comparable trial

1. Identify source and destination builds, service tiers, roles, isolation,
   resource limits, driver and preparation behavior. Load both engine guides.
   Include the current implementation as a control where a change is optional.
2. Specify non-negotiable integrity, availability, latency, throughput, retention
   and durability requirements. Acknowledgement before durable commit or replica
   hardening changes the failure contract. Exclude incomparable results.
3. Use a sanitized workload with explicit provenance, volume, skew, correlations,
   read/write frequencies, concurrency and warm-up. For new systems use labeled
   assumptions and vary them at the boundaries. Record hardware and trial revisions.
4. Use the same committed data boundary. Independent moving snapshots or a replication
   progress marker alone can yield false mismatches. Restrict shadow reads to proven
   side-effect-free paths. Compare results under real application permissions.
5. Compare each engine's actual operators, work, latency distributions and useful
   throughput within its own baseline. Never compare optimizer cost units across
   products. Include maintenance, log pressure and peak storage during large changes.

## Falsify compatibility

| Contract       | Adversarial case                                                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema         | Duplicate values across partitions, multiple nulls, trailing spaces, accents, precision overflow, time-zone boundaries and generated IDs after import |
| SQL            | Tied ordering, deep pages, empty sets, duplicate joins, parameterized filters, conversion, upsert conflicts and affected-row semantics                |
| Access control | Tenant A reads and updates its row, then attempts B's key. Reuse a pooled session with missing tenant context. Assert no forbidden result or change.  |
| Concurrency    | Force conflicting updates, missing-key inserts and stale retries under actual isolation. Compare committed outcomes and lock ranges.                  |
| Load           | Introduce an orphan while checks are bypassed in a disposable fixture. Verify historical validation catches it even after future enforcement resumes. |
| Recovery       | Lose a commit response, delay an old writer, restart an allocator and verify the first generated keys, constraints and protected effects.             |

Check enforceability of existing and future rows separately. MySQL foreign-key
re-enablement, SQL Server constraint trust and PostgreSQL NOT VALID require different
evidence. Preserve global uniqueness and application authorization when translating
types, key layouts, permissions and hints.

Return a per-invariant result of supported, contradicted or untested with its
source, destination observation and falsifying case. Report the workload envelope
and unresolved blockers. Never turn an empty-schema trial into a product ranking.
