# Resolve the compile target

Use for missing or conflicting release evidence, compilation, linkage, dependency or
generated-code failures. Trace the failing module and source set before proposing syntax.
Inspect wrapper provenance, scripts, plugins and hooks before running build tasks. Use
existing reports first. Even a diagnostic build can execute project code.

## Resolve in this order

1. Establish the supported target from the request, module contract and CI matrix.
   For multiple supported releases target the lowest required one for shared sources.
   Check versioned sources and tests separately.
2. Inspect actual compiler arguments for that invocation. Maven can inherit
   `maven.compiler.release` or plugin `<release>` from a parent or active profile.
   Inspect the effective POM for that module and execution. For Gradle inspect the
   applicable `JavaCompile` task, `options.release`, convention plugins, included builds,
   toolchain and per-task overrides. A version catalog alone cannot set the target.
3. Apply `--release` as the language, bytecode and platform API boundary. With only
   `source` and `target`, confirm available APIs against the supported JDK separately.
   Distinguish the wrapper launcher, daemon, compiler, test JVM and deployment runtime.
   NEVER use a Java 25 API solely because a Java 25 compiler builds a release-17 module.
4. If declarations conflict with execution, capture the effective flags and supported
   contract. Keep compatible work moving. Ask only if the unresolved choice changes
   correctness. NEVER silently reset the project's baseline or install a new JDK.

## Isolate failures

| Failure                                 | Check before editing                                                                                                                                                                    |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unsupported release or class version    | Actual compiler, failing class or JAR, bytecode level and JVM loading it                                                                                                                |
| Missing API or method                   | Compile vs runtime artifacts, scope and version selection. Use Maven dependency tree or Gradle dependency insight for the affected configuration.                                       |
| Missing generated member                | Generator inputs, processor path, explicit activation, generated source root and compile order. JDK 23+ no longer discovers and runs processors from the ordinary classpath by default. |
| Build passes but deployed startup fails | Inspect packaged bytes, provided dependencies and launch classpath before changing versions.                                                                                            |

Never add a dependency to hide missing generation, force an unrelated version or assume
a managed dependency is included. Preserve wrapper and dependency policy. For loader or
runtime compatibility analysis pass the actual artifacts and JVMs to the runtime and platform guide `references/platform.md`.
For a changed JIT decision pass the matching compilation records to the JIT and execution guide `references/execution.md`.

Rerun the affected task and a representative caller on the supported runtime. Separate
successful compilation from execution, resolved versions from declarations and fresh
tests from cached or skipped tasks.

[Maven target selection](https://maven.apache.org/guides/mini/guide-java-target.html)
· [Gradle toolchains](https://docs.gradle.org/current/userguide/toolchains.html)
· [javac](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javac.html)
