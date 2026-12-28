# Prove the decision at one call site

## Locate the relevant tree

Require the deployed caller descriptor, invoke BCI, candidate target, representative
receiver mix and compiler identity. For a speed claim require samples or equivalent
execution evidence implicating this path. For a refusal explanation, keep the claim
limited to the observed compilation.

Use the capture procedure for a complete tree. A scoped replay on supporting HotSpot
builds can reduce noise. Set `caller` to the compiled root with full descriptor,
for example `'com.example.Cart::total(I)J'`. Check `java -XX:CompileCommand=help`.
Preserve the real launch flags and workload.

```bash
java -XX:+UnlockDiagnosticVMOptions \
  "-XX:CompileCommand=PrintCompilation,$caller" \
  "-XX:CompileCommand=PrintInlining,$caller" \
  -jar "$jar" "$@" >"$out/caller.log" 2>&1
jfr print --json --events jdk.Compilation,jdk.CompilerInlining "$recording"
```

Check option acceptance, actual matches and compilation headers. If the root is itself
inlined, capture its enclosing compilation. Match the entire nested path, BCI, receiver
branch, compiler, level, entry kind and attempt. Multiple inline events at one BCI can
describe alternatives. A branch can inline and retain a virtual fallback. Compare
the successor tree before carrying a C1 refusal forward to C2.

## Interpret the refusal on the target build

| Evidence                                                | Inspect                                                                                               | Eligible experiment if costly                                              |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| C1 `callee is too large`                                | Actual C1 limit and later high-tier decisions                                                         | Retain if the serving compilation already inlines                          |
| C2 `too big` or `hot method too big`                    | Callee bytecode length, effective `MaxInlineSize` / `FreqInlineSize`, frequency and policy exceptions | Extract genuinely rare work without changing exception order               |
| `already compiled into a big method` or `medium method` | Existing eligible compiled instruction size and `InlineSmallCode` policy                              | Inspect compiled footprint. Increasing a bytecode limit can miss this gate |
| Depth, recursion, node budget or huge-method exclusion  | Enclosing graph, actual refusal or eligibility record, effective limits                               | Simplify the measured chain or generated method                            |
| `virtual call` or `no static binding`                   | Resolution, available profile, guarded targets, remaining dispatch and tier                           | Isolate a stable hot site only if semantics and measurements justify it    |
| `inline (hot)`                                          | Which branch and attempt, actual execution frequency and residual calls                               | No further change from that string alone                                   |

Confirm strings on the observed compiler. Size checks are neither universal constants
nor sufficient conditions. A refusal attributed to the larger allowance alone cannot
prove hotness. A missing method header alone cannot prove a huge-method exclusion.

## Test dispatch instead of counting implementations

- Match receiver counts, sample coverage and overflow at this bytecode site. Inspect
  `TypeProfileWidth` and applicable major-receiver and bimorphic policies. Distinguish
  caller specialization from a shared helper profile. Three or more types warrant
  checking skew and guards. A dominant target may still inline.
- Separate a loaded hierarchy dependency (CHA) from a profiled receiver guard. Verify
  a failed dependency for an invalidation claim. Never infer CHA failure from traffic
  alone. **BAN** adding `final` or sealing a hierarchy to guarantee inlining.
- For `invokedynamic`, reflection or method handles isolate linkage, adapter, capture,
  boxing and target execution. Inspect direct, guarded and slow paths. Require measured
  repetition and cost before replacing a lambda, caching a lookup or altering dispatch.
  Preserve mutability, access, exception, initialization and class-loader contracts.

## Accept or reject

Change one site. Recheck the corresponding caller and BCI in the new artifact, same
receiver distribution including rare types, installed decision and residual fallback.
Check CPU, code growth, compilation time, allocation and service outcomes. Do not raise
global thresholds to fix one line. `compileonly`, `dontinline` and forced inline directives
perturb compilation. Use only for disposable controls and repeat without them.
