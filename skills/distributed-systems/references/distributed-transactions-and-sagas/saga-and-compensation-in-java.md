# Sagas and compensation in Java

Java 17+ sealed types plus a durable store; no saga framework assumed. Code is partial: participant,
storage, context and test-fixture types belong to the application. SQL below uses PostgreSQL syntax.

## Make initiation repeat-safe

Participant keys scoped to a saga do not deduplicate two different saga IDs. When a creation
commit succeeds but its response is lost, generating a fresh ID on the caller's retry can create
two valid workflows and two charges. Resolve the trigger's stable business-operation identity
before issuing effects; a transport attempt ID or an entity ID alone may not identify that intent.

Use an adequate engine's documented start contract where available. In a custom store, atomically
create or resolve the association between a scoped operation key, its request semantics and the
initial saga state. Concurrent matching starts must return the same saga identity/status; reject
reuse with conflicting input rather than mutating the existing plan. A genuinely new operation
needs its own identity even when it concerns the same customer/order or has identical payload.
Resolve a lost creation-commit response by that stable key before starting anything new.

If the identity registry and workflow engine are separate owners, saving the association and
calling the engine is another dual write. Persist recoverable start intent and reconcile/retry
using the engine's stable execution identity and contract; a mapping row alone does not close
that crash gap. If an external start remains unresolved and the engine cannot establish safe retry,
retain an unknown/repair outcome rather than generate a new identity. Keep initiation deduplication
and lookup available for the allowed replay horizon.
Use [Idempotency](../idempotency/guide.md) for key scope, input comparison and retention, and [Delivery semantics](../delivery-semantics/guide.md) for a
durable start-message bridge when needed; do not add a second store if the engine already meets
the contract.

For example, [AWS Step Functions StartExecution](https://docs.aws.amazon.com/step-functions/latest/apireference/API_StartExecution.html)
deduplicates a Standard execution with matching name/input while it is running; closed executions
or different input produce an error, and name protection has a retention boundary. Express starts
are not idempotent under that API. Inspect workflow type and name-reuse rules instead of assuming
all durable engines deduplicate starts indefinitely.

## Model the steps so the pivot is a type, not a comment

```java
public sealed interface SagaStep {
    String name();
    void execute(SagaContext ctx);
    non-sealed interface Compensatable extends SagaStep { void compensate(SagaContext ctx); }
    non-sealed interface Pivot extends SagaStep {}        // no compensation exists
    non-sealed interface ForwardOnly extends SagaStep {}  // retried, never compensated
}
```

A sealed interface with no `permits` clause permits the subtypes declared in the same file,
so the direct subtype set is closed. The non-sealed roles are not disjoint: one class can implement
both `Pivot` and `Compensatable`. Validate exactly one role per step, stable unique step IDs and
at most one pivot. A no-pivot plan contains only compensatable steps; before a pivot all steps are
compensatable, and after it all are forward-only. The compiler does not enforce plan order or prove
that a participant can compensate. Pattern-switch syntax additionally depends on the JDK.

Persist the saga's **plan-definition identity** separately from its row version/ownership epoch.
Recovery must resolve recorded step IDs against compatible code and stored context, not interpret
old positions against today's step list. Retain the original definition and compensation handlers,
or explicitly migrate in-flight state while preserving completed effects, command identities and
recovery direction. A missing definition, step or compatible context must stop advancement and
remain discoverable for repair; never skip it and report compensation complete.

## Make the forward path feasible before the pivot

Classifying a step `ForwardOnly` does not make it succeed. Identify participant-owned reservations,
expiry times and eligibility rules that the post-pivot steps depend on. Rechecking a reservation and
then calling another service leaves a race: the hold can expire while the irreversible action is
in flight. A caller timeout or business deadline does not revoke that remote action.

For example, reserving stock for two minutes, committing an irreversible action, and only then
confirming the reservation is unsafe if stock can be reallocated during a delayed call. Where the
domain permits it, atomically turn the reservation into a durable allocation at its owner before
the pivot; release this allocation on a resolved pre-pivot rejection. Keep it while the pivot is
unknown, with a reconciliation owner and escalation deadline for overdue allocations. Merely
choosing a larger TTL reduces one risk but does not prove the forward guarantee.

If the participant cannot provide that guarantee, reorder the operation, change the accepted
business outcome or select another boundary. Do not label permanent rejection a transient retry.
Use an explicit forward-repair outcome when it is the business contract; manual intervention is
not proof the original outcome remains achievable. The
[compensating-transaction guidance](https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction)
discusses expiring reservations and checks before irreversible actions; the allocation protocol
above is a design obligation to verify with the actual participant, not a supplied API.

## Bound delayed recovery by participant retention

Compare the maximum permitted saga age, queued-message redelivery, backup recovery and manual
replay window with each participant's deduplication, effect-status and cancellation retention.
Coordinator history can outlive the evidence at the participant. Do not delete step identities,
effect context or old definition handlers while supported recovery still needs them.

For a concrete external API example, [Stripe API v1 idempotency](https://docs.stripe.com/api/idempotent_requests)
permits pruning keys at least 24 hours old; reuse after pruning creates a new request. Verify the
actual provider's contract rather than assuming a universal TTL or indefinite same-key protection.
An old `STARTED` record plus the original key is therefore insufficient to authorize replay.
Resolve the exact effect through an authoritative participant record, or keep the outcome unknown
and enter repair if neither durable deduplication nor reliable reconciliation remains available.

Pass the actual replay horizon, key scope, retention and status contract to [Idempotency](../idempotency/guide.md) when the
participant protocol needs work. Require a repeat-safe resume/expiry policy; if that guidance is
unavailable, retain this recovery gate instead of inventing a new key for the unresolved operation.

## Resolve acceptance before claiming completion

Read the actual participant/client contract and response mapping before interpreting a returned
call or completed future as step success. HTTP `202 Accepted` reports accepted processing, not its
completed effect ([RFC 9110 section 15.3.3](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3)).
Even a successful status-query response can describe an operation still running. Preserve the
participant operation ID, stable command key and last observed state, then resume through the
contracted status/callback protocol with a durable next check and escalation deadline. Keep accepted
work nonterminal until its outcome is established; a lost response may leave acceptance unknown too.

Advance dependencies, mark a pivot committed or mark compensation complete only when evidence
establishes the step's required outcome. A step whose accepted contract is only durable submission
can finish at that boundary; do not silently treat submission as fulfillment of a charge, allocation
or refund obligation. Reconcile late or conflicting observations against the same step occurrence
and participant state before changing recovery direction. Coordinator timeouts do not make accepted
work disappear.

[MicroProfile LRA 2.0 eventual compensations](https://download.eclipse.org/microprofile/microprofile-lra-2.0/microprofile-lra-spec-2.0.html#eventual-compensations)
is one concrete protocol that distinguishes compensation in progress from final completion. Use the
actual participant's protocol; the custom Java runner below does not implement LRA by naming states.

## Persist intent before the call and transition atomically

```text
Resolve the persisted plan definition and step identities before advancing.
Claim current saga version -> receive updated state/version and ownership epoch.
For the current step:
  Commit STARTED with stable (saga, step, operation) identity; receive the new version.
  Invoke participant outside the storage transaction using that stable command key.
  On accepted/in-progress response:
    Persist operation ID and pending step state using expected version/epoch;
    keep the saga nonterminal and arrange durable follow-up across restart.
    Do not advance dependencies or mark the step DONE on acceptance alone.
  On confirmed completion of the step's required outcome:
    Atomically persist effect IDs, DONE and next position using expected version/epoch;
    receive updated state. Persist pivot-committed status here.
  On definite business rejection with no effect:
    Persist rejection and recovery direction using expected version/epoch.
    Before pivot commit: compensate completed steps; after commit: forward repair.
  On timeout, transport ambiguity or lost storage-commit response:
    Resolve durable store and participant status before retrying or changing direction.
    Leave recoverable STARTED/UNKNOWN state; do not convert storage failure to rejection.
On claim expiry/version conflict: stop transitions, reload under a valid claim.
Mark COMPLETED through a checked transition only after all required outcomes.
```

- Version/epoch checks prevent conflicting durable transitions, including failure/compensation
  states; they do not stop an expired coordinator's remote request. Stable participant keys and
  state rules remain necessary. A new transport attempt ID must not create a new business effect.
- `STARTED` commits **before** the call, so a crash mid-call leaves evidence that the step
  may have run; the recovery worker asks the participant for that step's status by saga id
  instead of guessing.
- Query by stable step identity, persist effect IDs and resolve a pivot's outcome before choosing
  backward versus forward recovery. `NOT_FOUND` does not prove an old execute cannot arrive later.
  Participants must serialize execute/cancel or retain cancellation tombstones for the replay horizon.
- Marking `DONE` and advancing position is one local transaction. Separate writes create a
  crash window in which recovery may misclassify the step.
- Nothing authoritative about the saga lives only in the thread, so restart resumes from the table — with a
  query that doubles as the numeric definition of "stuck" and the source of the alert:

```sql
SELECT id FROM saga_instance WHERE status IN ('RUNNING', 'COMPENSATING', 'UNKNOWN')
   AND updated_at < now() - interval '5 minutes';
```

This is a candidate inactivity query. Calibrate the threshold and track step/attempt start time
separately when heartbeats or retry bookkeeping refresh `updated_at` without business progress.

## A compensation that survives being run twice

The `void` participant calls in these Java sketches assume normal return confirms the required
effect, not just transport or queue acceptance. An asynchronous participant needs the pending/result
protocol above; do not discard its operation handle and let the runner mark `COMPENSATED` on return.

```java
final class ChargeCard implements SagaStep.Compensatable {
    public void execute(SagaContext ctx) {
        payments.charge(new ChargeRequest(ctx.commandKey("charge"), ctx.amount(), ctx.currency()));
    }
    public void compensate(SagaContext ctx) {
        // Stable command key plus the exact original business effect being reversed.
        payments.refund(new RefundRequest(
                ctx.commandKey("refund"), ctx.chargeId(), ctx.amount(), ctx.currency()));
    }
}
```

The refund is a **new business fact**, not a deletion of the charge. Compensation must resolve
whether the charge exists and target that identity; inventing a refund for a charge that never
existed may itself violate the payment API or ledger invariant.

Here `SagaContext` is the persisted context of this step occurrence, not one shared slot for all
charges in the saga. `commandKey` returns the stored, unambiguous key for `(saga, step occurrence,
operation)`. Distinct charge steps, including distinct loop iterations, need distinct identities;
retries and compensation reuse their original identities across attempts and deployments.
Retain this step's original charge identity, amount and currency, not a mutable order price or
another step's result. The participant must account for prior refunds and current
eligibility when applying this command; a full refund is only this example's agreed contract.
Do not restore a pre-saga snapshot over later independent changes. Record an authorized partial
refund, credit or manual obligation when the original business outcome is no longer recoverable.

## When the compensation itself fails

This Java pseudocode uses a claimed saga with its expected version and ownership epoch.
Each store transition checks both atomically and returns the updated state or stops the
attempt. Commit each transition before calling a participant outside that transaction.
`CompensationRejectedException` is an application-specific participant result that establishes
nonapplication of this compensation under its protocol, including any earlier unresolved attempt.
A transport exception, generic runtime exception or inconclusive status lookup does not establish
that result.

```java
void compensateCompletedBackwards(SagaInstance saga, SagaDefinitions definitions) {
    var plan = definitions.requireCompatible(saga.definitionId());
    saga = store.enterOrResumeCompensation(saga);
    for (CompletedStep completed : store.compensationsDueDescending(saga)) {
        var c = plan.requireCompensatable(completed.stepId());
        saga = store.markCompensationStarted(saga, completed.id());
        try {
            c.compensate(completed.context());
        } catch (CompensationRejectedException e) { // definite participant rejection only
            store.failAndRecordRepair(saga, completed.id(), safeReasonCode(e));
            return;
        }
        saga = store.markCompensated(saga, completed.id());
    }
    store.finishCompensationIfComplete(saga);
}
```

The retry loop belongs to a durable worker, not a request thread. Define max age/attempts and
whether exhausted work remains automatically retryable or enters manual repair. Alert on age
and count in `COMPENSATION_FAILED`; without ownership the queue is a landfill. Compensation
callbacks require authentication and authorization because replaying one mutates business state.

`failAndRecordRepair` commits `COMPENSATION_FAILED` and a repair intent in one local
[outbox transaction](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html).
A durable scanner over failed steps can serve the same purpose. Publishing separately
after commit leaves a crash gap unless there is such a recovery path. Deduplicate
notifications by the persisted repair ID and recheck the current failure under a
valid claim before acting. A delayed alert may concern an already resolved step.

Map rejection reasons to bounded, allowlisted codes with a safe fallback.
[Throwable.toString()](<https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/lang/Throwable.html#toString()>)
can include sensitive provider text. Send an opaque repair reference and reason code,
keeping effect context in the authorized store. Resolve lost refund responses before
selecting work, skip completed compensations and require the final transition to verify
all obligations. A committed pivot or an unknown effect blocks compensation completion.

`completed.stepId()` selects the handler within the persisted definition; `completed.id()` identifies
the recorded occurrence, including its own command keys and effect context. The `require*` calls
must reject missing/incompatible definitions or roles rather than fall back to the latest plan.

Other exceptions propagate to the outer durable worker: it stops this attempt and resolves
store/participant status before retrying or marking a business failure. If the store is unavailable,
retain the existing durable evidence and resume when it can be read; a failed response does not
prove a state write failed to commit. A refund followed by failed success persistence remains a
possibly completed effect, not a rejected refund. Expired ownership stops all transitions.
The backwards order shown is suitable only when the compensation dependencies permit it; the
business may require a different order or independent compensations in parallel.

## Testing: fail every step, assert the invariant each time

```java
@ParameterizedTest
@ValueSource(ints = {0, 1, 2, 3})
void failureAtAnyStepLeavesAConsistentState(int failingStep) {
    var participants = Participants.failingAt(failingStep);   // in-memory or WireMock
    runner.run(sagaFor(order), participants);

    if (failingStep <= plan.pivotIndex()) { // definite rejection before pivot committed
        assertThat(participants.inventoryReserved()).isEmpty();
        assertThat(participants.chargesNet()).isZero();        // charge and refund cancel
        assertThat(store.statusOf(order.id())).isEqualTo(COMPENSATED);
    } else {
        assertThat(store.statusOf(order.id())).isEqualTo(FORWARD_REPAIR_REQUIRED);
        participants.recover();
        runner.resume(order.id());
        assertThat(store.statusOf(order.id())).isEqualTo(COMPLETED);
    }
}
```

Additional cases the parameterised sketch does not reach:

- **Lost start response and duplicate triggers** — commit saga creation, lose the response, then
  retry/redeliver the same business operation concurrently. Assert one saga identity and one set
  of effects, including after completion while replay remains supported. Conflicting input under
  the same key must fail; a separately authorized new operation with a new key must remain distinct.
  If starting an external engine, also crash between recording start intent and calling it.
- **Accepted but unfinished work** — return acceptance and then in-progress status for a step or
  refund; crash and resume. Keep the saga nonterminal and do not advance dependent work or declare
  compensation complete. Deliver final success or final rejection and assert the corresponding
  transition. Exercise the selected client's real status mapping: a stub equating every 2xx with
  completion cannot validate this distinction.
- **Duplicate application** — run the whole saga twice with the same saga id and assert one
  charge and one reservation. This fails when a step forgot its idempotency key.
- **Two charge steps** — execute and retry two charges within one saga, then compensate only
  the second. Assert two distinct charges, no duplicates and a refund of exactly the second
  effect. Saga-only keys or a shared last-charge field must fail this case.
- **Deployment during recovery** — record completed steps under definition v1, then deploy v2
  with an inserted/reordered step. Resume against the compatible v1 definition and original
  effects. With v1 unavailable or a step missing, require discoverable repair without declaring
  `COMPENSATED`; indexing v2 by v1's saved positions must fail this case.
- **Crash between the call and the record** — the participant succeeds, then the runner
  throws before `store.mark(..., DONE)`. On replay the step must not apply twice; the
  participant's own key is what makes that true, not the saga log.
- **Known compensation rejection** — make one compensation definitively reject without effect,
  then assert durable repair is discoverable and the step is `COMPENSATION_FAILED` while the
  saga is not `COMPENSATED`; an aggregate failure status depends on the store contract. A saga reporting
  success after a failed compensation is the worst outcome available: nothing looks at it
  again.
- **Concurrent coordinators** — race two claims/transitions for one version and assert one
  durable transition; participant requests may still duplicate and must collapse by key.
- **Pivot outcome unknown** — return a timeout after committing the pivot, query by saga/step
  identity, then prove recovery goes forward rather than compensating pre-pivot work.
- **Reservation expires around the pivot** — delay the irreversible call beyond the original
  hold deadline. Require a participant guarantee that preserves fulfillment or an explicit repair
  outcome; do not release a durable allocation while the pivot outcome remains unknown. Pair this
  with definite pre-pivot rejection, where releasing this saga's allocation is required.
- **Recovery after deduplication expiry** — let the participant apply an operation, lose the
  response and prune its idempotency record before replay. Recovery must resolve the original
  effect or remain unknown/repair; neither the old key nor a new key proves retry safety.
- **Cancel before delayed execute** — status initially says not found, cancellation commits, then
  deliver the old execute; assert no reservation or charge is resurrected.
- **Repair notification crash** — interrupt before and after the failure commit, then
  redeliver the notification after repair. Verify recovery from the last committed
  step or repair intent, one logical repair and no stale coordinator transition.
  Include a synthetic secret in the participant error and check that the failure
  record, notification and logs omit it.
- **Ambiguous compensation or state write** — lose the refund response or its success-record
  response; preserve recoverable evidence and resolve the original effect before choosing repair.
  If recording intent fails, do not call the participant until durable intent is established.
- **Later changes and time limits** — change the order after charging, partially refund it or
  consume its reservation; compensation must preserve other work and obey the participant's
  current eligibility and the agreed repair policy.

Source: [Compensating Transaction pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction)
for business-specific compensation, concurrent work and recovery order. The custom states and
exception above do not implement MicroProfile LRA's participant state machine.

[Step Functions state machine versions](https://docs.aws.amazon.com/step-functions/latest/dg/concepts-state-machine-version.html)
provide one concrete example of immutable workflow definitions. The compatibility rules above are
design obligations for this custom Java runner; they do not assume an AWS or other engine guarantee.
