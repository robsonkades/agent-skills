# Locate the actual bytecode site

## Select the bytes

Require the deployed artifact, defining loader/module when ambiguous, selected class
entry and runtime feature version. Preserve the original. A rebuild is a separate
experiment. For transformed or generated classes identify the effective definition,
transformer stage and redefinition time. If only pre-transform bytes exist, restrict
the conclusion to those bytes.

For a multi-release JAR confirm the manifest, entries and effective selection. Set
`release` to the target runtime feature number and `owner` to the binary class name.
For nested archives, isolate the actual class or dependency. Quote class names with `$`.

```bash
jar tf "$jar"
javap --multi-release "$release" -classpath "$jar" -sysinfo -p -s -c -v "$owner"
javap -sysinfo -p -s -c -v "$classfile"
```

Use the relevant form. Check the path, digest, major/minor version and selected entry.
Verify the full owner, method name and descriptor including return type. Include synthetic
bridges and private helpers. A source line can map to multiple instructions and overloads.

## Trace the operation

1. Record instruction offset (BCI), opcode, symbolic owner, descriptor and branch targets.
   Use the constant pool and `BootstrapMethods`. For an inlined site preserve both
   the containing bytecode method and the compiled root.
2. Follow the data from producer through consumers, exceptional edges and back branches.
   Separate construction outside a loop from work repeated per iteration. For an OSR
   compilation identify live values at its actual entry.
3. Match the BCI in compiler records. Distinguish call BCI, callee allocation BCI,
   trap BCI and OSR entry BCI. Preserve the chain through bridges and adapters.

| Observation                                       | Next check                                                                                   | Forbidden conclusion                           |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `invokevirtual` or `invokeinterface`              | Resolved target, actual receiver profile, guards and fallback                                | Virtual dispatch survived                      |
| `invokestatic` or `invokespecial`                 | Matching inline verdict and remaining calls                                                  | Direct binding guarantees inlining             |
| `invokedynamic`                                   | Resolve bootstrap, arguments and capture descriptor. Separate linking from target invocation | Per-call bootstrap or lambda allocation        |
| `new`, array creation, `valueOf` or varargs array | Follow aliases and publication. Correlate with allocation and compiler evidence              | A heap allocation occurred on every execution  |
| `getstatic` and conditional branch                | Inspect initializer, `ConstantValue` and compiled path                                       | Every `static final` field was constant-folded |
| `monitorenter` or synchronized method             | Confirm monitor elimination or actual slow path separately                                   | Actual contention                              |

For a lambda, identify factory and functional call separately. Check whether the site is
a string concatenation, method reference or different bootstrap before assigning cost.
For reflection and method handles, distinguish member resolution, adaptation, boxing,
access checks and execution of the target. Require a hot execution window to pursue cost.

## Close the investigation

For a static question return artifact identity, descriptor, BCI and the disassembly
excerpt. If changing code, repeat disassembly against the new artifact, remap changed
BCIs, then verify runtime effects independently. Never optimize for instruction count.
Hand incompatible class files, linkage, verification or transformer failures to
the runtime and platform guide `references/platform.md` with the exact bytes and failing location.
