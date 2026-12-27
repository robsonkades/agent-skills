# Enforce the substitution boundary

Trace the subject's actual call and the code that supplies the collaborator. Keep
the decision, transformation or effect under test real. For each proposed double,
name the uncontrolled behavior, the narrowest boundary that contains it and the
assumption left untested. If you cannot name all three, use the real object.

| Candidate                                                                   | Decision                                                                                                                                                                       |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Entity, value object, record, DTO, enum, collection, mapper or pure service | **FORBIDDEN** to mock. Construct a valid real instance. For malformed input, supply invalid bytes or fields at the parser.                                                     |
| Clock, ID or random source                                                  | Use a fixed clock, supplied values or a replayable generator.                                                                                                                  |
| Unstable external operation, one outcome                                    | Stub the existing consumer port with a documented response or failure.                                                                                                         |
| External state across calls                                                 | Use a minimal per-test fake with required transitions. Check material assumptions against the real adapter.                                                                    |
| Vendor client, fluent SDK, ORM or broker API                                | **BAN** deep stubs and mocks of foreign internals. Control the owned boundary for caller tests. Exercise the real adapter against a local server or engine for protocol tests. |
| Required outbound effect                                                    | Record the actual contractual payload at the boundary. Assert state directly when available.                                                                                   |

## Detect mock tautologies

- Reject `when(...).thenReturn(x)` followed solely by checking that the subject
  returned x unchanged. Identify what decision could be wrong. For a fallback,
  make the primary fail and provide a distinct cached value. Check the returned
  value and any required state change. Skip a forwarding-only test.
- Reject blanket `verifyNoMoreInteractions`, internal query verification and
  `InOrder` across implementation steps. Verify count, order or absence ONLY IF
  the external contract requires it. For “never charge”, prohibit the charge
  specifically. Allow unrelated reads.
- Match significant arguments. A wrong account must fail a payment test. A default
  empty answer can hide an unexpected lookup. Use distinct fixtures or fail on
  unexpected keys. Copy mutable payload fields at invocation time.
- For retries, model rejection before the effect separately from a lost response
  after it. Reuse the operation identity and check actual recorded effects.
  Never invent provider deduplication. Await completion before asserting final counts.

## Contain Mockito

Use the resolved strict-stubbing integration. Investigate unused stubs, matcher
mismatches and unexecuted paths. **NEVER** enable blanket leniency, spy on the
subject or mock its private behavior. Keep any existing static or construction
interception confined to a blocked legacy boundary. Check runtime support, close
it in guaranteed cleanup and verify it intercepts the executing thread.

A fake repository cannot establish query, transaction or locking behavior. A
recorded call cannot establish delivery. Identify real-boundary evidence or report
the precise gap.
