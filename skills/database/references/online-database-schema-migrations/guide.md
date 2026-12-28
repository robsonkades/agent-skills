# Online schema rollout

## Define what must remain available

Inventory the exact schema, largest tables and partitions, dependent views, jobs,
CDC readers, replicas, prepared statements, triggers and every allowed application
artifact. Trace the runner, history, effective target and transaction mode. Identify
the authoritative writer and the oldest version that may return during recovery.

Record workload-derived limits for lock acquisition, blocked time, operation and job
duration, p99, errors, disk, log, replication lag and acceptable write pause. Classify
each operation using the root's DDL controls. NEVER promise zero downtime from syntax
alone. If budgets or actual support are unknown, withhold deployment clearance.

## Gate each transition

| Phase               | Required proof before advancing                                                                                                                                             | Abort or recovery                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Expand              | Add compatible representation. Test old and new reads, positional inserts, explicit projections, prepared queries and old updates against new rows.                         | Leave compatible additions intact if deploy fails. Reconcile interrupted DDL.          |
| Protect live writes | Establish a single authority and atomic bridge, verified capture boundary or bounded pause. Cover inserts, updates, deletes, retries and all old writers.                   | Stop copying if any writer can bypass the bridge.                                      |
| Backfill            | Bound ordered key ranges. Lock current rows or use a version check. Commit progress with data. Account for every earlier key and newer writes below the cursor.             | Pause between transactions. Resolve uncertain commits and exceptions before resuming.  |
| Validate            | Compare logical values under one valid snapshot or coordinated ranges. Verify constraints, changed keys, collisions, deletes, triggers, replica apply and new reader plans. | Block cutover on mismatches. Preserve examples for correction.                         |
| Switch readers      | Confirm current and rollback writers maintain the new representation. Check actual traffic, errors and latency on each target.                                              | Restore compatible readers while old data remains authoritative.                       |
| Transfer writes     | Drain or fence admitted old work, jobs, restarts and delayed retries. Record final old commit and verified catch-up before accepting new-only writes.                       | If authority is unclear, stop admissions and reconcile before resuming.                |
| Contract            | Prove all supported binaries, jobs, restore images and dependent objects have retired the old contract. Drop in a separate bounded operation.                               | After divergence use forward repair or a proven reverse path for every accepted write. |

## Apply the backfill protocol

Load bounded writes for chunk selection and checkpoint recovery. Never copy a stale
value read outside the owned transaction. For a widening from an integer amount to
bigint, recompute from the locked current value. An insert below the cursor must
already be bridged. An update racing with the worker must retain the newest value.
A deletion must never be resurrected.

For a PostgreSQL example with old-authoritative `total_cents` and a new bigint
column, run the following on covered primary ranges with a workload budget.
Bind the actual low and high IDs. Require full range coverage and future enforcement.

```sql
SELECT count(*) AS mismatches
FROM public.invoice
WHERE id > $1 AND id <= $2
  AND total_cents_v2 IS DISTINCT FROM total_cents::bigint;
```

Reject cutover on any discrepancy. Equal counts alone cannot prove equality.
An old fallback reader can hide missing values. The first new-only write can
invalidate old-reader rollback even when its value still fits the old type.

## Rehearse failures and record state

Use an isolated, version-matched database, actual migrations and deployed artifacts.
Test competing migrators, blocked DDL, writer collisions, missing acknowledgement,
checkpoint restart, late writers, mismatch and an unrepresentable value. Exercise
old artifacts after new data exists. Separate a simulated failure from a real driver
or database failure. Application startup alone cannot validate rollout safety.

Return phase, permitted writers/readers, actual catalog and history state, checkpoint,
observed budget, stop condition, next allowed transition and last safe rollback.
A backup restore can erase unrelated accepted work. Require a tested recovery point,
replay boundary and duration before counting it as feasible recovery.
