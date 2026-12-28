# Behavior-preserving Java changes

Read before restructuring code. Identify the requested improvement and the observable
contract. Separate fixes that deliberately change behavior. Capture baseline failures
and run relevant tests before touching behavior-sensitive code.

## Select the smallest transformation

| Change                               | Preserve before editing                                                            | Distinguishing check                                                        |
| ------------------------------------ | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Extract, inline or move a method     | Evaluation count, left-to-right argument order, early exit and overload resolution | Use a changing or throwing accessor and inspect the first failure           |
| Reorder statements or split a loop   | Dependency order, partial progress, short-circuiting and resource lifetime         | Fail midway and compare every effect, including which elements were visited |
| Replace a conditional with patterns  | Null behavior, guards, supported extensions and deconstruction effects             | Exercise null, guard miss, new variant and throwing accessor                |
| Move a field or constructor step     | Initialization order, virtual dispatch, publication and aliasing                   | Construct through every subtype and observe callbacks                       |
| Change a signature or representation | Source callers, binaries, reflective names, serialization and key identity         | Compile old source, run old binaries and consume retained data              |
| Replace mutation with a snapshot     | Live views, nulls, order, memory cost, visibility and update atomicity             | Mutate aliases, check readers and compare representative allocations        |

Do not move a side-effecting expression into an argument that used to be conditional.
Do not turn a short-circuit result into eager evaluation or duplicate a remote call.
Preserve lock scope, thread affinity, transaction boundaries, emitted events and failure
order even if returned values match. Search strings, configuration and generated callers
before declaring a private symbol unused.

## Execute and verify

When coverage cannot detect the likely break, first apply the Characterization row
of `references/language.md`. Take one coherent step, compile, run the discriminating checks and inspect the
diff. If a new failure appears, isolate the step and correct it before continuing.
Keep unrelated baseline failures visible. Do not silently broaden a cleanup into
a migration. Deliver the changed behavior evidence, remaining risks and untested
consumers. Never commit merely to group transformations.
