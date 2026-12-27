# Build and prove a custom runtime

## Freeze inputs

Record the exact linker JDK distribution and build, compatible target modules, OS,
architecture, libc, application digest, resolved dependency versions and hashes, module
roots, providers, plugins and linker options. Use a clean output path. Do not mix the
host toolchain and target JMODs by accident. If the JDK has no JMODs, check whether
that distribution supports linking from its runtime image. Reject unsupported cross-target
assumptions. Test on the actual target platform.

## Determine the graph

1. Resolve the deployed layout first. Inspect the manifest, versioned entries and actual
   class/module path order. For nested archives analyze the real unpacked class roots
   and dependency JARs. A launcher JAR alone may hide the application.
2. For a classpath application set `deps` to the explicit, ordered dependency paths
   separated by `:` on POSIX or `;` on Windows. Omit `--class-path` if there are none.
   Set `release` to the runtime feature version and `JDK` to the matching full build.

```sh
"$JDK/bin/jdeps" --multi-release "$release" --class-path "$deps" --recursive --print-module-deps "$jar"
"$JDK/bin/jdeps" --multi-release "$release" --class-path "$deps" --jdk-internals "$jar"
```

3. Require successful analysis. Resolve missing classes and conflicting versions. NEVER
   discard unresolved dependencies just to obtain a module list. Static analysis misses
   dynamic lookups. Inventory providers, security algorithms, resources, reflection,
   native libraries, charsets, locales and required diagnostics from actual execution.
4. For named modules check descriptors, readable edges, split packages and provider
   modules. Automatic modules cannot be linked as explicit modular inputs. Keep them
   on a supported external path or supply a tested explicit descriptor. Do not turn
   every classpath dependency into a module to satisfy the linker.

## Link the chosen shape

For a classpath deployment keep the application and dependencies outside the runtime.
Set `roots` to the reviewed comma-separated JDK module roots. For a modular deployment
use an explicit module path and include the application and required provider modules.
The examples assume a JMOD-equipped JDK and POSIX path separators. Run one matching branch.

```sh
"$JDK/bin/jlink" --module-path "$JDK/jmods" --add-modules "$roots" --output "$image"
```

```sh
"$JDK/bin/jlink" --module-path "$JDK/jmods:$mp" --add-modules "$module,$provider" --output "$image"
```

Where service binding is intended, compare explicit provider roots with `--bind-services`.
Review the extra provider modules and their dependencies against footprint and policy.
A reachable service API does not guarantee its implementation is in the image.

## Verify the deliverable

```sh
"$image/bin/java" --version
"$image/bin/java" --list-modules
"$image/bin/java" --validate-modules
```

- Diff the sorted inventory against the required modules. Launch the real entrypoint
  using the image binary, for example `"$image/bin/java" -m "$module/$main"` or
  `"$image/bin/java" -cp "$jar:$deps" "$main"` with dependencies on POSIX. Preserve manifest launch behavior
  for `-jar`. Test the final container without an accidental system-JDK fallback.
- Exercise provider iteration and instantiation, TLS trust and handshake, native loading,
  locales, resources and dynamic paths actually used. In an isolated negative control,
  omit a required provider and confirm the check catches it. A working `--version` alone
  proves none of these. Keep required diagnostics available or document an external path.
- Repeat from frozen inputs in a clean build. Compare module inventory, launcher behavior
  and recorded outputs. Claim byte reproducibility only after comparing equivalent image
  contents. Record size and support costs. Rebuild on JDK security updates and regenerate
  dependent caches. Restore the prior complete artifact set on any failed contract.

See [jdeps](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jdeps.html)
and [jlink](https://docs.oracle.com/en/java/javase/25/docs/specs/man/jlink.html).
