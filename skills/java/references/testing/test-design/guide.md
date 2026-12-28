# Design assertions that distinguish faults

Find the expected result in a requirement, caller contract, external fixture or
independent invariant. For characterization, mark it as observed behavior. If the
requirement is disputed, isolate that case and continue with agreed ones.

## Build the smallest discriminating matrix

Keep all unrelated preconditions valid. Use exact values and expected effects.
For an active subscription due from today through day N inclusive, start here.

| Plausible defect        | Distinguishing input           | Required observation            |
| ----------------------- | ------------------------------ | ------------------------------- |
| Ignores lower bound     | Active yesterday, active today | Excluded, included              |
| Uses exclusive cutoff   | Active on day N, then N+1      | Included, excluded              |
| Ignores status          | Inactive inside window         | Excluded                        |
| Hard-codes seven days   | N = 0, active tomorrow         | Excluded                        |
| Performs forbidden work | Too late, billable rate port   | Excluded, zero recorded lookups |

Use only rows justified by the actual contract. Parameterize rows sharing an
assertion. Separate unrelated outcomes. Name each test by condition and effect.
Construct fresh values directly or with a fixture exposing all relevant inputs.

## Reject false positives

| Reject                                                | Require instead                                                                                                 |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Production calculation copied into the expectation    | Independently derived examples or properties that distinguish likely faults                                     |
| A sum alone for N instalments                         | Also assert size N, cent precision and the agreed remainder allocation. A singleton total passes conservation.  |
| `allMatch` on an unexpectedly empty result            | Assert exact population and multiplicity first. Assert emptiness directly when required.                        |
| Sorting both lists or converting to sets              | Use `containsExactly` for order or `containsExactlyInAnyOrder` for unordered multiplicity                       |
| Broad exception assertion around setup and invocation | Prepare inputs first. Wrap only the operation. Check type, contractual fields and absence of forbidden effects. |
| Boolean equality hiding a complex mismatch            | Compare actual values with the project assertion library. Include failing input and relevant state.             |
| Snapshot regenerated after a refactor                 | Explain each contractual change. Keep unchanged expectations and remove only incidental variation.              |

## Challenge the assertion

Identify a harmless internal refactor and a behavior-changing defect. The former
must leave the assertion valid. The latter must make it fail for the expected reason.
Prefer the failing revision or an isolated negative fixture. Use an available mutation
tool ONLY IF useful for a specific uncertainty. Never change shared production files
to manufacture a red result.

If the fault survives, check discovery, reachability, distinguishing inputs and the
expected result, in that order. An equivalent mutation needs no new assertion.
Restore temporary changes and rerun the affected cases.
