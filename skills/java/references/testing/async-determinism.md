# Eliminate uncontrolled inputs and flaky waits

## Before the first run

| Hidden input                                     | Required control                                                                                                                                                             |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business date or instant                         | Inject `Clock` at the read. Use `Clock.fixed(Instant.parse("2026-03-01T00:00:00Z"), ZoneOffset.UTC)` with the contractual zone. Check both sides and equality at the cutoff. |
| Elapsed time or scheduled work                   | Advance a controllable monotonic source or scheduler. Advancing a business clock alone cannot run queued tasks.                                                              |
| Random values, identifiers, ordering             | Supply deterministic values or record and replay seeds and failing inputs. Require order only when contractual.                                                              |
| Locale, zone, charset or filesystem              | Supply explicit defaults and per-case temporary directories. Isolate and restore process defaults if they are the subject.                                                   |
| Ports and external data                          | Bind host port 0 or use mapped ports and read them after startup. Give each case its own namespace and guaranteed cleanup.                                                   |
| Static fields, cached beans and mutable fixtures | Construct fresh state. Remove cross-test dependencies. Isolate unavoidable global overrides from concurrent readers and restore them even on failure.                        |

**BAN** no-argument wall-clock reads for deterministic expectations and production
decisions under test. If a clock is hidden, use an existing seam or a minimal
authorized change. Preserve the original zone and caller contract. To exercise
`LocalDate.now(clock)` across local midnight, pass two fixed instants straddling
that boundary with the clock set to the domain zone.

## Synchronize on the actual milestone

1. Name the observable event, task owner, deadline and cleanup. For competing
   operations, coordinate entry and release with bounded latches or barriers.
   Release blocked workers in `finally`. Do not replace a race with serial calls.
2. Prefer bounded completion handles such as `future.get(2, TimeUnit.SECONDS)`
   when they represent all relevant work. Propagate worker exceptions. **NEVER**
   use `Thread.sleep()`, busy spinning or an unbounded join as evidence.
3. For eventual externally visible state, use the existing Awaitility integration
   or an equivalent bounded condition. Derive the budget from the scenario.
   Poll a thread-safe, fresh read. Do not repeat the triggering action.

```java
await().alias("delivery of order A7")
        .pollInterval(Duration.ofMillis(25))
        .atMost(Duration.ofSeconds(2))
        .untilAsserted(() -> assertThat(deliveredIds()).contains("A7"));
```

With Awaitility 4 and AssertJ, import `Awaitility.await` and
`Assertions.assertThat` statically. Bound the underlying read as well. For database
visibility, use a fresh transaction and avoid thread-bound test state in the poll.

4. For **absence or exact counts**, establish completion of all relevant child
   work or observe the entire contractual window. An immediate `never()` can pass
   before dispatch. Polling for one effect can miss a late duplicate. Challenge
   the check with a delayed forbidden effect. Report missing completion evidence.
5. Cancel or drain work and confirm termination with a bound before restoring
   shared resources. Capture thread, attempt, last state and pending tasks on timeout.

## Reproduce instability

Preserve the first failure, seed, order, environment, logs and retry history.
Compare alone versus together, then serial versus parallel, varying one condition
at a time. Distinguish fixture leakage, infrastructure failure and a product race.
Rerun the triggering configuration after repair and retain every attempt. **NEVER**
disable, reorder, weaken or retry a check to conceal a failure. A passing sample
cannot guarantee zero future flakes.

See [Awaitility usage](https://github.com/awaitility/awaitility/wiki/Usage).
