# Select tests by the fault they can expose

Trace the changed entrypoint through its real configuration and effects. For each
claim, cross out any scope that removes the mechanism at risk. Check the actual
assertion and fixtures of existing tests before adding one.

| If the claim changes from…   | …to this                                             | Change the evidence                                                                                            |
| ---------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Decline a failed charge      | Map a gateway timeout into that failure              | Keep the HTTP adapter real. Induce the timeout below it.                                                       |
| Reject an invalid order      | Reject a malformed HTTP order before dispatch        | Keep binding, validation and exception mapping. Assert response and absence of the forbidden effect.           |
| Choose which records to save | Roll back after the second write fails               | Use the real application transaction. Check durable state from outside it.                                     |
| Serialize the event          | A consumer can process the deployed producer's event | Exercise actual codecs against independent samples from supported versions. Add transport for delivery claims. |
| Ignore a duplicate ID        | Resist two overlapping inserts                       | Coordinate independent real transactions and check both outcomes and final cardinality.                        |
| Construct a valid client     | Select the correct tenant configuration at runtime   | Exercise actual configuration selection with distinguishable endpoints.                                        |

## Decide what to omit

- Give each distinct failure one primary check. Keep a second level ONLY IF it can
  fail independently. A gateway failure can expose both a translation defect and a
  business fallback defect. Repeating the fallback across every layer adds no evidence.
- If a production failure reproduces only at a broad boundary, retain the reproduction.
  Narrow it one dependency at a time. Stop when the defect disappears and restore the
  last essential condition. Preserve the broad case until narrower evidence is adequate.
- For each substitute, identify which assumption the real adapter must satisfy.
  Reuse matching evidence for that contract and version. Mark unverified assumptions.
- If the request concerns speed, measure the same selected cases under comparable
  forks, order and fixture conditions. Separate JVM, context, container and test time.
  Remove redundant startup or work, then compare counts, failures and elapsed time.
  **NEVER** swap out the engine or drop assertions to reach a time budget.

Return the chosen scope, decisive observation and remaining gap per risk.
If existing coverage already distinguishes the defect, point to the case and stop.
