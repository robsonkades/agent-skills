# Compatibility: binary, source, behavioural — and where refactoring stops

Three distinct contracts break independently:

- **Binary**: existing clients that linked successfully continue to link without recompilation.
- **Source**: existing client source still compiles against the new version.
- **Behavioural**: supported clients still observe the promised results and effects.
  Check both retained binaries and recompiled clients when both are supported.

A clean rebuild checks the source it compiles. It replaces old binaries without testing
whether they would still link. Identify separately deployed clients, plugins and other
artefacts you do not rebuild. During a rolling deployment, also check both directions
of compatibility for shared wire formats, topics, distributed caches and outboxes.

## What breaks what

Use the [API compatibility table](../api-design/compatibility.md) to classify each edit.
Check these cases during refactoring.

- Adding a variant can make a recompiled switch non-exhaustive when existing cases no longer
  cover the hierarchy; a supertype case or intentional fallback can already cover it.
  A Java 21+ stale exhaustive switch can throw `MatchException` for an unhandled new variant.
  Check the actual labels and supported evolution policy, not just the `sealed` modifier.
- Reordering same-typed parameters can silently reverse the operation. Widening one
  parameter can [change overload resolution](../api-design/compatibility.md#widening-a-parameter-can-break-callers-twice).
- Existing callers retain embedded compile-time constants. Check recompiled callers too.
  A new value can change behaviour or cause a duplicate switch label.

## Class ↔ record

Converting a class to a record requires checking every retained contract: records are final,
so supported subclasses cannot remain; constructor validation, mutability, equality/hash and
`toString` must match the old semantics. A label such as "value-based" is insufficient (array
components, for example, do not gain deep equality automatically). Preserve required accessors
through bridges where useful; `getX()`→`x()` alone is a breaking rename. Record reflection and
native serialization change too: deserialization invokes the canonical constructor.
An internal conversion still needs this evidence. At a published boundary, follow the actual
compatibility policy and stage any contract change; publication alone does not prove either
equivalence or a mandatory major-version change.

The reverse — record to class — requires explicitly retaining finality, component accessors,
constructor and equality behavior if those contracts must remain. A final class with final
fields can preserve those properties, but record reflection/serialization contracts still
change. Do not call every such conversion behaviorally equivalent or automatically unsafe.

## Where a refactoring must stop

Classify the symbol before the first step:

1. **Private / package-private / internal (non-exported package of a module):** usually the
   smallest static caller set. JPMS blocks ordinary external compile-time access to a package
   absent from `exports`, but `opens`, reflection, instrumentation, generated code,
   `--add-exports`, and split or legacy class paths remain explicit exceptions. Treat
   `module-info.java` as strong evidence, not permission to ignore runtime contracts.
2. **Public within a deployable you rebuild atomically:** if all consumers migrate together,
   update their source and verify dispatch and behaviour. Check whether any old binaries
   can still run against the new API before omitting separate linkage tests.
3. **Exported / published:** any row above marked "breaks" is no longer a refactoring —
   it is API evolution: introduce the new shape alongside, `@Deprecated(since = …)` the
   old, migrate, remove in a major release. The policy (semver, deprecation windows)
   is [API design](../api-design/guide.md)'s; the stop-line is this file's.
4. **Serialised, reflected, or wire-mapped:** frameworks reach names at runtime — JSON
   field names, JPA entity mappings, JPQL, discriminator values, reflective config, and
   anything already persisted in a cache or a queue in the old shape. A rename tool will
   not save you; search for the string form and treat the mapping boundary like a
   published API. Java-signature evolution from here is [API design](../api-design/guide.md)'s; a **wire or
   event** shape is not — that is distributed-systems (RPC and API contracts)' expand → migrate → contract,
   over a window equal to the data's retention rather than the deploy's length.

At a published boundary, compile representative old source against the new artifact, then run
old compiled clients without recompiling. Failure disproves compatibility; success covers only
the clients, paths and environments exercised, so combine it with API-diff tooling and the
declared compatibility policy.
