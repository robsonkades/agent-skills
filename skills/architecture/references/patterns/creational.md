# Construction and ownership

Apply only the row matching the failing caller. Keep the current API when the proposed
replacement loses validation, identity, ownership, failure behavior or compatibility.

| Pressure                               | Plain Java first                                                | Allow extra machinery ONLY IF                                                               |
| -------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Inputs are ambiguous                   | Stronger parameter types, named factory, validating constructor | A Builder solves demonstrated staged input or complex optional combinations                 |
| One creation step varies               | Constructor argument, `Supplier<T>` or `Function<K,T>`          | A Factory Method is a required subtype hook in an existing creation contract                |
| Several products must agree            | Assemble one compatible set directly                            | Abstract Factory selects between current families and prevents a concrete mismatch          |
| A caller needs a variant of a value    | Share immutable data or construct the changed value             | Prototype semantics require copying runtime configuration with an explicit ownership policy |
| Several callers need the same instance | Construct once at the owner and inject it                       | Canonical identity and global access are both required within a proven scope                |

## Builder

**BAN** a fluent Builder for a simple value of up to four fields. A fifth field grants
no exemption from the necessity gate. If all inputs arrive together, enforce intrinsic
rules on every construction path. Favor a compact constructor on Java 16+.

```java
record ExportSpec(String format, int limit, boolean includeHeader) {
    ExportSpec {
        if (format == null || format.isBlank())
            throw new IllegalArgumentException("format must be nonblank");
        if (limit <= 0)
            throw new IllegalArgumentException("limit must be positive");
    }
}
```

For `new ExportSpec("csv", 100, true)`, test blank and null formats, zero and negative
limits, and both header values. Speculative future options buy no construction protocol.

- If input arrives incrementally, try local accumulation followed by one validating factory.
  Reject a mutable draft when a constructor suffices. For unavoidable staged assembly
  require mandatory data up front, group coupled changes and keep incomplete state private.
- Never expose invalid products, share a builder across requests or put the only value
  checks in `build()`. Reject conflicts before mutation and snapshot caller-owned data.
  Test missing input, failed reuse and caller mutation after completion.
- Use a representation Builder only when the same actual step sequence drives multiple
  outputs and a shared model plus renderers cannot meet the contract. Test abort cleanup
  and publication only on success. Reuse required generated builders at their boundary.

## Factory Method and Abstract Factory

- **FORBIDDEN** to add a factory interface just to wrap `new`. Keep a named static factory
  when its name distinguishes valid forms. For a small closed selector use a switch.
  Reject a growing `if/else` dispatcher mixing unrelated products or policies. Separate
  owners before considering a map. Reject duplicate registrations and unknown keys.
- Preserve argument, checked failure, freshness and close semantics when replacing a
  subtype hook with a function. Never call an overridable hook during construction.
  Verify invocation count, creation failure and release on downstream failure.
- **BAN** new Abstract Factory for one family, one product type or constants alone.
  Name two families, two related product roles and the actual consequence of crossing
  them. For example, a v1 decoder cannot read the header emitted by a v2 encoder.
  If independent injection is safe, stop. If a preassembled pair suffices, use it.
- A factory alone cannot stop callers mixing returned objects. Keep the pair inside
  one owner or enforce compatibility at assembly. Test all supported pairs, a crossed
  pair and an unsupported selector before effects. Never load a class from a request key.

## Prototype and copying

- **NEVER** introduce custom `Cloneable`, serialization round trips or a parallel copy
  hierarchy. Preserve required public clone behavior at an existing compatibility boundary.
- Decide per field what to share, copy, reset or regenerate. Implement a copy constructor,
  a named factory or an explicit record `withX` that reruns validation. Records and
  `List.copyOf` do not freeze mutable elements. Keep identity, comparison and ordering
  semantics. For cyclic graphs preserve aliases by object identity or reject the input.
- Test mutation in both directions, alias preservation and subtype fidelity where promised.
  A concurrent source needs a consistent snapshot. A new entity needs an explicit identity policy.

## Singleton

Ask “one per what?” Identify the owner, callers, initialization failure policy and close
boundary. Prefer a plain instance passed to constructors. A container scope cannot
guarantee uniqueness across processes.

- **BAN** new double-checked locking singletons, global mutable registries and test resets.
  Allow an enum constant only for a genuinely global, stateless role requiring canonical
  identity within one defining class loader. Never hide resources or per-request data there.
- For legacy static access, migrate consumers to explicit ownership. Keep a compatibility
  bridge only while external callers require it. Preserve initialization timing and retry
  policy. Publication alone cannot protect later mutation.
- Verify independent test instances, isolation across owners, failure on initialization
  and exactly-once cleanup of owned resources where applicable.
