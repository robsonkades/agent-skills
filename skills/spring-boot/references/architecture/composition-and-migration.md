# Move one operation without changing its contract

1. Capture existing callers, authenticated identity, input and failure semantics, durable
   effects and rollback owner. Identify the permitted dependencies and the smallest seam.
2. Extract the chosen policy behind application-owned signatures. Keep adapter-specific
   mapping at the edge. Preserve the deployment and storage technology unless in scope.
3. Register the selected graph through outer composition. Expose only the intended entry
   when a raw use case could bypass the transaction or access checks. Verify injected
   identity, qualifier selection, scope and lifecycle. Never register the same instance
   through both scanning and a factory.
4. If the operation writes, read transactions `references/transactions-and-events/guide.md`.
   Use a real proxy crossing or managed transaction template around the required unit.
   Do not deliver successful output before the responsible owner commits. A returned error
   value can commit writes unless the boundary explicitly handles it.
5. Switch actual callers. Compare read paths safely or use isolated fixtures. NEVER execute
   both production write paths for comparison. Preserve protocol compatibility across rolling
   versions and identify changes that cannot be reversed by a code rollback.
6. Read [boundary verification](boundary-verification.md). Remove the old path only after
   verifying callers, dependency direction, failure semantics, state and rollback.
   Report remaining coupling and consumers that still depend on it.
