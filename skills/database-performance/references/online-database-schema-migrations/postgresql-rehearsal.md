# PostgreSQL rehearsal with observable barriers

Use this with the [worked rollout](worked-rollout.md) when preparing its PostgreSQL 17
rehearsal. This is a test schedule and evidence contract, not a recorded run, a production
migration or a substitute migration runner. Reuse the consuming project's database fixture,
worker, selected runner and actual A/B/C artifacts. Implement only the cases relevant to the
changed risk. If those components are unavailable, return the missing prerequisites and mark
their cases unexecuted; a model or SQL transcript cannot establish release compatibility.

## Establish a disposable target and reproducible starting state

Use an isolated, version-matched database created by the existing test environment, with no
production routes or inherited default connection. Check the explicit target, role, database
and server version on **each** worker, writer and observer connection. A database name or
localhost address alone is not proof of isolation. Keep credentials out of evidence.

Seed the old schema with rows `(id=7, total_cents=40)` and `(id=8, total_cents=80)`, then run
the real expansion migration. The resulting new values are null. Initialize the real job's
progress to `high_id=8, last_id=0, done=false`; use chunk size one for these schedules.
Keep the worked example's immutable positive IDs, primary reads and trigger/role assumptions.
Start each independent case from that fixture state. Do not reset values by ordinary UPDATE
after expansion and expect the new field to stay null: the bridge reasserts old authority.

Use three independent physical sessions: W (worker), L (live writer), and O (observer).
A replacement worker R needs another session when testing uncertain ownership. Record their
backend PIDs and distinguish fresh connections from a pool returning the same session.
Use the project's bounded lock/statement/idle-transaction budgets and an overall test deadline.
A barrier must be reached before its release action; a sleep does not prove ordering.

O can inspect an expected waiter, substituting its recorded PID for the bound parameter:

```sql
SELECT pid, state, wait_event_type, wait_event,
       pg_blocking_pids(pid) AS blocked_by
FROM pg_stat_activity
WHERE datname = current_database() AND pid = :waiting_pid;
```

This is parameterized inspection SQL, not directly pasteable psql syntax. Require the expected
blocking PID while that transaction remains open. A particular `tuple` wait is not mandatory:
row contention can appear as a wait on another transaction. Use bounded, modest polling with
the needed observer visibility; failure to observe the barrier makes the case inconclusive.
Do not grant production monitoring privileges just to run this fixture. See
[activity/wait evidence](https://www.postgresql.org/docs/17/monitoring-stats.html),
[blocking PIDs](https://www.postgresql.org/docs/17/functions-info.html) and
[lock visibility](https://www.postgresql.org/docs/17/view-pg-locks.html).

## Force both collision orders

Keep each held transaction open until O has observed the prescribed waiter. The worker's
data and progress changes must use one transaction, as in the worked protocol.

| Case              | Establish the first owner                                                                | Reach the observable barrier                                                                     | Release and assert                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Live writer first | L begins, updates row 7's old amount to 60, and holds the transaction.                   | W locks its progress row, then blocks selecting row 7 for update; O identifies L as its blocker. | Commit L, then let W finish and commit. Row 7 is `(60,60)`, checkpoint is 7, and `done` remains false.     |
| Worker first      | W locks progress and row 7, copies the value and stages checkpoint 7 without committing. | L attempts its old-column update to 60; O identifies W as its blocker.                           | Commit W, then let L finish and commit. Row 7 is `(60,60)` with checkpoint 7; W must not later restore 40. |

The exact expected amounts and checkpoint distinguish a preserved invariant from a test in
which one participant never ran. Inspect committed values from a fresh O statement after both
transactions finish. PostgreSQL's
[Read Committed rules](https://www.postgresql.org/docs/17/transaction-iso.html) explain the
waiting/up-to-date-row behavior; they do not prove the driver's transaction boundaries.

## Separate aborted work from an unknown commit response

Use separate trials with recorded fault points:

- **Before COMMIT:** W stages row 7 and checkpoint 7, then its owned test connection is lost
  before COMMIT is sent. R must acquire the same progress lock with a bounded wait before
  reading a recovery checkpoint. After the old transaction ends without committing, it must
  observe checkpoint 0 and row 7's new field still null. Resume the chunk and verify both commit.
- **Commit completed, response withheld:** forward COMMIT to PostgreSQL while a test-controlled
  transport fault prevents its successful response from reaching W. Record the fault boundary,
  then let R acquire the progress lock and inspect committed progress/data. For this outcome
  it observes checkpoint 7 and `(40,40)`; it must continue from 7 rather than assuming rollback
  from W's connection error.
- **Old outcome still pending:** hold W before its transaction ends while R tries to take the
  progress lock. O must observe R blocked by W. R must wait within its budget or fail the
  attempt without claiming ownership; an unlocked read of checkpoint 0 is not permission to
  replay while W may still commit.

The transport case needs fault injection on the actual driver path. Throwing an exception
after a successful commit call, ignoring psql's success line or disconnecting only after the
acknowledgment was consumed tests a model of recovery, not loss of the commit response.
If the fault placement is unobservable, report the case as unverified. The
[PostgreSQL message flow](https://www.postgresql.org/docs/17/protocol-flow.html) distinguishes
server command completion from the client's receipt of protocol responses. Reconciliation
still uses the locked durable checkpoint, not a log message alone.

## Exercise gaps, validation and execution limits

- After checkpoint 7, insert row 2 through a permitted old writer. The bridge must initialize
  both fields even though the historical cursor will not revisit 2. Delete row 7 through a
  permitted writer and verify that no later worker step resurrects it.
- As a deliberately faulty control in a separate fixture, hold row 7 while a worker uses
  `SKIP LOCKED` and advances to 8 without a skipped-key queue. Show that row 7 remains null and
  is not revisited. The real protocol must reject that cursor strategy; an eventual validation
  failure does not make its progress record correct.
- Inject one mismatch using the isolated fixture's fault-setup path, then restore normal
  bridge enforcement before invoking the real validation/cutover gate. The gate must refuse
  progression. Record the injected row and verify that ordinary writer privileges cannot
  perform the same bypass. Do not alter production roles or disable production triggers.
- Hold a fixture transaction using the target table, attempt the expansion or transfer DDL
  from a separate migration session, and observe the expected blocker before its configured
  lock-wait limit expires. Capture the actual failure and transaction state. End an aborted
  transaction before retry; verify no premature phase transition or unchecked history repair.
  Releasing the blocker is a separate controlled step, not permission to kill arbitrary sessions.

Inspect catalog definitions, trigger state, constraint validation, progress and the selected
runner's real history together. Do not introduce a synthetic history table that always agrees
with the test. A failed attempt and an idempotent rerun must select the intended next step
under that runner's actual settings; use [runner recovery](ddl-and-runner-control.md).

## Test a writer that is not yet visible to PostgreSQL

Two distinct delays exercise different defenses:

1. Hold an old writer's **database transaction** open. Transfer cannot be declared complete
   while it is outstanding; observe the DDL wait or prove that the drain completes it before
   authority changes. A successful transfer after a timeout is a failed gate.
2. Hold an already-admitted old request/job **before it opens its database transaction**.
   Empty activity results cannot establish that this work is gone. Keep it suspended while
   running the real deployment's drain/fence protocol, then release it after the proposed
   transfer point. It must either have prevented transfer from being declared complete or
   be rejected at the write boundary before any old-authority commit. A mode flag read only
   at original admission does not establish that result.

Use the actual request/job path and restart policy, including retries. A hand-written SQL
writer can expose database locking but cannot validate the application's admission fence.

After a successful transfer, let C new mode update row 7 from 40 to 60 in a fresh fixture.
Verify new readers see 60 while the retained old value is 40: old-artifact rollback is already
unsafe although both numbers fit integer. Test a new-mode insert omitting the old column,
then a value such as 3000000000. Capture the actual old/new artifacts' outcomes; never cast
or truncate a wide value to manufacture rollback compatibility. Keep the old-authority control
case, where the bridge still updates both fields, separate from these divergent cases.

## Record what actually ran

For each case, retain the artifact/configuration identifiers, database/driver/runner versions,
initial state, reached barriers, fault location, committed values/checkpoint, catalog/history
state and observed application result. Mark the result passed, failed, inconclusive or unexecuted.
Close only fixture-owned sessions and dispose of the fixture through its existing lifecycle.

Successful cases establish those observations on that fixture. They do not measure production
lock duration, load, replication catch-up, all trigger/apply paths or restore time. Source review,
parameterized SQL and authored schedules remain distinct from executed database/application
evidence.
