# Object boundaries and composition

Trace one real call through the proposed boundary. Compare the input, result, failure,
identity, authority and lifetime visible to the caller. Identify what would break if
the caller invoked the collaborator directly.

| Pressure                                         | Simpler choice                              | Allow the pattern ONLY IF                                                         |
| ------------------------------------------------ | ------------------------------------------- | --------------------------------------------------------------------------------- |
| Foreign contract leaks into callers              | Direct call or one conversion function      | Adapter can honor an existing incompatible contract                               |
| Several callers must coordinate a subsystem      | One method in the existing owner            | Facade removes repeated sequencing or establishes a narrower capability           |
| Independent roles multiply subclasses            | Inject a field or function                  | Bridge separates two independently changing dimensions with known legal pairs     |
| Extra behavior must compose                      | One explicit method or existing interceptor | Decorator preserves the contract and its order or independent use matters         |
| Same API must control access                     | Direct access at the owner                  | Proxy enforces required protection, laziness or lifecycle for every relevant call |
| Caller operates on both leaves and nested groups | Collection and loop                         | Composite needs genuine recursive operations with a common contract               |
| Repeated immutable state is costly               | Reuse values already owned                  | Flyweight has measured benefit and a bounded sharing policy                       |

## Adapter or Facade

- Ask who owns the client API. Translate an incompatible contract with an Adapter.
  For a single operation, try a method reference or lambda. For a subsystem sequence,
  use a Facade only if callers can shed real coordination or authority.
- **NEVER** invent a successful result, silently lose precision or promise atomicity
  the provider lacks. Map unknown values and failures explicitly. Preserve the diagnostic
  cause and redact sensitive details. Skip a record only when the contract permits loss
  or quarantine. An alert alone cannot authorize either.
- Reject a facade that merely forwards every operation, collects unrelated workflows
  or exposes mutable internals. If bypass must be impossible, enforce access at the
  actual boundary. A convenience method alone cannot restrict callers.
- Test a real translation or sequence through the caller. Include a missing capability,
  provider failure after partial work and cleanup of any acquired resource. Preserve
  a one-implementation port when it protects callers from a foreign API.

## Decorator or Proxy

Write the actual outer-to-inner order at the wiring site. For each layer, identify the
observable change if removed or reordered. A Decorator adds a responsibility. A Proxy
controls access. Apply both sets of checks when the roles coexist.

**FORBIDDEN** to deepen a chain that obscures its delegate, dispatch order, error source,
thread or transaction. Collapse inseparable layers or use existing configured interception.
Compare one successful call with one failing call through the whole stack.

| Risk                          | Required check                                                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Equality and identity         | Check reflexivity, symmetry in both directions, equal hash codes and lookup in a hash collection. Never blindly delegate `equals` to the target.    |
| Hidden failure                | Preserve the cause, original stack and primary exception through translation and cleanup. Verify which layer reports it.                            |
| Repeated effects              | Trace cache hits, misses and retry counts. Distinguish a logical call from each attempt. Use distinct event names if logging both.                  |
| Lost access checks            | Test denial and cache hits. Check self-invocation, leaked delegates, fluent returns and bypass through unwrapping.                                  |
| Thread or transaction changes | Identify thread, transaction and completion at entry, delegate and exit. Verify context propagation in the actual configuration, including failure. |
| Resource lifetime             | Name the owner. Test construction failure, concurrent first use, close without use, in-flight shutdown and borrowed targets.                        |

A filter or client builder does not prove tracing, pooling or ordering. Verify the
configured runtime. For a stage returned before work completes, observe failure and
release resources at actual completion. Never turn cancellation into success or a retry.
Expose remote failure and deadlines to affected callers before evaluating local wrappers.

## Bridge

List current abstraction variants down one axis and backend variants across the other.
Mark legal combinations, then compare a field or function with the extra interface.

- **BAN** a second hierarchy for one varying policy. Two adjectives in a class name
  supply no evidence of independence. If most combinations are illegal, encode the
  supported combinations directly.
- Verify a representative change on each axis independently. Reject an unsupported
  pair before effects. Check ownership during backend replacement and in-flight calls.
  If a backend cannot honor the operation, narrow the common contract.

## Composite

- Reject recursive node APIs for a flat collection. Expose child mutation only where
  legal. A leaf must satisfy every operation in its advertised contract.
- Define whether shared nodes count once per identity or once per path. For forbidden
  cycles use identity on the active path. A global visited set can suppress a valid
  second use. Keep parent links out of recursive equality, hashing and rendering.
- Bound depth and total work for untrusted input. Prefer an explicit stack for deep
  walks. Validate a move before detaching and specify what readers see during mutation.
- Test a leaf, empty group, shared child, cycle, excessive depth and failed mutation.
  Check overflow for numeric aggregation and hidden I/O during traversal.

## Flyweight

**STOP** without evidence of repeated retained data or expensive reconstruction.
Measure the original workload and subtract table, key and retained-entry costs from
the proposed savings. Compare CPU, contention and live memory under the same load.

- Share only stable intrinsic data. Keep per-use context out of pooled values.
  A hash alone cannot establish equality. Bound admission, key sizes and lifetime.
- Reject sharing when distinct identity, synchronization or mutation matters. Check
  equal values from different pools and behavior after eviction. Test collisions and
  the admission limit. Remove the pool if benefits disappear or its costs dominate.
