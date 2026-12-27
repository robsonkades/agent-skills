# Failure and cancellation

Read for catch blocks, error translation, expected rejections, cleanup, retries or partial
mutation. Trace each failure from its first possible instruction to the caller that can
recover, translate or terminate.

## Select the caller-visible outcome

- BAN exceptions as ordinary branch selection. Represent expected rejection, absence and
  partial progress as data when callers normally branch on them. A parse API throwing for
  invalid input may require a narrow catch at the conversion boundary.
- Reuse a specific JDK or existing exception when it conveys the right policy. Introduce
  a type ONLY IF a consumer needs a distinct handling decision or a published contract.
  Preserve checked failure requirements. Never introduce a hierarchy for symmetry.
- **FORBIDDEN** — empty or log-only catch blocks, `catch (Exception e)`, `catch (Throwable)`
  in application logic, broad runtime catches to return defaults, and parsing diagnostic
  text to decide recovery. Preserve an externally mandated terminal handler separately.
  Give optional failures a deliberate bounded outcome. Never continue as if required work
  succeeded.
- Translate once with the original cause, e.g. `throw new UncheckedIOException("read", e)`.
  Keep diagnostics bounded and safe. Log once at the owning boundary. Preserve suppressed
  cleanup failures and the distinction between failure and cancellation.
- Propagate `InterruptedException` where allowed. If translating, call
  `Thread.currentThread().interrupt()` and terminate that operation. Never retry cancellation.
  Inspect `ExecutionException` and `CompletionException` at the stage boundary before
  mapping. Avoid discarding which operation failed.

## Preserve failure atomicity

Validate first. Build replacement state privately and commit only when complete. Protect
a shared state transition as one operation. Never infer that a thrown exception, failed
close or timed-out remote call undid prior effects. If rollback is required, cover failure
of rollback itself. Keep unknown outcomes explicit for the operation owner.

Use try-with-resources for owned resources. Never return or replace the primary failure
from `finally`. When both body and close fail, check the primary cause and suppressed
failures. Reusing the same throwable can trigger self-suppression failure.

Exercise success, expected rejection, dependency failure, interruption and partial
mutation. Assert exception type, cause identity, retained state, emitted effects and
continuation or termination. Confirm handled failures never leak input or trigger an
unintended retry.
