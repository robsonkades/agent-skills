# Distinguish traps, retirement and OSR

## Collect a timeline

Identify the VM lifetime, phase, request mix, compiler and affected method descriptor.
Start with the existing compilation history and event coverage. For a supported JDK 25
HotSpot replay use the following commands independently as needed.

```bash
jfr print --json --events jdk.Deoptimization,jdk.Compilation,jdk.CompilationFailure "$recording"
java -Xlog:deoptimization=debug,jit+compilation=debug,dependencies=debug:stdout:uptime,tid,level,tags \
  -jar "$jar" "$@" >"$out/deopt.log" 2>&1
jcmd "$pid" Compiler.codelist
```

Check exact log selections and event coverage. If the tag is unavailable, use supported
JFR events or runtime XML records. In `LogCompilation` separate executed runtime
`uncommon_trap` records with thread/time/compilation context from compiler-time trap
descriptions inside a parse. Counting tags conflates planned guards with executions.

## Reconstruct each incident

1. Build a timeline of installed versions, entry kind, runtime traps, retirements,
   exclusions, failed compilations and successors. A trap inside an inlined callee
   can name a different method from the compiled root. Preserve both.
2. Group by site (method, descriptor, BCI and inline context), reason and action.
   Keep each compilation ID and time. Normalize by comparable exposure across windows
   and versions. Check continuing traffic and path coverage before calling silence recovery.
3. Distinguish guard failure from dependency invalidation. Record the requested action
   and verify the resulting state independently. An action such as `none` can still
   reconstruct a frame. A trap can rematerialize an eliminated object.
4. Require recurring failures at the same site under comparable demand and measured
   lost work before naming a costly storm. Distinguish repeated traps in one body
   from repeated invalidation and recompilation. A burst that converges needs no tuning.

| Observation                                 | Required discriminating check                                                                                              |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `made not entrant`                          | Find the preceding cause and successor. Lower-tier or OSR replacement can be ordinary promotion                            |
| `made zombie` on an older build             | Check legacy reclamation separately. HotSpot removed the zombie state in JDK 20                                            |
| `unstable_if`                               | Inspect branch BCI, input shift and successor, including whether both sides now execute                                    |
| `class_check` or bimorphic trap             | Inspect failing instruction, guards, inline tree and actual receivers. The reason cannot reconstruct the previous dispatch |
| Multiple invalidations around class loading | Confirm failed dependency, dependent compilation and class change. Timing alone cannot establish CHA                       |
| Relinking or agent activity                 | Inspect target changes or redefinition scope. A missing uncommon-trap event cannot exclude dependency invalidation         |
| Repeated retirement without successor       | Check coverage, failed tasks, exclusions, normal versus OSR versions and available lower-tier code                         |

For redefinition use supported `-Xlog:redefine+class+nmethod=debug` and affected code
identities. For class evolution correlate `-Xlog:class+load=info` with dependency records.
Bound volume. Do not assume a build's exact reason strings or trap counts apply elsewhere.

## Separate OSR from normal entry

Read `%` and `@ N` on a HotSpot OSR header, or `isOsr` and matching XML `osr_bci`.
Use these illustrative fragments only to distinguish the two BCIs.

```text
46  36 %  4  Batch::work @ 5 (29 bytes)
49  cid=36 osr level=4 trap_bci=8 osr_bci=5 unstable_if reinterpret
```

Here BCI 5 is the loop entry and BCI 8 is the trap site. Check the normal-entry
compilation independently. Values created before entry may already be live. A missing
allocation in the OSR graph proves nothing about their creation. Compare representative
short calls with long loops. Inspect exit traps, re-entry and backedge exposure.

## Verify recovery

If the evidence isolates a demand shift, test representative training or one targeted
branch/dispatch change. Preserve rare behavior and late-loading contracts. Never increase
trap limits, disable tiering or preload the classpath as an incident reflex. Repeat
the timeline under the original mix, check work per operation, latency and throughput,
and reject improvements explained by less traffic, missing events or disabled compilation.
