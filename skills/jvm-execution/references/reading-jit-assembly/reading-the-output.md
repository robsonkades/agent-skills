# Reading a printed compilation

## AT&T versus Intel

| Aspect           | AT&T                                        | Intel — commonly requested with `PrintAssemblyOptions=intel` |
| ---------------- | ------------------------------------------- | ------------------------------------------------------------ |
| Operand order    | `src, dst`                                  | `dst, src`                                                   |
| Register prefix  | `%eax`, `%rsi`                              | `eax`, `rsi`                                                 |
| Immediate prefix | `$0x10`                                     | `0x10`                                                       |
| Memory operand   | `disp(base,index,scale)` — `(%rsi,%rax,4)`  | `[base+index*scale+disp]` — `[rsi+rax*4]`                    |
| Size suffix      | `b`/`w`/`l`/`q` when no register implies it | `BYTE PTR`, `DWORD PTR`                                      |
| Same instruction | `mov %esi,%eax`                             | `mov eax, esi`                                               |

```
AT&T                                Intel
cmp    %edx,%esi                    cmp    esi, edx
mov    %esi,%eax                    mov    eax, esi
vpaddd %ymm1,%ymm0,%ymm0            vpaddd ymm0, ymm0, ymm1
```

Generate comparable captures in one convention and record it. Backend/build defaults can
differ because OpenJDK supports a build-time default as well as runtime plugin options. JMH
requests Intel syntax when `intelSyntax=true`; otherwise it does not force that option.
Identify the form from `%`/`$`, brackets and operand order rather than assuming a default.

Addressing is `base + index*scale + displacement`, `scale` in {1,2,4,8} — usually the element
size, which is why `0x10(%rdx,%r8,4)` reads as `array[i]` for an `int[]` past the 16-byte
array header. Under `-XX:+UseCompactObjectHeaders` the same access is `0xc(%rdx,%r8,4)` and
the length load moves from `0xc(%rdx)` to `0x8(%rdx)` (both verified on 25.0.3): confirm
the flag before reading a displacement as "the header", and expect `long[]`/`double[]` data
to stay 8-byte aligned either way.

## Anatomy of one printed compilation (JDK 25 layout)

```
============================= C2-compiled nmethod ==============================
----------------------------------- Assembly -----------------------------------

Compiled method (c2) 69   23       4       JitLab::get (4 bytes)
 total in heap  [0x…,0x…] = 424
 main code      [0x…,0x…] = 144
 stub code      [0x…,0x…] = 24
 relocation     [0x…,0x…] = 24
 nul chk table  [0x…,0x…] = 16
 scopes pcs     [0x…,0x…] = 96
 scopes data    [0x…,0x…] = 48

[Constant Pool (empty)]

[MachCode]
[Entry Point]                      ; instance methods only — receiver klass check, jne ic_miss
[Verified Entry Point]
  # {method} {0x…} 'get' '([II)I' in 'JitLab'
  # parm0:    rdx:rdx   = '[I'
  # parm1:    r8        = int
  #           [sp+0x30]  (sp of caller)
  …stack bang, push %rbp, sub $imm,%rsp, nmethod entry barrier…
  …body…
  …trap and safepoint stubs, {runtime_call Stub::method_entry_barrier}…
[Exception Handler]
[Deopt Handler Code]
[/MachCode]
```

The header line is the same as `PrintCompilation`'s: timestamp, compile id, attributes
(`%` OSR, `!` has exception handlers, `n` native, `s` synchronized), tier, method, bytecode
size. The size table is worth a glance — `nul chk table` contains implicit-exception mappings,
not proof that a particular load checks null; inspect its PC and dispatch target. `main code` is one size to compare when asking whether a change made
the method bigger. `[Code]` as a section name is the pre-JDK 13 format. The decoded body of
this method is in `pattern-catalogue.md`.

Things this shows that are easy to get wrong:

- **Argument registers.** `parm0`/`parm1` arrive in `rdx`/`r8` here — this is Windows. On
  Linux the same method receives `rsi`/`rdx`. HotSpot's Java-to-Java convention
  (`SharedRuntime::java_calling_convention`) draws on the platform's integer argument
  registers but is neither System V nor the Win64 ABI, and it differs between the two OSes.
  Read the `# parmN:` comments rather than memorising a mapping. Identify which side of an
  adapter the PC belongs to: a compiled call into an ordinary JNI native wrapper still uses
  the Java convention. Inside, the wrapper converts object references to JNI handles and
  prepares `JNIEnv*`, the receiver or declaring-class handle, and the declared arguments for
  the native function call. That outgoing call uses the platform C ABI: System V integer/pointer
  arguments in `rdi`, `rsi`, `rdx`, `rcx`, `r8`, `r9` (FP in `xmm0`–`xmm7`), or Win64
  integer/pointer arguments in `rcx`, `rdx`, `r8`, `r9`; JNI integer results use `rax`.
  Do not assign those registers to the Java arguments at wrapper entry, or treat a JNI
  object handle as the original oop. A runtime-blob or stub label alone does not select an
  ABI: follow the target and its adapter/generated-code source. The pinned
  `SharedRuntime::generate_native_wrapper` shows this Java-to-native boundary explicitly.
- **Address scope.** Instructions within one contiguous code range are normally decoded in
  address order, but the complete log interleaves compilations and stubs, and code-cache
  space can be reused. Duplicate addresses are therefore a capture-correlation hazard, not
  proof of fabrication. Anchor every excerpt to compile id and `[start,end)` range; follow a
  branch by its numeric target, which may land in a separately printed cold stub.
- **Compiler-evidence provenance.** When using inlining, elimination or IR records to explain
  an installed body, compile id alone is insufficient: C2 can retry within one task, and
  diagnostic `RepeatCompilation` adds passes that do not install code. Neither task success
  nor the last recorded pass establishes which earlier decisions describe the installed
  nmethod. Match the producing attempt and installation record to the listing's address range;
  if unresolved, keep that correlation inconclusive. [Compilation logs](../compilation-and-inlining-logs/guide.md) and
  [C2 graph](../c2-sea-of-nodes/guide.md) cover attempt boundaries; the listing still supports its own static reading.
- **Bytecode mapping.** `;*iaload {reexecute=0 rethrow=0 return_oop=0}` followed by
  `; - JitLab::get@2 (line 5)` associates the annotated PC/region with bytecode index 2;
  call-related metadata may follow the instruction it describes. Read the address association,
  not simply the next printed line. Multiple scope lines describe the inlined call chain.
  Scope/PC metadata helps locate source-associated regions without hsdis. Optimization can
  merge, move or remove operations; these mappings are not one instruction per source line.
- **Reserved registers.** In this C2/x86-64 compressed-oop capture, `%r15` carries the
  `JavaThread` and `%r12` is usable as the zero compressed-oop base. Both are configuration-
  specific HotSpot decisions, not ISA or C-ABI rules; confirm them before interpreting an
  operand such as `mov %r12d,0x14(%rax)` as a zero store.

## Optimisation signals

| Signal                                                                             | Indicates                                                      | Example                    |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------- |
| Packed lane opcode over `ymm` in a loop                                            | 256-bit vector operation; ISA depends on opcode                | `vpaddd %ymm1,%ymm0,%ymm0` |
| Packed lane opcode over `xmm`                                                      | 128-bit vector operation; prefix alone is not decisive         | `paddd %xmm1,%xmm0`        |
| Packed lane opcode over `zmm`, often with mask registers                           | 512-bit EVEX operation; not proof the whole loop is vectorized | `vpaddd %zmm1,%zmm0,%zmm0` |
| Several accesses at fixed offsets before one loop branch                           | Loop unrolling — **not** vectorisation                         | see below                  |
| `mov $imm,%reg` then `ret`, with no matching logic                                 | Emitted constant return; folding needs source/bytecode context | `mov $0x4,%eax`            |
| `cmp`/`test` followed by `cmovCC` instead of `jCC`                                 | Branch replaced by a conditional move                          | `cmovl %edx,%eax`          |
| `cmp` + `jae` before a loop head, none inside                                      | Bounds check hoisted by predication / range check elimination  | —                          |
| Thread-relative load/test with `{poll}`                                            | Safepoint poll in this JDK/port                                | —                          |
| Stack/thread comparison with `{poll_return}`                                       | Return poll in this JDK/port                                   | —                          |
| No allocation sequence after confirming inlining and every path                    | Candidate eliminated allocation; corroborate with profile/IR   | —                          |
| `lock cmpxchg`                                                                     | A CAS: monitor fast path, inflated monitor, or `AtomicX`       | see `pattern-catalogue.md` |
| `call` inside a hot loop with a `{static_call}`/`{optimized virtual_call}` comment | Residual call path; another guarded path may have inlined      | —                          |

```
add    0x10(%rsi,%rdx,4),%ebx        ; iteration 1   — scalar, 8-way unrolled:
add    0x14(%rsi,%rdx,4),%ebx        ; iteration 2     this is what an int[] sum reduction
add    0x18(%rsi,%rdx,4),%ebx        ; iteration 3     compiled to on 25.0.3, not vpaddd
…
vpaddd (%rsi),%ymm0,%ymm0            ; a vectorised body looks like this instead
vpaddd 0x20(%rsi),%ymm0,%ymm0
```

`cmov` removes a control dependency but keeps a data dependency and may require both input
values. That can help an unpredictable cheap branch and hurt a predictable branch or a long
dependency chain. C2's choice depends on target, graph and heuristics such as
`ConditionalMoveLimit`; defaults and use of profile data are version-specific. The presence
of `cmov` proves only the emitted form. Use branch samples/counters and end-to-end timing to
judge it.

A constant return may come from literal source, javac constant-expression evaluation or JIT
optimization. Inspect the source/bytecode and relevant inlining/compiler evidence before
claiming a folding transformation; the final instruction sequence alone does not identify it.

A residual call is evidence about that path, not proof that the callee never inlined. C2 can
generate a predicted-receiver fast path and a distinct fallback. Follow the receiver guards,
scope/bytecode mappings and inlining log; use matching dynamic evidence before calling the
fallback hot merely because it is printed inside a loop's compiled region.

## Null checks: three cases, not two

```
Load of a field or array element
├── Is there a pointer check on the relevant dominating control-flow path?
│   └── yes → EXPLICIT check. The analysis did not eliminate it, or
│             ImplicitNullChecks is off, or the field offset is too large to
│             fall inside the protected page, or the use is one that needs a
│             branch anyway (monitorenter is verified to test explicitly).
└── no → does the load carry a "; implicit exception" comment?
    ├── yes → IMPLICIT check. The load runs, a null pointer faults on the
    │         protected low-address region (e.g. SIGSEGV on Unix, access violation
    │         on Windows), and HotSpot's platform fault handler looks
    │         the faulting PC up in the nmethod's implicit-exception table
    │         ("nul chk table" in the size header) and redirects to the
    │         configured exception/deoptimization continuation. Verify the target.
    │         Default in this capture: ImplicitNullChecks=true (pd diagnostic).
    └── no  → INCONCLUSIVE from absence alone. Check metadata visibility, the full
              listing and dominating checks. Elimination is supported only with
              evidence of non-nullity (e.g. allocation) or equivalent prior checking.
```

```
; explicit
0x...080:   test   %rsi,%rsi
0x...083:   je     0x00007f2a3c1050c0
0x...085:   mov    0x10(%rsi),%eax

; implicit — no test/je, but the comment gives it away
0x...090:   mov    0x10(%rsi),%eax   ; implicit exception: dispatches to 0x00007f2a3c1050f0

; no local check visible — elimination requires the surrounding proof
0x...0a0:   mov    0x10(%rax),%eax
```

Collapsing "no visible `cmp`" into "proved non-null" is the standard error. For references
coming from outside the method — parameters, fields of passed objects — the implicit path is
the common one. The comment is HotSpot's, printed from nmethod exception metadata, so it is
present in the abstract listing too.

A safepoint poll can combine thread-local polling state with a protected polling page:
[JDK 25 x86 C2 loop polls](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/cpu/x86/x86_64.ad)
still use that fault path, alongside polling-word tests and return-poll variants selected by
site, compiler and port; see `pattern-catalogue.md`. A managed implicit null check is one
intentional fault path, but not the only possible managed signal use: stack banging,
safepoints, unsafe/native access and collector mechanisms also require context. A SIGSEGV
inside compiled code is neither automatically benign nor automatically a VM defect; inspect
HotSpot's fatal-error classification, faulting PC and code-range annotations.

## Memory ordering is not a fence count

Distinguish GC barriers from Java synchronization ordering. Start with the source access mode
(plain, volatile, or the specific VarHandle operation), required happens-before relationship,
compiler and ISA. A plain read and a volatile read can both look like an ordinary load on one
target without having interchangeable Java contracts.

The pinned JDK 25 x86 C2 backend has empty encodings for acquire/release memory-barrier nodes;
its volatile barrier can emit a StoreLoad operation or be omitted when the backend's predicate
finds it unnecessary. The ordering constraint can matter to compilation even when it adds no
machine instruction. Inspect the full ordered path and target lowering, not only a local
`mfence`/`lock` count. Do not transfer an x86 observation to another ISA or infer thread safety
from identical emitted instructions.

For a request to remove `volatile`, weaken a VarHandle mode or prove publication, pass the source
accesses, synchronization edges and required outcomes to `java-concurrency` (Java Memory Model) or
`java-concurrency` (VarHandle). Establish the source-level proof first; assembly checks a
particular lowering, and dynamic tests have their own coverage limits. If those skills are
unavailable, retain the current synchronization contract and state the missing proof rather than
using a listing as permission to weaken it.

## From instruction to performance claim

Do not convert mnemonic counts into cycles. The same instruction changes cost with
microarchitecture, operands, dependency chain, cache/coherence state, branch history,
frequency and neighbouring instructions. A cold-path `lock cmpxchg` can be irrelevant while
a seemingly cheap load dominates through cache misses.

Use the steps needed for the performance claim, reusing adequate evidence. A static explanation
does not need a new profile or a source change:

1. Mark normal, uncommon and runtime paths in the control-flow graph.
2. Establish executed ranges with suitable dynamic evidence. PC sampling needs enough events
   for stable ranking; tracing, path counts or controlled timing may support regional claims.
   Keep their perturbation and attribution limits explicit.
3. Form one microarchitectural hypothesis—branch misses, cache misses, front-end pressure,
   serialization—and select supported counters for that CPU.
4. Check counter multiplexing, skid and virtualization restrictions; counters are evidence,
   not source-line truth.
5. If a change is justified, vary the intended factor and validate the relevant workload metrics
   and correctness contract. Retain an adequate existing design when the evidence supports it.

## Primary references

- [JDK 25 disassembler implementation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/compiler/disassembler.cpp)
- [JDK 25 nmethod comments and implicit-exception metadata](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/code/nmethod.cpp)
- [JDK 25 x86 assembler sources](https://github.com/openjdk/jdk/tree/jdk-25-ga/src/hotspot/cpu/x86)
- [JDK 25 x86 calling conventions and native wrappers](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/cpu/x86/sharedRuntime_x86_64.cpp) — `java_calling_convention`, `c_calling_convention` and argument conversion in `generate_native_wrapper`.
- [JNI 25 native method arguments](https://docs.oracle.com/en/java/javase/25/docs/specs/jni/design.html#native-method-arguments) — hidden interface pointer, receiver/class argument and object handles.
- [JDK 25 x86 C2 memory-barrier encodings](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/cpu/x86/x86_64.ad) — acquire/release empty encodings and conditional volatile barriers.
- [JDK 25 C2 predicted-call generation](https://github.com/openjdk/jdk/blob/jdk-25-ga/src/hotspot/share/opto/callGenerator.cpp) — separate receiver hit and miss paths.
- [JDK 25.0.3+9 C2 retries](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/opto/c2compiler.cpp) and [uninstalled diagnostic repetitions](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/hotspot/share/compiler/compileBroker.cpp) — one task/compile id need not identify one attempt.
- [JLS 25 happens-before contract](https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html#jls-17.4.5) — source-level synchronization semantics are not an opcode pattern.
- [JEP 312: Thread-Local Handshakes](https://openjdk.org/jeps/312)
- [JMH 1.37 perfasm implementation](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/profile/AbstractPerfAsmProfiler.java)
