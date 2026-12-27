# Can this artifact run on this build?

## Pin the evidence

1. Read the effective Maven compiler/toolchains or Gradle toolchain and release settings,
   test launcher, CI image, runtime image and entrypoint. Include wrappers, argument files,
   `JDK_JAVA_OPTIONS`, `JAVA_TOOL_OPTIONS` and VM-specific injection. Inspect allowlisted
   settings privately. Record the layer supplying each conflicting option.
2. Prefer the serving process, preserved start log or exact image's `release` file.
   Use the named executable below only when a spare process fits the resource budget.
   Account for injected agents, initial heap and pre-touch. A probe with different options
   can establish binary identity but cannot establish live ergonomics.
3. For a GraalVM distribution, determine whether the service launches `java` or a built
   executable. For another VM such as OpenJ9, use its option and diagnostic contracts.
   Do not transfer HotSpot defaults or diagnostic commands based on the Java major.

```sh
"$JDK/bin/java" -XshowSettings:properties -version
"$JDK/bin/java" --list-modules
"$JDK/bin/java" -XX:+PrintFlagsFinal -version
```

The last command is for a HotSpot reproduction. Carry over the relevant effective options
when comparing runs. Compare `java.runtime.version`, VM name and version, vendor, home,
architecture, modules and flag origins. For a live JVM use the compatible `jcmd` identified
by the target, after checking access and command support.

```sh
jcmd "$pid" help
jcmd "$pid" VM.version
jcmd "$pid" VM.command_line
jcmd "$pid" VM.flags -all
```

## Reject unsupported fixes

| Signal                                            | Required decision                                                                                                                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unsupported class version                         | Inspect the selected class including versioned JAR entries. Align the runtime or rebuild all offending artifacts for the supported release. Changing a header byte is forbidden.                  |
| Preview class or API                              | Require matching release at compile, test and runtime with the relevant preview flags. Recompile or migrate preview code on release change. A newer JVM alone is insufficient.                    |
| Missing method despite a compatible class version | Check the actual dependency and platform API level. Use `javac --release` for the supported Java SE surface. Source/target alone do not constrain linked APIs or third-party dependencies.        |
| Unrecognized, obsolete or ignored flag            | Locate its owner, compare launch status, warnings and effective settings on both builds. Remove or replace with a supported mechanism. NEVER mask the failure with `IgnoreUnrecognizedVMOptions`. |
| PermGen advice on HotSpot 8+                      | Reject PermGen sizing. Investigate loader lifetime, Metaspace and compressed class space where enabled.                                                                                           |
| New `sun.misc.Unsafe` dependency                  | BAN unsupported memory access. Prefer VarHandle for Java data or supported FFM for native data. Identify the owning library and its compatible release before changing dependencies.              |
| Security Manager sandbox                          | Reject new reliance. JDK 24 permanently disabled it. Move trust boundaries to an appropriate process or OS isolation mechanism.                                                                   |
| `finalize()` cleanup                              | BAN finalizer-dependent correctness. Require explicit release and failure handling. On supporting builds, exercise cleanup with `--finalization=disabled` in isolation.                           |
| Reflective or native permission warning           | Identify the caller and operation. Enabling native access cannot repair JPMS reflection and opening a package cannot authorize native access.                                                     |

## Version-sensitive decisions

- FFM on JDK 21 is preview. Its final API starts in 22. JDK 24 aligned JNI and FFM
  native-access warnings. Verify the deployed policy instead of projecting warning or
  denial behavior onto another build.
- For HotSpot compact headers inspect `UseCompactObjectHeaders`, compressed class pointers,
  alignment, architecture and collector constraints. Upstream 24 requires
  `-XX:+UnlockExperimentalVMOptions` before `-XX:+UseCompactObjectHeaders`. In 25–26 the
  product option defaults off. In 27 it defaults on. Verify the effective value and
  vendor backports. NEVER predict object size or field offsets by
  subtracting a header delta. Verify the effective layout with a compatible tool when needed.
- For an upgrade, hold the artifact and launch configuration constant where compatible.
  Check exit status, rejected and ignored options, initialization, representative dynamic
  calls and clean stop. Separate compatibility from performance. Keep the prior matched
  image and configuration for rollback if any required path fails.

Use the matching release manuals. Relevant boundaries include
[JDK 24 changes](https://docs.oracle.com/en/java/javase/25/migrate/significant-changes-jdk-24.html),
[JDK 25 options](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html),
[JDK 27 options](https://docs.oracle.com/en/java/javase/27/docs/specs/man/java.html) and
[preview class versions](https://docs.oracle.com/javase/specs/jvms/se25/html/jvms-4.html#jvms-4.1).
