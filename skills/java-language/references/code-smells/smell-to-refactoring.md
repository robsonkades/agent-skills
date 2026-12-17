# Smell → refactoring

A routing table from a recorded finding to the [refactoring](../refactoring/guide.md) techniques that address
it, and — the part that matters — what decides between them when several apply. The
techniques are named here, never taught; their preconditions and mechanics live in
[refactoring](../refactoring/guide.md)'s catalogue files.

Two rules before using it. One structural cause usually surfaces as several smells, so
route the **cause** once rather than each symptom. And every row has an unwritten first
option: leave it alone. See the last section.

This table routes structural improvements. If the evidence instead shows an incorrect result,
lost update, null-contract violation or other behavior defect, identify the intended behavior and
its regression check first. Report the corrective change separately from any later refactoring;
do not preserve the bug as the target behavior or claim that moving code by itself repairs it.
The same investigation can support both findings without duplicating their severity.

| Smell                            | First move                                                   | If that is not enough                                                                                  | What decides                                                                                                                         |
| -------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Mysterious Name                  | Rename                                                       | Extract, then name the pieces                                                                          | Inspect responsibility and domain vocabulary; a rename still needs a check for reflective or external consumers                      |
| Long Method                      | Extract Method along abstraction levels                      | Split Phase; Decompose Conditional; Replace Conditional with Polymorphism                              | Shared locals block extraction → Split Phase. Length comes from type dispatch → polymorphism or sealed switch                        |
| Long Parameter List              | Identify co-travelling concepts and behavior flags           | Introduce Parameter Object; Preserve Whole Object; Remove Flag Argument; split responsibilities        | Group only a cohesive concept; `Replace Parameter with Query` is safe only when it does not introduce hidden I/O or ambient coupling |
| Large Class / God Object         | Extract Class per field cluster                              | Move Method toward the extracted data                                                                  | Cluster the fields by which methods use them; disjoint clusters are the seam                                                         |
| Duplicate Code                   | Extract Method                                               | Extract Class; Pull Up Method; Form a shared type                                                      | Same reason to change → merge. Same shape, different reasons → leave it ([DRY, KISS and YAGNI](../dry-kiss-yagni/guide.md))          |
| Primitive Obsession              | Replace Primitive with Object (record + compact constructor) | Replace Type Code (enum or sealed)                                                                     | Does the primitive carry a rule, a closed set, or demonstrated cross-concept confusion risk?                                         |
| Data Clumps                      | Introduce Parameter Object                                   | Extract Class if the group grows behaviour                                                             | Repeated co-travel plus a shared invariant or confusion risk; signature breakage alone proves nothing                                |
| Temporary Field                  | Extract Method (demote to locals)                            | Introduce Parameter Object for the in-flight state                                                     | Does the state span one call flow (locals) or several (a carrier type)?                                                              |
| Mutable Data                     | Encapsulate Variable                                         | Encapsulate Collection; Split Variable; Replace Derived Variable with Query; Change Reference to Value | Scope first, then immutability — one access point is the precondition for all of the others                                          |
| Global Data                      | Encapsulate Variable                                         | Narrow the scope, or inject                                                                            | Same: get one access point before arguing about lifetime                                                                             |
| Loops                            | Keep a cohesive loop; split independent computations only    | Convert the parts that read better as pipelines                                                        | Preserve dependencies, effect order and failure behavior; early exit, index use or a measured hot path may favour keeping the loop   |
| Boolean blindness                | Replace Type Code with an enum                               | Remove Flag Argument at the call sites                                                                 | Is the boolean a property (keep) or a behaviour switch (split)?                                                                      |
| Dead Code                        | Establish unreachability, then delete                        | Deprecate/migrate if externally observable                                                             | At every visibility, inspect reflective, serialized, native-image and framework entry points; text search alone is insufficient      |
| Comments as deodorant            | Rename or extract when code hides intent                     | Preserve the rationale/invariant and simplify around it                                                | Syntax paraphrase is noise; phase comments in dense algorithms and why-comments may be essential                                     |
| Speculative Generality           | Inline Class; Collapse Hierarchy                             | Delete unused parameters and hooks                                                                     | Is the seam load-bearing for tests or module boundaries? Then it stays                                                               |
| Lazy Element                     | Inline Function / Inline Class                               | Collapse Hierarchy                                                                                     | A thin wrapper carrying a rule or demonstrated concept distinction can be a fix                                                      |
| Feature Envy                     | Move Function                                                | Extract Function first, then move the envious part                                                     | Move only if the target should own it — a domain type gaining a rendering method is the worse trade                                  |
| Data Class                       | Move Function into it                                        | Encapsulate Collection; Replace Derived Variable with Query                                            | Misplaced behavior or bypassed invariants justify a finding; domain values, DTOs and projections may intentionally remain data       |
| Inappropriate Intimacy           | Move Function / Move Field                                   | Extract Class for the shared part; Hide Delegate                                                       | Which side has the data the behaviour reads?                                                                                         |
| Message Chains                   | Hide Delegate                                                | Move Function to where the chain ends                                                                  | Hiding each hop grows Middle Man; moving the behaviour does not                                                                      |
| Middle Man                       | Remove Middle Man                                            | Inline Function; Replace Superclass with Delegate                                                      | Forwarding is a lead; retain boundaries adding policy, translation, a narrower contract or substitution                              |
| Divergent Change                 | Extract Class along the axes of change                       | Move Function                                                                                          | Group by _reason to change_, taken from the commit history, not by type                                                              |
| Shotgun Surgery                  | Move Function / Move Field to gather the concept             | Combine Functions into Class; Inline Class                                                             | The inverse of Divergent Change: gather what scatters                                                                                |
| Repeated Switches                | Replace Conditional with Polymorphism                        | Sealed interface + exhaustive switch                                                                   | Variants added often → polymorphism. Operations added often → sealed switch                                                          |
| Refused Bequest                  | Push Down Method / Push Down Field                           | Replace Subclass with Delegate                                                                         | Is the hierarchy sound with the member moved, or wrong altogether?                                                                   |
| Alternative Classes, diff. iface | Change Function Declaration to align signatures              | Move Function; then Extract Superclass                                                                 | Only unify when the shared abstraction is real — otherwise the merge fits neither                                                    |
| Null-heavy API                   | Define what absence means                                    | `Optional` return, explicit result type, empty collection, or Special Case                             | Choose by cardinality and semantics; do not turn failure/unknown/not-authorized into one empty value                                 |
| Leaky abstraction                | Change Function Declaration                                  | Extract Class; Replace Query with Parameter                                                            | What is leaking — a type from a lower layer, or the caller's need to sequence calls?                                                 |

## Sequences that recur

These are conditional preparation sequences, not universal prerequisites. Inspect live inputs,
outputs, mutation, exception timing and side effects before recommending reordering or splitting:

```text
Split Variable ─────────► Extract Method          (when one local represents distinct concepts)
Slide Statements ───────► Extract Method          (only when dependencies/effects permit movement)
Split Phase ────────────► Extract Method ×2       (when everything shares locals)
Encapsulate Variable ───► Replace Derived Variable with Query
                       └► Encapsulate Collection
Extract Method ─────────► Move Function           (extract the envious part before moving it)
Extract shared body ────► Remove Flag Argument    (or the split duplicates it)
Rename fields to agree ─► Pull Up Method          (identical in effect, not just in text)
Change Function Declaration ─► Extract Superclass (align the signatures before unifying)
```

Ordinary extracted method parameters need not be final or effectively final. The restriction
applies when capturing enclosing locals in lambdas or inner classes; extraction instead needs
an explicit way to return values that the caller still needs after the extracted block.
See [JLS 21 §15.27.2](https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.27.2).

## When the answer is no refactoring

"No refactoring required" is a valid output when the candidate is falsified or no worthwhile
improvement is established. Record the reason and counter-evidence. Examples include:

- the code has low change pressure, low impact if wrong, no defect evidence and adequate tests;
  age alone is not innocence for security, concurrency, compatibility or data-integrity paths;
- the fix would trade a smell for indirection: a one-implementation interface, a parameter
  object that is a grab-bag, a special case that swallows a real failure;
- the abstraction is not yet earned — occurrence count alone establishes neither shared
  knowledge nor independence; merging on a guessed axis can cost more than duplication.

A supported finding remains a finding when its fix must be deferred. Rejecting an unsafe
refactoring, lacking migration budget for a published/serialized/persistence contract, or
waiting for scheduled feature work does not erase demonstrated harm. Keep evidence and impact
separate from the action decision: staged migration, defer with a revisit trigger, or an
explicitly accepted residual risk. Combine with feature work only when review, rollback and
behavior attribution remain manageable; the refactoring is not literally free.
