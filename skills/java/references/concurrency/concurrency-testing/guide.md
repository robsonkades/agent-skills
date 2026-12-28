# Verify the changed contract

Use before any concurrency implementation change and for test design. Write down the failure
schedule, forbidden outcome and externally observable success criterion before fixing the code.
Reuse the project's test runner and supported JDK. Do not enable preview or add a test dependency
to copy an example.

## Choose the minimum convincing evidence

| Claim                                  | Required check                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Safe publication or compound atomicity | Explicit ordering and atomicity argument plus a competing-reader/writer check                    |
| No dependency cycle                    | Wait graph plus reverse acquisition or saturated-parent schedule                                 |
| Bounded admission                      | Fill to capacity, hold physical use, submit one extra, verify refusal or bounded wait            |
| Cancellation and shutdown              | Cancel before entry and during use, delay cleanup, inspect physical exit and queued results      |
| Failure propagation                    | Fail one branch, race failures, reject submission and verify original causes and sibling cleanup |
| Context safety                         | Reuse a worker across unrelated identities and test inline, delayed and exceptional completion   |
| Improved throughput                    | Matched input and offered load, useful completions, tail latency, resource pressure and recovery |
| Pinning attribution                    | Version-specific blocker evidence and a known unmounting control under equivalent conditions     |

## Build a falsifiable test

1. Exercise the public entrypoint. Signal actual acquisition or dispatch. A task-start signal cannot
   establish that it used a connection. Prove the fixture reached the disputed state before injecting
   the fault. Include a positive outcome that a no-op or always-rejecting implementation would fail.
2. Use barriers, controlled futures or latches with independent release. Never use sleep to arrange
   scheduling. Keep coordination away from the racy accesses it might accidentally order.
   Direct execution can test logic but erases queued cancellation, affinity and worker reuse.
3. Bound observer waits and teardown with shared deadlines. Retain worker handles and inspect every
   result. Report assertion and cleanup failures together. For a deliberate deadlock or a call that
   ignores interruption, require an isolated child process with an external kill deadline.
4. Assert conservation after quiescence. Partition submissions into successes, failures, cancellations
   and rejections. Confirm physical exit separately, including work that finished after a caller left.
   Verify maximum active use, remaining queued work, permit and connection recovery and no lingering
   owned workers. Reject cross-test contamination from common resources.
5. Validate the oracle against the previous defect or a controlled faulty implementation when
   feasible. Explain exactly what a passing result cannot demonstrate.

## Stress, soak and regression evidence

Use a sequential oracle for histories when operations have a defined sequential specification.
For custom memory protocols, enumerate acceptable, forbidden and unexpected outcomes in jcstress.
Avoid logging and shared measurement increments between disputed accesses. Record the exact
JDK, options, thread types, actor counts and observed outcomes. Finite stress cannot prove ordering.

For leak checks warm the fixture, inject a known mix of successes, failures and cancellations,
then repeat bounded cohorts. Assert that each intended path really ran, with expected counts
and observed acquisitions. Compare outstanding work, oldest age, connections and permits after
each drain. For heap claims allow justified cache growth and use comparable collection observations.
Never infer a leak from thread count or one heap sample alone.

Report PASS, FAIL or UNVERIFIED per affected claim. Include the command, environment, actual
assertion counts or observations, skipped work, reproduction steps and remaining risks. A green
command with zero relevant cases leaves the claim unverified.
