# Boundaries and ownership

## Trace authority before drawing services

For each affected operation, fill one row per invariant. Include jobs, imports, support
tools, webhooks, replay and bulk updates when they can reach the same state.

| Rule and scope                                  | Authoritative owner and data                    | All writers and inputs they rely on                                | Permitted readers and freshness                               | Commit and conflict outcome                 |
| ----------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------- |
| A final seat can be reserved once per departure | Inventory owns remaining seats and reservations | Checkout and operator tools both submit a reservation to Inventory | Search may lag. Confirmation reads the committed reservation. | One atomic reservation or a sold-out result |

State who authorizes the actor, tenant, resource and action at the trusted operation.
Check an allowed request and a denied request through each distinct entry path. Verify
that denial changes neither state nor pending effects. Never trust ownership supplied
in a payload. Separate source dependencies, runtime calls and data access on the map.

## Protect the invariant

1. Write a counterexample. Identify the two decisions that can each appear valid and
   jointly violate the rule. List all rows, predicates, absent keys and revisions read.
2. Locate the actual writer and commit boundary. Verify which resources participate.
   Observe durable results from outside the completed transaction. A common server,
   handler, annotation or successful flush cannot establish joint commit.
3. Choose the smallest sufficient control below. Include alternate and bulk writers.
4. Force the counterexample and a legitimate concurrent operation. Check committed
   outcomes, conflict responses and emitted effects. Preserve the user's original intent.

| Condition                              | Require                                                                                                            | Reject                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Single guarded transition              | Authoritative conditional write or constraint, scoped identity and checked result                                  | Read, decide and later write unconditionally                                     |
| Edit based on an earlier read          | Revision tied to that exact snapshot, atomic comparison and invalidation on every relevant write, visible conflict | Reloading a newer token to overwrite an intervening change                       |
| Rule spans several rows or a predicate | Constraint, shared guard with fresh validation, or proven isolation covering the complete decision                 | Independent row versions as proof against disjoint writes                        |
| Long checkout or takeover              | Durable ownership, abandoned-work recovery, stale-owner rejection at the resource accepting the write              | Holding a database transaction across human delay or trusting lease expiry alone |
| Several independently committed owners | Explicit pending states and recovery if temporary divergence is permitted                                          | Splitting an immediately required invariant across uncoordinated writes          |

For an aborted transaction, retry the whole decision on fresh state only if the intent
remains valid and all external effects are accounted for. A lost commit reply leaves
the outcome unknown. Locate the original operation before issuing another mutation.

## Decide whether to extract

- Compare the current path, an enforced internal module and the proposed deployment.
  Identify the concrete release, load or incident that the module cannot isolate.
  For a mandatory trust boundary, state which permissions or resources must differ.
- Inventory shared commits, joins, credentials, release order and synchronous calls.
  Count remote hops after extraction. Include the cost of running, upgrading and
  recovering both sides. If every change still needs coordinated rollout, explain
  which independent benefit remains.
- **BAN** direct reads or writes of another service's private tables. Expose an owned API,
  published event or explicitly supported read projection with version, access and
  freshness guarantees. Separate schemas on one server can preserve ownership. Check
  grants and cross-schema queries, then assess shared capacity and outage exposure.
- For legacy access, identify each bypass and owner. Freeze new dependencies, introduce
  the published path, compare results under concurrent updates, switch consumers and
  revoke obsolete access. Keep one authoritative writer through cutover. Preserve a
  required local transaction until its replacement has demonstrated equivalent safety.
- Name the first reversible step, who can stop it, the stop signal, and how in-flight
  writes and clients survive rollback. If strict atomicity cannot survive the proposed
  split, keep that decision together or obtain an explicit change to the requirement.

Return the owner map and one disputed interleaving with its expected durable outcome.
Flag any unverified writer, access path or guarantee that could invalidate the boundary.
