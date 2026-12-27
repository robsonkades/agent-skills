# Protect every transition

Before writing a method, record **command → required state → guard → changes
that must commit together → fact on success → rejection**. Identify the smallest
root that can enforce the guard across every writer. When implementing a guarded
transition, restoration or event buffer, read [Screening.java](../../assets/examples/Screening.java)
for the Java 25 example.

| Failure mode                                              | Required implementation                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `setStatus(PAID)` or `update(allFields)` bypasses rules   | Expose `pay(...)` or another business verb. Check the prior state inside it     |
| Caller constructs a root and later runs `validate()`      | Validate required facts before returning a usable instance                      |
| `removeLine` on a child invalidates the order total       | Route the change through the root. Hide child mutators and writable collections |
| A root holds another root or calls its repository         | Store a typed ID. Accept explicit facts if the decision needs them              |
| A user can mutate constructor input or an accessor result | Own a snapshot. Copy mutable elements or use immutable replacements             |
| A second valid-looking command violates capacity          | Guard in memory and coordinate stale writes at the persistence boundary         |

## Commit a proposed change

1. Check inputs and legal predecessor states. State what a repeated command does.
   Check arithmetic bounds before computing a new total. Avoid overflow by
   comparing a positive request with remaining capacity before subtracting.
2. Compute the complete candidate, including child changes, timestamps and any
   fact payloads. Perform every fallible business check before the first assignment.
   For complex changes, build an immutable replacement and swap once.
3. Apply state and record facts only on acceptance. NEVER update an audit field,
   remove a child, append an event or invoke an external effect on rejection.
   A database rollback cannot repair a mutated object held by the caller.
4. Prove rejection preserves independently captured state and pending events.
   Check a valid transition at the limit and the first forbidden transition.

## Distinguish entry points

- **Create** with valid initial state and a deliberate identity/time source.
- **Restore** the stored ID, facts and timestamps. Reject impossible stored
  combinations explicitly. NEVER generate new identity, replay a command or emit
  a creation event on load. Handle incompatible historical data at the adapter.
- **Copy** only when callers require it. Specify ownership of children and pending
  facts. BAN shallow `clone()` as a rollback mechanism.

For a state with fixed labels use an enum and explicit legal transitions. Use
sealed variants when each state requires different data, such as `Paid(receipt)`
and `Cancelled(reason)`. Cover every variant in a switch expression. Never use a
catch-all success branch for an unknown state.
