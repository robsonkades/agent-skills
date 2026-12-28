# PostgreSQL migration rehearsal

Use a disposable target matching the deployment. Verify the database, version, role,
isolation and absence of production routes on every connection. Use the actual
runner and application artifacts. Set independent lock, statement and overall
deadlines. Record what ran, including failed or unobservable steps.

## Fixture and barriers

Seed immutable positive IDs 7 and 8 with old amounts 40 and 80 before expansion.
Add the bigint representation through the project's migration. Start it null on
both rows. Require a bridge copying the current old value to the new column on every
insert and update, including older writers. Start one durable progress row with
high key 8 and last key 0. Reset the isolated fixture before each independent case.

Use separate physical sessions for worker W, live writer L and observer O. W uses
READ COMMITTED, locks progress first, locks the next ordered row, copies its current
amount if needed and commits progress with the data. Use a one-row chunk to expose
interleavings. A replacement R must acquire the same progress lock before resuming.

Record worker and writer PIDs. O binds the expected waiting PID and samples in
fresh short transactions until the expected blocker appears or the deadline expires.

```sql
SELECT pid, state, wait_event_type, wait_event, pg_blocking_pids(pid) AS blockers
FROM pg_stat_activity
WHERE datname = current_database() AND pid = $1;
```

Require the actual blocker. A sleep or particular wait label cannot prove ordering.
If visibility or fault placement is missing, mark the case inconclusive.

## Force collisions and failure

| Event                  | Barrier and action                                                                             | Required committed state                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Writer first           | L changes 7 to 60, O sees W wait for L, then L commits and W finishes                          | Both values 60 and checkpoint 7                                          |
| Worker first           | W stages 7, O sees L wait for W, then W commits and L updates to 60                            | Both values 60 and checkpoint 7                                          |
| Before commit          | Disconnect W before sending COMMIT, then let R obtain ownership                                | R observes 0 and null before replay, then 7 and 40                       |
| Unknown commit         | Withhold the actual successful COMMIT response from W in a controlled transport test           | R observes 7 and 40 under lock and continues without duplicating effects |
| Owner unresolved       | Keep W pending while R attempts progress lock                                                  | R waits or fails within budget and cannot publish a second result        |
| Gap control            | Hold 7, skip it and checkpoint 8 in a deliberately faulty fixture                              | Detect missing 7 and reject the checkpoint                               |
| Late insert and delete | Insert 2 below the cursor, delete 7 and resume                                                 | Both fields of 2 agree and 7 stays absent                                |
| Blocked DDL            | Hold a reader, observe the DDL waiter and reach its lock limit                                 | No premature history repair or phase advancement                         |
| Validation failure     | Introduce a mismatch through isolated fixture setup                                            | Cutover refuses the bad state                                            |
| Delayed writer         | Hold an admitted old request before opening its transaction and release after transfer attempt | It prevents transfer or its obsolete write is rejected                   |

After switching authority, write a new-only value that still fits the old type,
then a value outside integer range. Prove when old reads become stale or impossible.
Recheck runner history, constraints, trigger definition, actual reader results and
checkpoint after restart. A modelled lost response does not prove transport handling.

[Lock evidence](https://www.postgresql.org/docs/17/functions-info.html) ·
[Read Committed](https://www.postgresql.org/docs/17/transaction-iso.html) ·
[Command completion](https://www.postgresql.org/docs/17/protocol-flow.html)
