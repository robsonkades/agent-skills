# Keep orchestration thin

For a simple read, query the projection, enforce access scope and return it.
Do not generate a command, aggregate, write gateway, event or handler hierarchy.
For a command, start with one concrete operation. Introduce an interface ONLY IF
it represents a real boundary or an actual substitution requirement.

## Trace a write

1. Translate transport data into a command record. Validate shape and required
   inputs. Resolve actor, authorization and tenant scope at the application
   boundary. Supply time and external facts explicitly when the rule needs them.
2. Establish the transaction outside the domain. Load one root and the revision
   used for the write. Distinguish missing, unauthorized and failed reads
   according to the public contract.
3. Ask the owner to perform a named decision. NEVER inspect its fields to decide
   whether a transition is legal. Keep business eligibility inside the model.
4. Handle every result explicitly. Skip storage on rejection or ignored commands.
   A new status must force review of the caller. On Java 25 prefer an exhaustive
   switch expression over a statement with an empty branch followed by a write.
5. Store the accepted state and required facts together. Map to a response only
   after successful persistence. A caller managing the transaction must wait for
   commit before returning success to the client. Do not reuse a failed instance.

When implementing a handler with a closed outcome or stale-write check, read
[ReservationHandler.java](../../assets/examples/ReservationHandler.java) with
[Screening.java](../../assets/examples/Screening.java). The sample port owns
the atomic conditional write. A real adapter must implement that promise.

## Challenge hidden business decisions

| Smell                                       | Correction                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `if (order.isOpen()) order.setStatus(...)`  | Ask `order.cancel(...)`. Map its result                                                                      |
| Several repositories save independent roots | Name the shared invariant. Reconsider the root or propose coordination with the actual consistency trade-off |
| `update(command)` clears omitted resources  | Distinguish omitted, replace and clear in the input contract. Test each                                      |
| A size check approves unrelated references  | Load actual facts and verify membership. Keep business eligibility with the owner                            |
| One error channel for rejection and outage  | Keep business rejection, absence, conflict and infrastructure failure distinguishable                        |

For external resources, specify when ownership transfers and what compensation
is safe. Avoid irreversible work before validation. Scope cleanup to resources
created by this attempt. Catch expected failures only, retain the original cause
and attach a failed cleanup as a suppressed exception. Test both failures together.
Do not claim a database transaction undoes storage or messaging effects.

Use `enterprise-application-architecture` for broader application organization
when available. Use `spring-boot` for proxy boundaries or transaction wiring.
Otherwise inspect the actual caller and existing transaction mechanism directly.
