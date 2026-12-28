# Locate the failing class, module or provider

## Establish identity before granting access

Record the first exception and cause, failing symbol and descriptor, caller and target
modules, defining loaders, layer and artifact origins. Check duplicate or shaded classes,
multi-release JAR selection, parent libraries and the actual launch mode. A file on disk
does not prove that its class was defined by the failing loader.

In a matching modular reproduction, set `mp` to the deployed module path, `module` to the
application module and `main` to its main class. Inspect each suspect JAR. Preserve actual
root modules and class path where applicable. The final command runs application code.

```sh
jar --describe-module --file "$jar"
java --module-path "$mp" --validate-modules
jdeps --module-path "$mp" --check "$module"
java --module-path "$mp" --show-module-resolution -m "$module/$main"
```

On a supported HotSpot reproduction add `-Xlog:class+load=info,class+unload=info`
before the main selector. Bound log volume. Match the failing type to its source and
loader using runtime class information or loader diagnostics. Graph validation alone
cannot prove that a dynamic call or provider works.

| Symptom                                   | Discriminate before changing anything                                                                                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ClassNotFoundException`                  | Check the lookup name, explicit or context loader, visible path and packaging.                                                                                                                                     |
| `NoClassDefFoundError`                    | Separate missing definitions from an earlier failed initialization. Find the first initializer exception and retry with a fresh class definition.                                                                  |
| `NoSuchMethodError` or `NoSuchFieldError` | Compare deployed caller constant-pool descriptors with the loaded target. Resolve binary skew, including container-provided dependencies.                                                                          |
| Same-named type fails a cast              | Compare defining loaders and module layers. Establish one owner of shared API types.                                                                                                                               |
| Resolution or layer creation fails        | Identify overlapping packages, conflicting readable exports or duplicate module names. Remove duplicates, relocate or consolidate packages. Check class path versus module path before diagnosing a split package. |
| `IllegalAccessError`                      | Verify readability and public type/member access, including package exports. Inspect the actual caller before adding any edge.                                                                                     |
| `InaccessibleObjectException`             | Identify the member and reflecting module. Prefer a supported API or library upgrade. Deep reflection may require a qualified open.                                                                                |

## Minimum permission

Prefer an owned descriptor change. For example, grant `exports com.acme.api to client.app;`
for ordinary public API access or `opens com.acme.model to mapper.core;` for required deep
reflection. Verify the actual module names. Check `requires` separately.

For an unavoidable temporary launch exception name the precise owner, package and consumer,
for example `--add-opens app.core/com.acme.model=mapper.core`. Use `--add-exports` only for
a demonstrated export problem, including compilation if applicable. Record the owning
dependency, removal condition and retest without the exception. `ALL-UNNAMED` grants access
to every unnamed module. ONLY IF the caller must remain on the class path, no narrower
supported remedy works and the exposure is accepted, limit that exception to one package.
NEVER open unrelated packages. Verify the intended access succeeds and an unrelated
consumer remains denied.

## Missing service

Check the consumer's `uses` and readable service API, the provider's `provides … with …`,
and the provider module's presence and resolution. For classpath providers inspect
`META-INF/services/<binary-service-name>` after shading. Trace the loader or layer used by
the lookup. Iterate the service and instantiate the expected provider in the shipped image.
Check zero, duplicate, wrong-provider and initialization failures separately. Do not export
a private provider implementation just to satisfy discovery.

## Reload or Metaspace growth

1. Capture `jcmd "$pid" VM.classloader_stats` and, where available, `VM.classloaders`
   and `VM.metaspace` before and after equivalent deploy, unload and reclamation windows.
   Record loader generations, class counts, used and committed bytes, and unloading policy.
2. Separate expected warmup or generated classes in one live loader from successive obsolete
   loaders remaining reachable. Missing unload events alone cannot establish a leak.
3. Seek a path from a longer-lived root through a parent static cache, registered driver,
   agent, thread context loader or pooled thread's `ThreadLocal` value. A static cycle
   entirely inside an unreachable loader is insufficient. Use an authorized existing
   retention analysis or apply the memory and GC guide `references/memory-gc.md` when the path is unknown.
4. Remove the demonstrated reference at owner teardown, restore context in cleanup and
   stop owned work before release. Repeat cycles and verify provider behavior and loader
   reclamation. Raising the Metaspace cap does not establish a repair.

Check the [module graph](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/module/Configuration.html),
[provider rules](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/ServiceLoader.html)
and [launcher options](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html).
