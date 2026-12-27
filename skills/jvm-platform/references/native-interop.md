# Prove the native call and its lifetime

## Choose the boundary

- For new C-compatible calls, prefer final FFM on JDK 22+ when the target, ABI, native
  library and deployment policy support it. JDK 21 preview code has a different contract.
  NEVER enable preview or upgrade the runtime implicitly.
- Retain JNI for a supported existing binding, a constrained baseline or required JVM
  integration without a suitable FFM equivalent. Require a concrete reason for new JNI.
  For C++ or inline-only functions verify exported symbols or use an owned C ABI shim.
- Record the exact module performing restricted operations. Check the actual JDK policy,
  including JDK 24+ JNI restrictions. Prefer `--enable-native-access=com.acme.binding` for
  the named module. A classpath grant to `ALL-UNNAMED` permits every classpath library.
  Require a justified and accepted scope. Do not silence warnings globally.
  On JDK 25 exercise the restricted call with `--illegal-native-access=deny` in isolation.
  Verify failure without the required grant and success with only the intended module
  enabled. Check any grant embedded in the executable JAR manifest.

## Classify failures before editing

| Failure                         | Check                                                                                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Library cannot load             | Validate OS, CPU, bitness, libc or CRT, dependency closure, loader search path, extraction permissions and effective file. Check the first loader error, including missing transitive libraries. |
| Symbol or native method missing | Inspect exports and calling convention, overloaded JNI names, registration, Java descriptor and the loaded library version.                                                                      |
| Native access denied or warned  | Identify initiating module, API and launcher. Separate policy from a missing symbol.                                                                                                             |
| Crash or corrupted values       | Compare the original signal and frame with ABI, argument widths, pointer validity, linkage, ownership and callback state. A frame alone cannot identify the corrupting write.                    |
| Native memory grows             | Account for allocated and released bytes by owner, retained requests, mappings, allocator reuse and outstanding callbacks. NMT cannot exclude library allocations.                               |

Use supported evidence for the actual platform. For example, on Linux with ELF files
inspect the target artifact without executing it. For a live attachable JVM confirm
the mapping separately. Resolve `library` to the exact binary.

```sh
readelf -h -d -Ws "$library"
javap -classpath "$jar" -p -s "$binding"
jcmd "$pid" VM.dynlibs
```

Validate ABI against the matching headers and build. Compare `sizeof`, alignment, field
offsets, padding, signedness, byte order, return layout and error convention with the
FFM descriptor or JNI declaration. C `long` and pointer widths can differ. Check native
linker canonical layouts where available. Reject guessed bounds or reinterpretation
without an allocation size and lifetime contract.

## Trace each resource through release

Record owner, permitted threads, allocator, consumers, last native access, completion
signal and matching deallocator for every pointer, buffer, handle, arena and callback.

1. For synchronous FFM work, close the confined arena on its owner thread after all uses.
   For cross-thread access use an appropriate shared lifetime with coordinated closure.
   A shared arena supplies no application synchronization. Automatic reclamation has no
   deterministic deadline. A global arena is inappropriate for bounded request ownership.
2. For asynchronous work retain the segment, arena, upcall stub and required library
   lifetime until native consumers have finished. Separate submission, cancellation
   acknowledgement and actual buffer release. NEVER close on timeout alone. Stop new
   submissions, unregister callbacks, drain in-flight calls and then free exactly once.
   Bound outstanding bytes. If completion is unknown, prevent reuse and report the gap.
3. Never let an exception escape an upcall. Translate failures according to the ABI.
   Closing an arena cannot revoke a pointer already retained by native code. For foreign
   allocations use the matching deallocator and avoid duplicate cleanup.
4. For JNI keep `JNIEnv*` thread-local. Attach native-created threads when needed and
   detach them before exit when owned. Scope local references, delete owned global
   references, pair array/string acquisitions with their appropriate releases on all
   paths, check pending exceptions and keep critical regions short and nonblocking.

## Verify on each shipped ABI

Compare known input and output against a trusted native fixture. Exercise empty and
boundary lengths, failure cleanup, delayed completion, cancellation racing completion
and callback shutdown in isolation. Verify no access after release and bounded outstanding
resources across repeats. Use `java -Xcheck:jni -jar "$jar"` for a compatible isolated
JNI run. It adds overhead and cannot certify pointer safety. Roll back the binding and
library together on ABI mismatches, leaks or invalid access.

Consult [Arena](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/foreign/Arena.html),
[Linker](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/foreign/Linker.html)
and [JNI](https://docs.oracle.com/en/java/javase/25/docs/specs/jni/index.html).
