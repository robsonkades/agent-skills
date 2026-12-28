# Construction and instance lifetime

Read when selecting a constructor, factory, cached instance or static state. Inspect
required inputs, alternate construction paths, identity expectations, publication and
who releases anything acquired during creation.

| Evidence                                                   | Choose                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------- |
| Transparent value with one invariant                       | Record with a validating compact constructor              |
| Stable identity, mutable lifecycle or required inheritance | Small class with explicit construction                    |
| Two meanings for the same argument shape                   | Named factories with the unit or conversion in the name   |
| Creation may share an instance or choose an implementation | Factory documenting freshness, failure and ownership      |
| Independent optional settings with meaningful combinations | Compare named factories with a builder against real calls |

NEVER add a factory that just repeats the only public constructor without a consumer
benefit. A factory cannot enforce an invariant bypassed by the canonical constructor.
Check framework and reflective construction separately.

## Protect initialization

- Keep blocking I/O, listener registration, task submission and calls to overridable
  methods out of constructors. If acquisition is indispensable, use an owner that
  cleans up partial failure and publishes only fully initialized state.
- Reject global mutable registries as a substitute for lifetime management. A static
  instance is scoped to a defining class loader. Inspect circular initialization,
  cleanup on shutdown and retention after redeployment. Class initialization failure
  can leave the type unusable for subsequent accesses.
- Cache ONLY IF lifetime, cardinality, eviction, concurrency and identity semantics
  are explicit. Never use an unbounded map keyed by request input. Coordinate winner
  selection and return the winner. Keep map computations short, free of recursive
  updates and safe under the actual retry contract. Never synchronize on value-based
  objects.

## Verify

Test all creation paths, nulls, invalid combinations, partial failure and publication.
For shared instances, exercise concurrent access to the same key and eviction. Check
identity only where promised. Verify failed initialization leaves no registrations,
resources or partially initialized instances behind.
