# Decide who owns a rule

Before extracting a service, remove it mentally. Identify which object would
have to expose private state or duplicate a rule to replace it.

| Proposed abstraction                                         | Required decision                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `OrderService.cancel(order)` checks order status             | Move the guard and transition into `order.cancel(...)`                                            |
| `MoneyValidator` checks currency and amount shape            | Enforce construction rules in the value, keep rounding policy explicit                            |
| `Factory.create(...)` forwards constructor arguments         | Delete the wrapper. Use a named factory when creation and restoration differ                      |
| `BookingService` loads candidates, chooses one and saves     | Keep I/O in the use case. Extract only an independently specified selection policy                |
| `DiscountServiceImpl` has one implementation and no boundary | Use a concrete calculation. Require a real port or substitutable policies to justify polymorphism |

## Eligibility test

Introduce a domain service ONLY IF a named business decision spans concepts,
no single root or value owns it, and all facts can be supplied explicitly.
Keep it stateless and deterministic. No repository access, hidden time, remote
calls, transaction annotations or mutation of several roots.

For example, a selection policy can rank eligible rooms by agreed capacity and
accessibility rules. Test two candidates, a tie and no eligible room. Require a
business tie-breaker before choosing one. The selected room still guards its
own reservation when the command runs.

## Validate without invalid intermediate objects

- Use a compact constructor for a value's intrinsic constraints. Use the aggregate
  for state-dependent rejection. A separate validator may inspect a candidate
  only when the owner always invokes it before committing.
- Accumulate independent errors ONLY IF callers need the full list. Validate
  proposed fields first, return immutable errors and build the result on success.
- NEVER catch `Throwable`, suppress programming errors, reuse a mutable notification
  across calls or turn a storage outage into a business validation message.
- Test a direct call to the owner without the application service. If it can
  produce forbidden state, ownership is still wrong.
