# Evidence for a design finding

Use for an explicit SOLID review or contested responsibility. Start from the changed
consumer, demonstrated failure or committed requirement. Drop any candidate supported
only by a principle name, file size, number of implementations or hypothetical growth.

| Candidate                    | Evidence required                                                                        | Smallest response                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Independent responsibilities | Distinct owners repeatedly change unrelated decisions or one policy contaminates another | Separate the decision that changes independently                                     |
| Extension pressure           | Existing implementations or promised external providers cannot vary safely               | Preserve the smallest stable extension point or use closed dispatch for an owned set |
| Substitution failure         | A valid base call fails, loses an effect, mutates unexpectedly or closes borrowed state  | Restore the contract or replace the subtype relationship                             |
| Excess interface surface     | A real caller depends on irrelevant operations or implementors must fake behavior        | Separate only the capability that has an independent consumer                        |
| Dependency direction         | A policy cannot compile or be exercised without a particular mechanism                   | Remove the concrete edge or introduce one justified seam                             |

Before prescribing an interface, factory or hierarchy show the ordinary caller
before and after. Include the cost in public API, navigation, wiring and lifetime
management. Reject solutions that only move the same dependency or conceal a
state transition. Do not replace an exhaustive enum switch purely to permit
imaginary implementations.

Verify one failing or fragile consumer and one legitimate use that the change must
preserve. For substitution, run the same tests through the base interface against
each supported implementation. Report the exact evidence and correction, or retain
the design when no material issue survives.
