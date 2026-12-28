# Public Java APIs

Read when a caller gains, loses or changes a method, overload, constructor, exposure
or return type. Inspect a real consumer, the declared signature, generated members,
visibility, supported subclasses and clients that ship independently.

## Decide from caller behavior

- Name the result and failure the caller can act on. Distinguish `find` returning
  normal absence from a required lookup. Do not encode unsupported operations as empty,
  silent success or arbitrary defaults.
- Prefer the smallest usable surface. Keep helpers private, return accessible types and
  avoid exporting concrete collection implementations without a consumer requirement.
  Use a parameter object only for a cohesive invariant or demonstrated argument confusion.
  Replace unitless amounts and timeouts with explicit units or `Duration` where compatible.
- Specify mutability, encounter order, snapshot vs live access, accepted nulls and ownership.
  A stream needs a single traversal and a closing owner. A future must specify whether success
  means accepted, completed or durably recorded. Check synchronous and deferred failures.
- BAN overloads selected by incidental casts. Compile calls using `null`, literals, boxing,
  method references, lambdas and varargs as applicable. Adding `process(long)` beside
  `process(Integer)` can redirect recompiled `process(1)` through primitive widening.
- Avoid adding a default interface method unless its behavior is valid for every supported
  implementation. Check inherited defaults from sibling interfaces and external implementors.
  A new capability can be separate when existing implementations cannot provide it.

## Verify

Compile a normal caller and a misuse that should fail for the intended reason. Execute
representative calls and inspect which implementation runs, what remains open and what
the caller observes on failure. For published APIs include an unchanged binary client.
Document required preconditions, deliberate exceptions and migration paths on the public
surface. Never claim compatibility from a clean build alone.
