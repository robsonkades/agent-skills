# Traversal and reductions

Read for loop conversions, collection transformations, collectors or lazy results.
Inspect source size, access cost, bounds, encounter order, duplicates, nulls, ownership,
required effects and consumer mutation.

| Requirement                                                          | Select                                                     |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| Stateless transform, filter or aggregate                             | Sequential pipeline if it exposes the result clearly       |
| Complex break, paired traversal, checked failures or ordered effects | Explicit loop with confined state                          |
| Primitive aggregation                                                | Primitive stream or loop with the required overflow policy |
| Unmodifiable materialized list on 16+                                | `Stream.toList()` if null and inference semantics fit      |
| Mutable output                                                       | `Collectors.toCollection(ArrayList::new)`                  |
| Unmodifiable list rejecting nulls                                    | `Collectors.toUnmodifiableList()`                          |
| Repeated traversal                                                   | Materialized result with an explicit ownership contract    |

## Block silent semantic changes

- NEVER rely on `peek`, `map` or `filter` for required effects. `count()` can elide
  stages over a sized source. Do not mutate the source during traversal. A terminal
  operation does not close the pipeline.
- Never assume `Collectors.toList()` guarantees mutability. Preserve the caller's
  actual contract. Test element nulls and generic assignment when switching factories.
  `findFirst()` cannot represent a selected null.
- For `toMap`, choose duplicate rejection or a specific merge rule. A null merge
  result removes the mapping. Do not rely on null mapped values. Supply a map factory
  for required iteration order. For grouping, aggregate downstream when only a count
  or total is needed. Avoid materializing lists just to reduce them.
- Use `collect` for mutable accumulation. BAN mutation of a `reduce` identity. Require
  associativity, correct identity and a compatible combiner. Include scale-sensitive
  decimal zeros, floating-point error and checked overflow in that proof. Intermediate
  rounding can invalidate regrouping.
- Do not use indexed traversal on arbitrary lists, repeated immutable concatenation,
  or materialize and restream without a demonstrated need. Preserve deliberate snapshots.
- For file-backed sources use try-with-resources around consumption. `flatMap` closes
  mapped streams it traverses. It cannot release independently opened outer sources
  or pre-opened inner streams skipped by short-circuiting.

## Verify

Test empty, single, duplicate, nullable and order-sensitive inputs as applicable.
Compare to the intended sequential result including effects and first failure.
Force early termination and check closure. Before changing parallelism, gatherers
or work bounds, apply the Parallel and bounded traversal row of `references/language.md`.
