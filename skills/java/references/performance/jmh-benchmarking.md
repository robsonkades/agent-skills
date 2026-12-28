# Build or audit a JVM microbenchmark

## Lock the claim

Use JMH for local operations on a JVM. **BAN** handwritten `System.nanoTime()`
loops, IDE stopwatch results and single-shot timings as comparative microbenchmark
evidence. Use an external launch-to-ready experiment for process startup and a
representative service workload for p99, queueing, database or network claims.

Define one operation, result, correctness oracle, input and receiver distribution,
state ownership, setup boundary, concurrency, lifecycle, mode, unit and useful effect.
Record exact JDK, JMH version, compiler/processor, artifact revision and fork flags.
Inspect the project's existing build and launcher. Reuse its benchmark module.
If absent, use a separate harness with matching JMH core and annotation processor,
named packages and generated benchmark metadata. A successful compile alone is
insufficient. Never introduce benchmark dependencies into the service runtime.

## Construct equal work

- Test both implementations against the same oracle outside the timed region,
  including failure cases. Disclose excluded setup, conversion, copying and cleanup.
- Return the semantic result or consume independent results with an injected
  `Blackhole`. Verify side effects independently. Consumption alone cannot prevent
  constant folding, escape differences or measurement of the wrong boundary.
- Supply representative runtime data from `@State` and `@Setup`. Separate `@Param`
  trials do not simulate mixed traffic at one call site. Prepare a realistic sequence
  when order, skew, branches, locality or receiver diversity matters.
- Use `Scope.Thread` for per-worker state, `Scope.Benchmark` for one shared instance
  and `Scope.Group` for an asymmetric group. Inspect static and transitively shared
  data. Verify group counts, role rates, contention and bounded termination.
- Reset destructive inputs deliberately. Trial setup runs once per state per trial.
  Iteration setup can leave later invocations measuring exhausted work.
  Invocation setup can distort small timings. Measure reset separately or include
  it when the production operation pays for it.
- For asynchronous completion, await and observe the result within the intended
  boundary, track failures and bound outstanding work. Returning a future measures
  submission unless completion is established separately.

## Minimal controlled example

This fixture measures first mismatch on two reused arrays of equal length with
a differing final byte. It cannot establish a production winner. Put it in
`bench/Compare.java` under the harness source root. Check empty, equal, first
and last difference separately against an oracle before a decision run.

```java
package bench;

import java.util.Arrays;
import java.util.concurrent.TimeUnit;
import org.openjdk.jmh.annotations.*;

@State(Scope.Thread)
@BenchmarkMode(Mode.AverageTime)
@OutputTimeUnit(TimeUnit.NANOSECONDS)
public class Compare {
    @Param({"64", "4096"}) public int size;
    private byte[] left;
    private byte[] right;

    @Setup(Level.Trial)
    public void prepare() {
        left = new byte[size];
        right = left.clone();
        right[size - 1] = 1;
    }

    @Benchmark
    public int baseline() {
        for (int i = 0; i < left.length; i++) {
            if (left[i] != right[i]) return i;
        }
        return -1;
    }

    @Benchmark
    public int candidate() {
        return Arrays.mismatch(left, right);
    }
}
```

The loop is the algorithm. NEVER wrap an operation in a timing loop to amplify
the score. For real batches justify the denominator and normalize all metrics
consistently. A trial with mismatched lengths would change the example's contract.

## Discover, run and challenge

Set `jar` to the built standalone harness. For JMH 1.37 inspect discovery, then
run a pilot. Adapt the filter, trial counts and durations to the question. Use new
output names per run. Preserve full logs and the launcher's exit status.

```bash
java -jar "$jar" -l
java -jar "$jar" -lp
java -jar "$jar" '^bench\.Compare\.(baseline|candidate)$' -wi 5 -w 1s -i 5 -r 1s -f 3 -t 1 -foe true -rf json -rff scores.json
```

If allocation is the question and profiling is supported, run a separate diagnostic
trial with the same selection and record perturbation.

```bash
java -jar "$jar" '^bench\.Compare\.(baseline|candidate)$' -wi 5 -w 1s -i 5 -r 1s -f 3 -t 1 -foe true -prof gc -rf json -rff allocation.json
```

Check `gc.alloc.rate.norm` in B/op separately from allocation rate and GC time.
Verify units, operations per invocation and measurement windows. For other profilers
inspect `-lprof` only in a suitable test environment because discovery can probe
platform facilities. Match profiler library and JDK. Verify symbols and disassembly
coverage before interpreting `perfasm`. Recheck the unprofiled result.

| Reject or investigate                         | Required repair                                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------------------ |
| No generated harness or missing selected case | Verify annotation processing, listing, filters, parameters and completed results           |
| Unused output or implausibly flat cost        | Consume results, vary workload size, test a known slower control and inspect compiled code |
| `-f 0`, `@Fork(0)` or one lucky fork          | Use isolated JVM forks for comparison and retain each trajectory                           |
| Fixed warmup treated as proof                 | Check time, compiler, allocation and GC convergence. Report cold phases separately.        |
| Wrong state scope or contention               | Recreate actual sharing and verify each role performs useful work                          |
| Benchmark errors hidden by a successful exit  | Check logs and complete case coverage even with fail-fast enabled                          |
| Profiler reverses ranking                     | Quantify instrumentation effects and repeat without the profiler                           |
| JMH p99 presented as service p99              | Validate latency under the real arrival and dependency model                               |

## Accept only the measured scope

Check every requested method, parameter, mode, thread count, fork and iteration.
JMH 1.37 can continue after failures by default. Never average surviving cases into
a complete result. Preserve raw fork identity. Use enough independent forks and
repeated measurement iterations to reveal variance. Block or randomize comparison
order across fresh runs when drift matters. Report the treatment contrast and
uncertainty. Do not infer significance from overlapping marginal score errors.

State the cost per operation for the measured inputs and whether it clears the
predeclared threshold. Without production exposure and a matched service experiment,
limit the conclusion to the harness.

Use the [OpenJDK JMH samples](https://github.com/openjdk/jmh/tree/1.37/jmh-samples/src/main/java/org/openjdk/jmh/samples)
and [versioned runner defaults](https://github.com/openjdk/jmh/blob/1.37/jmh-core/src/main/java/org/openjdk/jmh/runner/Defaults.java)
for harness behavior.
