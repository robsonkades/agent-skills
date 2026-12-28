# Decide how much model to introduce

Classify each operation separately. Ask what a valid input can do wrong given
the current state. A request for DDD, the number of tables and the existence of a
repository supply no evidence for an aggregate.

| Evidence                                                | Smallest solution                                                  | Stop adding machinery when                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Read, filter, join or report                            | Project exactly the requested fields                               | The query can answer without a write model                                                       |
| Store or edit fields with format checks                 | Existing CRUD path with request validation and storage constraints | No decision depends on prior state                                                               |
| A unit, range or identifier has reusable semantics      | One validated value type                                           | The value protects the rule independently                                                        |
| Coordinate I/O without a business decision              | One application operation                                          | It sequences ports and translates outcomes                                                       |
| The same command may succeed or fail depending on state | Named behavior on the current owner                                | All writers must pass the guard                                                                  |
| Several fields or children must agree at commit         | Smallest aggregate controlling those changes                       | Removing any member would permit a forbidden outcome                                             |
| Two groups assign incompatible meanings to a fact       | Trace examples and a translation boundary                          | An alias or immutable historical snapshot resolves the dispute, or distinct owners are justified |

**Challenge excess explicitly.** Name the extra moving parts, explain which
decision they fail to protect, and deliver the simpler path. Example response
for a country listing — “A country projection answers this query. An aggregate,
factory and event publisher would add three maintenance points without enforcing
a write rule.” Preserve authorization, tenant scope and query bounds.

**Check for disguised behavior.** “Update status” might mean “cancel only before
dispatch.” Test the same input against an open and a dispatched order. If the
outcomes differ, route the command through the owner even if the endpoint is CRUD.
A query can report eligibility, but the write must check it again.

**Challenge the boundary.** With one seat remaining, two separate requests
for one seat both pass against stale copies. If overselling is forbidden, name
the owner and the storage operation that arbitrates the conflict. If the number
is advisory, document the tolerated lag instead. Never assume which promise applies.
