# Enforce authority at the resource

## Preconditions and bans

List every protected effect, its resource, permission boundary and conflicting operations.
Try a unique constraint or an atomic conditional transition at that resource first.
Use an efficiency lease **ONLY IF** overlap, missed work and duplicate load are acceptable.
**BAN** read-then-write ownership checks, bare unlock, local watchdogs and idempotence of one
operation as proofs of exclusion across different operations.

## Choose what the resource must reject

| Requirement                                          | Enforcement                                                                                                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No old owner may mutate after a successor takes over | Install a strictly newer grant at each protected resource before successor work. Atomically match it on every mutation.                                     |
| No mutation after expiry, even without a successor   | Validate current authority and expiry atomically with the effect under the resource's clock and transaction contract. A high-water mark alone leaves a gap. |
| Concurrent execution is permitted                    | Prove that all interleavings and repeated effects preserve the invariant. Bound duplicate work.                                                             |
| Sink cannot enforce the required transition          | Move serialization to the sink, change the protocol or report the guarantee unsupported. A local fence cannot revoke an outbound request.                   |

## Implement the transition

1. Bind the grant to authenticated resource, tenant, authority generation and owner. Issue
   increasing, non-reused epochs in grant order. A random release token, wall clock or counter
   increment after acquisition cannot establish that order. Preserve both issuer and sink
   history across restore, counter wrap, deletion and recreation. Fence old generations first.
2. Treat acquisition timeout as unknown. For a lease derive conservative local admission time
   from request start, actual grant, documented uncertainty and drain margin. A late, failed
   or out-of-order renewal cannot extend validity. Stop intake on loss. A paused holder
   cannot run its stop check.
3. Install the grant, verify the claim result, then read protected state. For a pre-existing
   unique row with a non-null initial fence and a trusted grant, require both predicates below.
   For effects in other rows use one transaction with equivalent serialization.

```sql
UPDATE job SET fence = :grant
 WHERE tenant = :tenant AND id = :id AND fence < :grant;

UPDATE job SET result = :result, version = version + 1
 WHERE tenant = :tenant AND id = :id AND fence = :grant AND version = :expected;
```

4. Require one confirmed affected row per step. On zero or lost response reconcile claim,
   version and operation ID. Never blindly reapply. Deduplicate repeated same-grant effects.
   A partial multi-sink claim cannot authorize the whole operation. Define repair per sink.
5. Renew or release by atomic owner match. Drain or durably hand off before release. Account
   for transaction completion, pooled sessions and late requests. Restore checkpoints under
   the new fence before declaring the successor ready.

## Verify

Pause A past expiry while its sink remains reachable. Grant B, try A before B's claim, then
after it. Check the **chosen** contract in both windows. Lose renewal and claim replies,
resume A, race a stale release with B, then restore an old snapshot. Observe rejected writes,
accepted operation IDs and elapsed time to first correct work and catch-up.

For implementation or changes to stale-owner rejection, **read and run**
[FencingProtocolChecks.java](../assets/FencingProtocolChecks.java) using the local fixture
instructions in the failure-injection protocol. Verify real atomicity separately at every sink.
