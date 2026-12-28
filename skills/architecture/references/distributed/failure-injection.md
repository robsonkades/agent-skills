# Falsify the guarantee

## Build the experiment

For each material guarantee record the forbidden history, protected resource, caller result,
progress assumptions, timing bound and observation point. Reuse sufficient evidence on the
actual path. For a design propose a reproducible experiment and mark unexecuted cases.
For implementation run the available isolated checks and retain the command, fixture version,
seed or schedule, observation window and failure trace.

Use an isolated fixture with a healthy control, bounded independent watchdog, cleanup and
abort thresholds. Prove the target path and cut were reached using a latch, durable marker
or observed network event. Distinguish connection refusal, silent drop and reply loss.
**BAN** arbitrary sleeps as synchronization, checking only exceptions, or treating a mock
as evidence of a real transport, transaction or failover. Exercise a deliberately unsafe
variant in isolation where feasible to show the assertion can fail.

## Account for every row

Combine cuts when they can interact, especially takeover plus a delayed effect, and overload
plus recovery. Assert each protected effect, visible intermediate state and caller outcome.

| Inject at the verified cut                                                           | Observe and reject the following failures                                           |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Drop before dispatch, then separately blackhole a sent request                       | False success, unbounded caller wait, invented proof of non-application             |
| Commit then drop the reply                                                           | Unknown intent forgotten, fresh operation key, repeated business effect             |
| Sequential and barrier-released concurrent duplicates, then conflicting payload      | Extra effect, incorrect replay, cross-tenant disclosure or conflicting mutation     |
| Reorder distinct inputs, omit a predecessor, deliver an expired message              | Illegal transition, stale overwrite, unbounded parking or missing repair            |
| Crash before commit, after commit and before ack, then lose the ack reply            | Lost accepted work, skipped prefix, repeated effect or orphaned intent              |
| Pause owner past expiry with sink reachable, resume before and after successor claim | Unauthorized effect under the selected authority contract, stale renewal or release |
| Partition each direction independently, isolate old leader from control plane only   | Split-brain mutation, false read guarantee or failover masking the probed side      |
| Remove connectivity to enough voters to lose quorum without changing membership      | Unsafe new consensus commit, unauthorized local read or unbounded wait              |
| Stall each material network phase, cancel during backoff, delay a losing hedge       | Late admission, unaccounted resource occupancy or false rollback                    |
| Exceed sustainable load, then restore the dependency with backlog                    | Unbounded intake, synchronized retry burst, starvation, unstable recovery           |
| Mix versions, restore stale state, heal and rejoin                                   | Resurrected data, reset epoch, missing accepted write or missed recovery bound      |

## Run a matched local model

When a protocol requires a Java fixture, read the linked source first. Use the existing
toolchain if it supports Java 21. From the installed skill root substitute the linked class
name and one empty temporary directory outside the installation. Run the second command
only after successful compilation. Record compiler and runtime versions and the PASS line.
Remove only the temporary output you created. Do not upgrade the project for a fixture.

```text
javac --release 21 -d "<scratch>" "assets/<Class>.java"
java -cp "<scratch>" <Class>
```

The fixtures exercise local state transitions. Verify actual transactions, network behavior,
authority providers and topology with real isolated participants before claiming those properties.

## Decide and report

Use one line per row or material subcase. Leave no blank entries.

```text
fault | cut reached | expected | observed effect / caller / timing | status | evidence or next check
```

- `PASS` requires a reached cut, bounded recovery and observations satisfying the named scope.
- `FAIL` identifies the violated invariant or bound. Preserve the trace and add a regression.
- `UNVERIFIED` covers missing tooling, unexecuted cases, insufficient history and inconclusive
  checks. Identify the missing evidence. A passing simulation cannot close a deployment claim.
- `NOT APPLICABLE` requires a contract-specific reason.

Capture invocation and completion histories during disruption and after healing. Check
safety independently of availability. Verify removal of injected faults, residual work,
backlog drain and return to useful service. Never reset the recovery clock on each retry.
Do not perform live injection without explicit operational authority, monitored blast radius,
tested removal and abort criteria.
