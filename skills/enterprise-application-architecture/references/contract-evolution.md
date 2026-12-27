# Contract evolution

## Establish the compatibility window

List every supported producer, caller, consumer, writer and reader, including old binaries,
offline clients, delayed jobs, imports, retained messages and restore tools. Identify the
owner who can retire each version. Record the longest deployment overlap, rollback period,
replay horizon and documented support promise. A quiet consumer may still be supported.

Capture a representative old payload or stored row and its expected **meaning and effect**.
Include errors and unsuccessful requests. Check the real decoder, validator and business
decision for each supported combination. Generated types and successful serialization
alone cannot prove compatibility.

| Combination                        | Required check before release                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Old writer → new reader            | Historical valid inputs retain meaning. Missing fields have safe defined behavior. Replay retained facts.                                                    |
| New writer → old reader            | During coexistence and rollback, verify unknown fields, enum variants and changed constraints with the oldest supported reader. Gate new writes if it fails. |
| Old client → new server            | Preserve accepted inputs, defaults, authorization, idempotency scope, errors and retry meaning.                                                              |
| New client → old server            | Withhold unsupported requests or negotiate capabilities until the older version cannot receive them.                                                         |
| Both versions update the same data | An old writer cannot erase new fields, revive deleted state or bypass revision checks.                                                                       |

Cover the actual combinations in use. Justify excluded combinations with enforced routing
or retirement evidence. Never declare an additive change safe solely because it adds a field.

## Reject silent breaks

- Pin field meaning, units, precision, identifier range, time basis, absence versus null,
  defaults, ordering keys and stable error codes. Test the boundary value through a real
  consumer. A price that changes from cents to major units can decode and still overcharge.
- Specify permitted request fields, response exposure and per-actor access. Exercise a
  forged owner field and confirm incompatible or unauthorized input has no side effect.
  Bound accepted bytes, collection sizes, batch work and streaming duration.
- Keep message IDs, partitioning assumptions, event semantics and replay interpretation
  stable. When a fact changes meaning, publish a distinct version with a translation or
  coexistence plan. Ensure dual consumers cannot perform the same business effect twice.
- For a breaking API change, preserve the old operation through its support window or
  agree an explicit cutover. A version suffix alone cannot migrate clients.
- Define partial success for batches and streams. Correlate outcomes to stable items,
  carry unresolved items across retries and indicate truncation after the first byte.
  A transport success cannot prove that every item committed.

## Sequence change and recovery

1. **Expand.** Introduce compatible storage and readers first. State lock, traffic and
   pause budgets. Test old binaries against the expanded schema before enabling writers.
2. **Capture.** Define a single source of truth. Protect concurrent changes from every
   writer before backfill using atomic updates or recoverable change capture with a
   known snapshot and log position. If that cannot be guaranteed, agree a bounded
   write freeze or defer. For required external events preserve atomic publication intent.
3. **Migrate.** Backfill in bounded restartable batches. Protect newer writes and deletes
   with versions or ordered capture. Inject a crash mid-batch and race an update and a
   deletion. Compare keys, values, constraints and business totals at a consistent cut.
4. **Switch.** Gate rollout on reconciliation, consumer success, lag and error budgets.
   Name the stop threshold, owner and reversal path. Confirm previous readers can still
   interpret new writes. If they cannot, disable the new shape before writing it or
   provide tested translation and forward repair.
5. **Contract.** Remove compatibility only after old readers and writers retire, pending
   work is drained or translatable and rollback commitments expire. Document the first
   irreversible step and recovery after it. Retain historical decoders or verified
   transformations for as long as old data can return.

Return the supported-version matrix, release order, stop signals and rollback proof or
missing test. Block claims of safe rollout while a supported combination remains broken.
