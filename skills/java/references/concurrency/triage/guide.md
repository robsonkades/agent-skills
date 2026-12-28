# Decide whether to overlap work

Use for an undecided model, a request to add concurrency or a performance claim. Read the actual
caller, execution path, deadline and result contract. Separate independent work from dependencies.
For each phase record the cost, what it waits for, who can run the signaler and the scarce unit.

## Reject unjustified parallelism

1. Write the simplest sequential flow. Identify the latency on its critical path or the resource
   left idle while a particular operation waits. If the second action needs the first result,
   authorization, transaction or external effect, preserve that order.
2. Name a falsifiable goal, such as serving more waiting requests within the existing database
   limit. A requirement to coordinate independent events or keep a UI responsive also qualifies.
   A request to add futures alone does not.
3. Compare alternatives under the same completion, ordering, failure and cancellation semantics.
   Include heap per admitted operation, queue delay and cleanup after a caller leaves.
4. Stop expansion when capacity, ownership or rollback is unresolved. For an existing safe path,
   report why it suffices. For missing measurements give a bounded experiment and no invented size.

| Observation                                 | Candidate                                          | Disqualifier or extra obligation                                    |
| ------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------- |
| Small dependent sequence                    | Direct calls                                       | Preserve an existing asynchronous API boundary if required          |
| Many independent blocking requests          | Virtual thread per task on a supported JDK         | Bound retained requests and each dependency, verify actual blocking |
| Finite lexical children                     | Approved structured scope or explicit owned batch  | Parent must account for every outcome and surviving child           |
| Callback provider or nonlexical value graph | CompletionStage                                    | Name execution placement, terminal observer and abort handle        |
| Independent CPU partitions                  | Bounded platform workers or dedicated ForkJoinPool | Require sufficient work per split and a bounded merge               |
| Slow consumer controls production           | Pull or demand protocol                            | Bound outstanding bytes and work after delivery                     |
| Recurring or independently accepted job     | Service-owned scheduler and workers                | State durability, drain and failure notification                    |

## Test the hypothesis first

- Low CPU plus high latency can mean all parents are waiting on queued children. Draw the
  dependency graph before increasing pool size. Repeat with all workers or permits occupied.
- If throughput flattens while a downstream queue grows, reduce admission and identify which
  dependency owns the ceiling. Reject shifting that queue into parked tasks.
- For mixed work, time CPU, provider, lock and queue phases separately. Compare a sequential
  control and the proposed model at equivalent traffic, quota and dependency capacity. Count
  useful completions, rejections, cancellations, p95/p99 latency, retained bytes and recovery.
  Keep arrival semantics constant. A self-throttling client can hide a queue.

Return the chosen or retained model, rejected alternative, limiting phase and measurement that
would reverse the decision. A source review can establish a dependency cycle without a load test.
