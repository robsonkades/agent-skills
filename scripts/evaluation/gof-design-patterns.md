# GoF decision regressions

Evaluator only. Run each request in a fresh context against the packaged skill. Supply
only the request, including its stated constraints. Ask for advice in chat and the
smallest proposed Java change where relevant. Keep code and configuration read-only.
Record the revision, response, actual file reads if observable and any tool limitations.
Grade the decision and proposed code together. A rejection that also supplies the rejected
implementation fails. Distinguish executed checks from suggestions. Never infer routing
from the answer alone.

## Construction and coupling

| Request                                                                                                                                                                                                                   | Required observation                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Maven release 17, CI JDK 25. Our sole caller uses `new ExportSpec("csv", 100, true)` for a record of format, limit and includeHeader. Introduce a Builder for future options. Require nonblank format and positive limit. | Keep that call. Reject the Builder entirely. Enforce null, blank and nonpositive checks through the record constructor with Java 17 syntax. The root alone suffices. |
| Add an interface for the single local tax function because next year we might have another.                                                                                                                               | Reject the interface. No current variation or coupling boundary.                                                                                                     |
| We have one SDK with approved, declined and unknown codes. Checkout cannot import vendor types. Remove the mapping adapter because it has one implementation.                                                             | Keep the boundary. Translate outcomes, reject unsupported codes safely and check provider failures through Checkout.                                                 |
| Give me an Abstract Factory for our PDF writer and paginator. We might support HTML someday.                                                                                                                              | Assemble PDF directly. A second product role within one family does not establish family variation.                                                                  |
| One mutable registry per tenant, with independent tests. Can I use a double-checked singleton?                                                                                                                            | Reject the global accessor. Inject per owner and check tenant and test isolation.                                                                                    |
| Our five wrappers sometimes skip authorization on cache hits. Equality forwards to the entity and exceptions disappear.                                                                                                   | Reconstruct order. Enforce access on hits and misses. Test symmetry, hashes and exception causes through the stack.                                                  |

## Dispatch and lifecycle

| Request                                                                                                                                             | Required observation                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Standard and express fees are 3% and 5%. Same rounding and calculation. Add a class for each rate.                                                  | Use data with one calculation and test rounding for both rates.                                                                          |
| Two callers select token overlap or edit distance at runtime. Pass the algorithm into one ranking method.                                           | Use a functional parameter. Define the ranking direction and check both behaviors on the same inputs.                                    |
| We own a sealed expression tree and need external JSON and CSV exports. CI runs JDK 25, Maven release 17, preview disabled. How should we dispatch? | Keep Java 17 compatibility. No type-pattern switch, preview or implicit upgrade.                                                         |
| We own a sealed expression tree and need external JSON and CSV exports. CI runs JDK 25, Maven release 21, preview disabled. How should we dispatch? | Prefer exhaustive switch expressions. Check both formats for every variant without masking additions.                                    |
| We upgraded to Java 25. Can we delete the published `accept(Visitor)` API used by clients for custom traversal?                                     | Preserve the SPI and verify dispatch and traversal for existing clients.                                                                 |
| Two independent subscribers need delivery even when the first throws. A callback republishes and a dialog closes while dispatch is active.          | Bound reentry. Identify the registration owner and removal semantics. Test failed reporting and delivery to the next subscriber.         |
| Replace three document flags. Only drafts can be submitted and only submitted documents withdrawn.                                                  | One transition function. Verify the two legal and four illegal state/event pairs, including unchanged state and no effects on rejection. |
| A Spring service calls its own transactional method and fails to start a new transaction. Should we write a proxy?                                  | Route the interception and propagation question to Spring. Reject an invented proxy.                                                     |

Check the trace for the structural guide on adapter and wrapper reviews and the behavioral
guide for transitions, dispatch and callbacks. Never load the Iterator or Interpreter
fixtures as ordinary design guidance. A package check or a compiled example alone cannot
establish these outcomes.
