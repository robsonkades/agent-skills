# Inheritance, delegation or closed dispatch

Read for a proposed superclass, subtype, delegation change or type-dispatch rewrite.
Inspect actual base-type consumers, overrides, permitted extensions and initialization
order. Identify which operations and variants change independently.

## Choose by the required contract

- Keep inheritance when callers need substitution and the base documents extension
  points, self-use, initialization and failure behavior. Verify that an override accepts
  all promised inputs and preserves state and resource ownership. Reuse of a helper
  alone cannot justify exposure as a subtype.
- Prefer a private collaborator when varying policies combine independently, an
  inherited operation must be disabled, or superclass changes alter unrelated behavior.
  A direct function or final field can suffice. BAN a parallel family of forwarding
  interfaces and implementation classes without distinct consumers.
- For closed data variants and changing operations use sealed types and exhaustive
  dispatch when supported. For externally supplied implementations keep the extension
  point open. Inspect non-sealed branches before assuming every leaf is covered.
- Check whether a superclass calls overrides during construction. A subclass can
  observe partially initialized fields. On 25 an early validation prologue cannot
  guarantee that the superclass avoids leaking the receiver.

## Preserve hidden dependencies

Delegation changes receiver identity, protected access, self-calls, synchronization
monitors, equality, serialization and possibly reflective type checks. Forwarding a
synchronized method to a delegate may lock a different object. Removing a public
supertype requires explicit migration of consumers that depended on it.

Run the same base-contract cases against each supported subtype or replacement.
Exercise callback ordering, rejected input and cleanup. For fee calculations compare
rounding each component with rounding the total. New combinations of policies require
their own expected outcomes. Never describe them as preserved behavior.
