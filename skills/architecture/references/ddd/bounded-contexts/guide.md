# Decide whether to split a model

1. Pick one disputed operation. Trace the same identifier through a successful
   decision, a rejection and a correction. Record who owns the rule, who writes
   the facts, what time they describe and who can change the contract.
2. Try one model first. Different labels, screens or columns usually need an alias
   or projection. If an issued invoice must retain the original address, try an
   immutable recipient snapshot before splitting Sales and Billing.
3. Split ONLY IF independent policies or incompatible meanings survive that test.
   A negotiating customer and a liable billing party may have different identities.
   Document who can resolve the mapping. NEVER cast an ID across scopes.
4. Trace all writers, including imports and jobs. If both sides must change atomically,
   identify the enforcing mechanism or revisit the cut. A new context does not
   require a new process, deployment, datastore or broker.

## Make the translation testable

For each material exchange, write a row with **producer → published fact →
consumer-owned translator → local decision**. Include tenant and issuer, identity
cardinality, units, effective time, revision and the outcome for unsupported input.
Distinguish the contract owner from the runtime caller.

Example — Sales publishes the accepted amount and currency. Billing resolves the
liable account, preserves the price at acceptance and issues an invoice only
after a unique match. Unknown status or ambiguous account blocks issuance. A
later catalog change must leave the invoice untouched.

- Keep ORM entities, repositories and mutable models private. Share a type ONLY IF
  both sides accept its semantics, change process and compatibility tests.
- Test ordinary translation, unknown input, wrong scope and a correction. For
  asynchronous exchanges, define duplicate, stale and reordered outcomes.
- Verify a consumer can use the public contract and cannot import internal types.
  Change one private policy and identify exactly which consumers must change.

For design work, return the current and proposed owners, translation rows,
a reason to reject the nearest simpler option and the evidence that would
reverse the decision. Mark disputed ownership explicitly. Use the distributed systems guide `references/distributed.md`
when the task also requires a remote protocol or failure recovery.
