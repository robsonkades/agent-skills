# Design decisions

## Checked versus unchecked

Decide for the supported caller population and layering, not one hypothetical call site:

| Signal                                                         | Favors checked                                    | Favors unchecked/result                          |
| -------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------ |
| callers must acknowledge a recoverable environmental condition | checked exception on a narrow, direct API         | —                                                |
| most layers can only propagate/translate                       | signature noise and fragile catch chains dominate | unchecked with documented typed failure          |
| outcome is frequent and callers branch                         | —                                                 | sealed result/data                               |
| functional/async composition is primary                        | checked adapters proliferate                      | result/future exceptional completion by contract |

Costs to weigh honestly, in both directions:

- **Checked** requires compatible declared propagation or handling. An existing broader `throws`
  clause may already suffice. `Function`/`Consumer` boundaries need handling or adaptation;
  a reusable adapter or an API with a throwing functional interface need not repeat wrappers
  at every lambda. Count the actual caller and composition cost.
- **Unchecked** removes the compiler's map of failure modes. Callers discover failures in
  production unless every public method documents its `@throws`. If a review finds an
  undocumented unchecked exception that callers clearly need to branch on, that is the bug.
- Many modern frameworks expose unchecked failures, while JDK APIs still use checked failures for
  I/O and interruption. Consistency with the surrounding API matters, but does not replace an
  explicit caller/migration analysis.

## Result type versus exception

| Situation                                                                                     | Candidate representation                             |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Outcome is one of several _expected_ endings (approved/declined, valid/invalid-with-findings) | Sealed result type, exhaustive `switch`              |
| Caller will _always_ branch on the outcome                                                    | Sealed result type                                   |
| Failure is operational and rare; most callers only propagate                                  | Unchecked exception                                  |
| Failure means a bug—broken invariant, illegal argument                                        | Unchecked exception; catch only at a policy boundary |
| Absence in a single-value lookup                                                              | `Optional` when absence is ordinary and the API fits |

Business requirements and runbooks identify handling needs, not mandatory Java representations.
For example, a decline shown to a customer makes explicit outcome data useful, but a supported
exception-based API may already express it adequately. A result type
costs an extra type and makes alternatives inspectable. Java permits ignoring a returned value
or using a fallback branch, so the type does not force every caller to handle every outcome.
Exhaustive switches help when callers choose them. If most callers only propagate failure,
explicit result plumbing may add repetitive branches without useful decisions.

## Hierarchy sizing

Work backwards from catch blocks that will actually exist:

- One exception type per _distinct handling strategy_, not per failure cause. Thirty
  classes nobody catches separately is taxonomy, not design; the cause belongs in fields
  (a code enum, the offending id) on fewer types.
- Add a module base (`BillingException`) only when a boundary genuinely has one safe policy for
  every such failure; otherwise it encourages over-broad catches. Deeper levels need a handler or
  stable semantic distinction that justifies each branch.
- Signals a type/fact is missing: a catch block that branches on `getMessage().contains(...)`
  or on `instanceof` chains over the cause. Signals a type is superfluous: it is thrown
  in one place, is not part of a supported public contract, and no handler/field distinguishes it
  from its sibling.

## Retryability

Encode facts at the throw site, where transport knowledge lives: failure before/after request
commit, HTTP/gateway code, retry delay, remote outcome known/unknown, throttling and interruption.
The caller/policy then combines them with whether this operation is idempotent or deduplicated,
remaining deadline/attempt budget and current load. “Transient” does not mean “safe to retry,” and
“permanent” may change after operator/configuration action. Never parse a message or classify all
`IOException`s alike.

## Cleanup failures and throwable identity

When reviewing manual suppression or a resource that rethrows a stored failure, check object
identity as well as type/message. `primary.addSuppressed(primary)` throws
`IllegalArgumentException`; disabling suppression still validates the argument and does not
avoid this failure. Java 21 try-with-resources invokes `addSuppressed` when both work and
closing fail, so a resource propagating the same throwable from both paths can mask the original
caller-visible failure. Distinct exceptions with identical messages do not have this problem.

Prefer correcting an owned resource's stored-failure policy while preserving real cleanup
failures. If that contract cannot change, an owned manual-cleanup adapter can retain the original
failure and add a caught secondary failure only when `secondary != primary`. Keep cleanup
attempts, propagate a cleanup failure when work succeeded, and retain distinct secondary
failures. Test all three paths; skipping cleanup, dropping every secondary failure, or catching
every `IllegalArgumentException` is not a preservation strategy. Ordinary resources with distinct
failures still fit try-with-resources; this edge case does not justify rewriting them.

## Detection heuristics

Grep-able signals that this guide applies:

- `new \w+Exception\(.*getMessage\(\)` — cause chain being destroyed.
- `catch (Exception` outside a top-level boundary — over-broad capture mid-stack.
- `catch` body containing only a log call — swallow converting failure to false success.
- `return` or fallible cleanup in `finally` — may replace a pending return or exception;
  check body-failure plus cleanup-failure and body-success plus cleanup-failure separately.
- `getMessage().contains(` or message regexes in retry/handler code.
- `throws SQLException`, `IOException` or an HTTP client's exception on a domain-layer
  interface — a lower layer's failure vocabulary leaking upward.
- An `exceptions` package with more classes than there are distinct catch sites.

## False positives — code that pattern-matches a violation but is correct

- **A broad catch at a top-level boundary handler**—a request handler, message-consumer loop,
  scheduler tick, or thread task—can be correct where a uniform protocol exists. Handle
  interruption/cancellation separately; catch `Throwable` only for cleanup/reporting and rethrow
  fatal `Error`s. Log/record once with the exception, map to the boundary protocol, and never
  acknowledge or continue as if work succeeded.
- **Catch-and-ignore with a comment** for genuinely optional work (best-effort cache
  eviction, metrics emission) — correct when the ignoring is explicit, narrow in type,
  and the operation's failure truly changes nothing for the caller.
- **`InterruptedException` propagated directly**—many interruptible blocking APIs clear the flag
  when reporting interruption; constructing or throwing this exception alone does not. Follow
  the actual API contract; restoration is not required merely to rethrow the same checked exception.
  When returning or wrapping for an outer cancellation owner, restore the flag so that owner
  can observe it; a terminal task owner may instead consume it after cleanup and termination.
- **Wrapping without a message** (`new DomainException(e)`) is acceptable when the type
  itself says everything the extra sentence would; it is the missing _cause_ that is
  never acceptable.
- **`NumberFormatException` caught around `Integer.parseInt`** on user input — catching narrowly
  and converting to a validation outcome is legitimate. A validated parser or existing
  non-throwing parser can also fit; do not write a second parser merely to avoid this catch.

## When not to apply

- Do not redesign a working exception surface mid-task because it offends taste; the
  churn touches every caller and the migration itself is where bugs enter. Redesign when
  a concrete symptom exists (lost causes, message parsing, swallow-induced corruption).
- Do not introduce a result type into a codebase that handles the same outcome
  exceptionally everywhere else; local consistency beats global doctrine — record the
  better pattern for the next module instead.
- Public APIs: checked `throws` clauses affect source compatibility but are not part of JVM method
  descriptors; unchecked documented failures affect behaviour. Removing/reparenting public
  exception classes can independently break linking, catches and serialization. Classify each
  change with [API design](../api-design/guide.md) rather than treating all exception evolution alike.

## Authoritative references

- [JLS 21 §14.8: expression statements](https://docs.oracle.com/javase/specs/jls/se21/html/jls-14.html#jls-14.8) — a method invocation can discard its result.
- [JLS 21 §14.20.2–3: finally and try-with-resources](https://docs.oracle.com/javase/specs/jls/se21/html/jls-14.html#jls-14.20.2) — abrupt cleanup can replace the original outcome; try-with-resources defines primary and suppressed failures.
- [JLS 21 §11: Exceptions](https://docs.oracle.com/javase/specs/jls/se21/html/jls-11.html)
- [Throwable cause and suppressed-exception API, Java SE 21](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Throwable.html)
- [Java 21 suppression argument contract](<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Throwable.html#addSuppressed(java.lang.Throwable)>) and [OpenJDK 21 implementation](https://github.com/openjdk/jdk/blob/jdk-21%2B35/src/java.base/share/classes/java/lang/Throwable.java) — self-suppression is rejected even when suppression is disabled.
- [InterruptedException API, Java SE 21](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/InterruptedException.html)
