# Justify a Java interface

Read before introducing, relocating or deleting a dependency abstraction.
Inspect the call site, implementation, change owner, module dependencies and the
specific test or extension point that needs isolation.

## Decide

- Prefer the concrete type for a stable local operation. Use a matching JDK type
  such as `Clock`, `LongSupplier` or `Function` when it expresses the full contract.
  BAN an interface per class, a wrapper around every constructor and a pass-through
  port that simply repeats a vendor API.
- Introduce a narrow caller-owned interface only for current substitution, stable
  separation from an external mechanism, a restricted capability or a demonstrated
  test that needs controlled failure. One production implementation can satisfy these
  conditions. Retain an intentional provider-owned SPI when it already fits.
- Name the caller's operation. Expose the required input, result, lifetime and
  failure policy. Never leak transport or persistence types into a supposedly
  independent caller through exceptions, annotations, generic bounds or factories.
- Supply the dependency at construction. Keep mechanism selection at the existing
  composition point. Do not introduce a container, service locator or global mutable
  test override. Route Boot configuration separately.

## Verify

Compile the policy without the mechanism where independence is claimed. Inspect
transitive readability and generated dependencies. Use a recording implementation to
force success, a meaningful failure and delayed completion or cleanup when applicable.
Exercise the concrete adapter separately. Confirm the new surface reduces an actual
dependency or enables the stated check. If removal is proposed, inspect published
consumers and runtime lookup before deleting the interface.
