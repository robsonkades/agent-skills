# Record facts only after the model accepts a change

Name the fact, the exact transition that earns it and the consumer or obligation
that needs it. If no behavior depends on the occurrence, omit the event. NEVER
generate an event per setter or introduce a bus, event sourcing or a broker by default.

## Define the trigger

| Operation                   | Required observation                                                        |
| --------------------------- | --------------------------------------------------------------------------- |
| Accepted transition         | Exactly the specified fact, with immutable values captured at decision time |
| Rejected or ignored command | Prior facts remain unchanged                                                |
| Repeated command            | Explicit repeat policy. Distinguish a second real action from redelivery    |
| Reconstitution              | No new occurrence                                                           |
| Stale or rolled-back write  | No externally visible success or deliverable fact for the losing attempt    |

Use a past-tense record with typed identifiers. Distinguish aggregate ID, related
resource ID and occurrence ID. Include an occurrence ID when consumers need
deduplication, and a supplied instant when time affects meaning. NEVER pass the
mutable root, a lazy relation or a live collection in the payload.

## Choose the handoff

1. Let the root return the fact or buffer it privately after its guards pass.
   Expose an immutable snapshot. NEVER expose public event injection,
   invoke listeners in the transition or clear facts on a failed write.
2. For one short-lived root per command, stage its facts with the accepted state
   and discard the instance after the transaction. For a reused buffer, acknowledge
   only the successfully committed batch. On retry reload current state.
3. When durable external delivery is required, map to an integration contract
   outside the domain. Persist state and an outbox entry in the same transaction
   or identify an equivalent atomic mechanism. Dispatch separately and test
   replay, consumer deduplication and crash recovery. Never infer exactly-once
   effects from after-commit callbacks.
4. Test an existing pending fact followed by rejection. For delivery, fail the
   second send after the first succeeds, retry and inspect downstream effects.
   A lambda proves only the callbacks it observed.

Use `spring-boot` for actual Spring transaction wiring and `distributed-systems`
for delivery guarantees when available. Otherwise trace the concrete adapter,
transaction and consumer and report which guarantees remain untested.
