# Prove the startup artifact is usable

## Choose one build path

Identify the production executable and exact release first. A HotSpot archive or AOT
cache supplements JVM execution. A GraalVM Native Image is a separately built executable.
Framework-generated AOT code alone establishes neither. Keep their artifacts distinct.

For training use an isolated, finite run with representative startup paths, inputs,
profiles, loader topology and required agents. Prevent external side effects. Verify the
intended initialization milestone and successful completion. A usage error, empty test
or killed training process cannot certify a cache. Record application and dependency
digests, paths and order, JDK build, CPU/OS, flags, agents and training inputs.
Invalidate and rebuild when those compatibility inputs change.

The following HotSpot examples assume a supported ordinary executable JAR and a clean
working directory. Substitute the actual launch shape and compatible options throughout.
Validate syntax on that release. Keep training flags out of the serving command.

## Dynamic AppCDS

```sh
java -XX:ArchiveClassesAtExit=app.jsa -jar app.jar
java -Xshare:on -XX:SharedArchiveFile=app.jsa -Xlog:cds,class+load=info -jar app.jar
```

Check the base archive, mapping of the requested top archive and representative
application classes loaded from shared objects. A shared JDK class alone proves little.
If rejected, compare the exact base image, class path order, changed JARs, agents,
archive paths and VM diagnostics. Check support in custom runtime images. Use strict
sharing in a controlled check. For a fallback policy also test `-Xshare:auto` without
the custom archive and confirm the intended behavior.

## HotSpot AOT cache

JDK 24 uses separate recording and assembly. Set the same application and relevant
class-loading options in both phases. Check assembly status and generated output.

```sh
java -XX:AOTMode=record -XX:AOTConfiguration=app.aotconfig -jar app.jar
java -XX:AOTMode=create -XX:AOTConfiguration=app.aotconfig -XX:AOTCache=app.aot -jar app.jar
```

JDK 25 adds this alternative for training and assembly. Allow room for the second VM.

```sh
java -XX:AOTCacheOutput=app.aot -jar app.jar
```

For a supported consumer use a strict isolated compatibility check. Use the target
build's logging tags (JDK 25 example below). Confirm the expected cache was loaded
and the application completed its startup contract.

```sh
java -XX:AOTMode=on -XX:AOTCache=app.aot -Xlog:aot -jar app.jar
```

A missing cache should fail the strict check. Automatic mode can start without using
the cache. Inspect logs, distinguish fallback from cache use and exercise the chosen
serving policy. Restore the prior matching cache and image or the supported uncached
launch on rejection. Delegate speed claims to the performance guide `references/performance.md` with matching inputs.

## GraalVM Native Image

1. Pin builder, target architecture, native toolchain, build inputs and metadata schema.
   Identify dynamic reflection members, ordered proxy interfaces, resources, bundles,
   serialization and JNI lookups. Check conditional registrations and build-time versus
   run-time class initialization. NEVER bake deployment secrets, host-specific state or
   open handles into an image. Prefer narrowly scoped runtime initialization if required.
2. Use existing maintained metadata first. For gaps, run the matching GraalVM tracing
   agent **on the JVM** across success, failure, optional configuration and plugin paths.
   Use a fresh directory for the first run. Review and merge only trusted observations.
   Example for GraalVM 25 with two application-specific input sets:

```sh
"$GRAALVM_HOME/bin/java" -agentlib:native-image-agent=config-output-dir=metadata -jar app.jar "$caseA"
"$GRAALVM_HOME/bin/java" -agentlib:native-image-agent=config-merge-dir=metadata -jar app.jar "$caseB"
"$GRAALVM_HOME/bin/native-image" --no-fallback --exact-reachability-metadata -H:ConfigurationFileDirectories=metadata -jar app.jar app-native
./app-native -XX:MissingRegistrationReportingMode=Exit "$caseA"
./app-native -XX:MissingRegistrationReportingMode=Exit "$caseB"
```

3. Test the actual native binary with an independent dynamic path and both traced cases.
   Compare expected values, provider identity, resource contents and native call results
   with the JVM contract. Capture missing registrations even inside broad catch handlers.
   If a case fails, identify the precise missing member, resource, proxy or initialization
   phase, amend versioned metadata or code, rebuild and rerun. Avoid universal reflection
   grants. A tracing run proves only exercised paths. Do not claim unseen coverage.
4. Record remaining dynamic limits, build time, target dependency and rollback artifact.
   A successful build cannot establish runtime compatibility or a performance win.

See the [JDK 24 launcher](https://docs.oracle.com/en/java/javase/24/docs/specs/man/java.html),
[JDK 25 launcher](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html),
[GraalVM 25 metadata](https://www.graalvm.org/jdk25/reference-manual/native-image/metadata/)
and [agent scope](https://www.graalvm.org/jdk25/reference-manual/native-image/metadata/AutomaticMetadataCollection/).
