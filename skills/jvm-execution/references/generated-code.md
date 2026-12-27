# Verify generated code and intrinsic lowering

## Capture the right body

Use assembly only when the question depends on emitted instructions or control flow.
For a speed claim first identify the hot region with execution samples. Pin JDK,
compiler, CPU/ISA, active features, GC, layout, workload, compiler flags and capture
tool. Check the actual variant on each relevant deployment architecture.

On a supported HotSpot replay set `caller` to the compiled root with exact descriptor,
for example `'com.example.Kernel::sum([I)J'`. Use a fresh protected output directory.

```bash
java -XX:+UnlockDiagnosticVMOptions -XX:+PrintIntrinsics \
  "-XX:CompileCommand=print,$caller" -jar "$jar" "$@" >"$out/code.log" 2>&1
```

Check the parsed match, compilation and decoder separately. A successful JVM launch
can still report failure to load hsdis. Raw hex and relocation annotations may locate
a stub or poll but cannot prove the absence of particular opcodes. Use a matching,
trusted decoder or existing decoded capture. Avoid global `PrintAssembly`. Never
force a method out of its caller and present the isolated body as normal execution.

1. Identify compiler, compilation ID, lifetime, normal/OSR entry and main code bounds.
   A callee may exist only inside the sampled caller. Check address reuse before
   mapping PCs, especially across recompilations.
2. Confirm instruction set, syntax and operand order. Follow branches through entry
   guards, pre/main/post loops, exception paths, runtime stubs and fallback targets.
   Map PC scopes to method, inline chain and BCI. Preserve full context.
3. Match the instruction and branch path to dynamic samples or equivalent evidence
   before claiming it executed materially. State coverage, lost samples and attribution
   uncertainty. A static listing can establish emitted form alone.

## Reject look-alikes

| Claim                | Require                                                                                      | Insufficient evidence                                                    |
| -------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Intrinsic used       | Matching compiler decision, lowered operation and relevant control path                      | Annotated method, enabled intrinsic or one accepted helper               |
| SIMD main loop       | Packed operation, actual lane width, loop induction, memory strides and executed trip counts | `v` prefix, `xmm`, scalar unrolling, vector API source or `UseSuperWord` |
| Bounds check hoisted | Match array length, index range, dominating precondition, loop versions and fallback         | A comparison near the loop head                                          |
| Call disappeared     | Map guarded and fallback paths to the actual inline tree                                     | No direct call in a cropped block                                        |
| Allocation removed   | Match allocation BCI and compiler evidence, inspect slow paths and measure allocation        | Missing TLAB sequence or no sampled allocations                          |
| Trap executed        | Correlated runtime event at the matching site                                                | Emitted uncommon-trap stub                                               |
| Lock eliminated      | Correlated compiler result and monitor site with unchanged semantics                         | No explicit fence or one missing lock instruction                        |

For a disputed C2 phase, inspect a matching graph before and after that phase when
available. Track control, data, memory, safepoint state and the relevant node uses.
Check retries, dead paths and the final emitted code. Use build-specific debug dumps
only when supported. A debug graph or different compilation cannot certify the
production body. Leave the phase unassigned if only the final instructions are known.

## Verify the effect

For SIMD separate dependence/alias legality, compiler recognition and profitability.
Check short inputs, lane boundaries, tails, overlap, exceptions, overflow, NaN, signed
zero, reduction order and fused arithmetic as relevant. Distinguish scalar fallback
from a vectorized path that rarely runs. Preserve the required numerical contract.

Only for a proven bottleneck compare one semantics-preserving loop or call change.
Repeat the scoped capture for the successor body and compare real size distributions
without diagnostics. Reject unsafe results, regressions on supported CPUs or gains
confined to an unrepresentative kernel. Never derive a speedup from lane count or
a cycle estimate from instruction count.
