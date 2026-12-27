# Package dependency decisions

Read for package cycles, class moves and disputed ownership. Identify the actual
edge, direction, consumer and operation that forces two areas to change together.
Distinguish source imports, bytecode references, runtime discovery and deployment
dependencies.

## Isolate the edge

1. Inspect public signatures, annotations, exceptions, factories and generated types.
   For compiled artifacts use the matching JDK's `jdeps -verbose:class -filter:none`
   with the actual class or module path. Account for unresolved dependencies and
   multi-release artifacts. Reflection and configuration require separate inspection.
2. For a cycle identify the smallest edge that can move without reversing ownership.
   Consider moving the operation to its actual owner, passing an existing value or
   narrowing a dependency before extracting an interface.
3. Inspect semantic changes before treating co-change as evidence. Exclude mass
   formatting, generated outputs and mechanical renames. Never prescribe a split
   from a metric, directory size or isolated historical commit.
4. Preserve package-private access, module exports, reflective opens, service entries,
   persisted type names and test visibility when moving code. BAN a miscellaneous
   shared package that only hides the original cycle.

Verify that the offending edge disappeared at the layer where it existed. Recompile
consumers, recheck the dependency path and exercise one affected runtime lookup.
If the decision is about aggregate ownership or framework composition, pass the
observed edge to the specialist and restrict the Java change to the justified boundary.
