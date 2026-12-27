# Preserve dynamic context across execution boundaries

Use for ScopedValue, ThreadLocal, inherited state, request identity and async propagation.
Identify who is authoritative, when the context starts and ends, who reads it, and whether
absence, null and a previous binding are distinct.

## Choose the representation

| Existing use                                    | Action                                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Short synchronous chain                         | Prefer an explicit parameter                                                                            |
| One-way immutable context across indirect calls | Bind a private ScopedValue for the owned operation on a compatible JDK                                  |
| Mutable return channel                          | Return a result or use an explicitly owned accumulator                                                  |
| Per-thread cache                                | Measure retained size and peak thread cardinality. Never multiply scarce connections per virtual thread |
| Framework identity or transaction               | Preserve its supported transfer and restoration protocol. Never share a thread-confined session         |
| Existing platform worker ThreadLocal            | Restore the outer value or remove a fresh binding in finally, including exceptions                      |

Ban global inheritance changes to fix a single lost context. A binding does not freeze its referent.
Keep keys private and bound data minimal. An identifier in a binding alone establishes no authority.

## Bind and restore

Java 25 final API. Bind a validated immutable request ID at entry and fail explicitly on missing
context. The caller owns the supplied operation and its completion.

```java
import java.util.Objects;

final class RequestIdentity {
    private static final ScopedValue<String> ID = ScopedValue.newInstance();

    static String current() {
        return ID.orElseThrow(() -> new IllegalStateException("unbound request"));
    }

    static <T, X extends Throwable> T within(String id, ScopedValue.CallableOp<T, X> body)
            throws X {
        return ScopedValue.where(ID, Objects.requireNonNull(id)).call(body);
    }
}
```

On 21–24 require release-specific preview approval and signatures or use explicit input.
On 25 never pass null to orElse. A null binding can exist, so use isBound when distinguishing
absence matters. Do not expose the key as a public capability.

## Trace propagation and loss

- Bind **before** opening a structured scope. Fork under matching bindings. Children inherit
  captured bindings, including shared mutable referents. Scope use still requires its own preview
  decision. Never open in one context and fork after rebinding.
- A plain new thread, executor or deferred stage does not automatically inherit scoped bindings.
  Capture the intended immutable input at registration, rebind around actual execution and return
  the result handle to a designated observer. Bound queued closures and their retained context.
- Explicitly represent absence or guarantee a clean execution boundary. Skipping rebinding on
  a worker with another outer identity can leak that identity. Inline execution can mask a missing
  propagation step. Test on a reused worker and on the caller.
- Restore previous logging, tracing and security state even when a callback fails. For Spring
  dispatch and context wiring hand the execution boundary to `spring-boot`.

Verify nested A → B → A restoration, exceptional unwinding, deferred execution under C,
missing context and a second unrelated request on the same worker. Assert the observed identity
inside the task, the caller-visible failure and the post-task state.

Check [Java 25 ScopedValue](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/ScopedValue.html).
