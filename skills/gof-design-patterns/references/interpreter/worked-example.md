# Verify the packaged Interpreter fixture

Use only when checking these folds. Inspect the [extractor](../../scripts/extract-probe.mjs),
[template](../../assets/InterpreterProbe.java.template) and Java blocks before running them.
The extractor expects exactly one block for each declaration prefix below. It writes
three sources into a new directory. It neither compiles nor executes them.

From the skill root, use Node.js 22.18+ and a JDK supporting `--release 21`.
Choose a new disposable path outside the project and agent configuration with an existing
parent. In PowerShell, stop at the first failure and never execute stale classes.

```powershell
$probeRoot = Join-Path ([IO.Path]::GetTempPath()) ("filter-" + [guid]::NewGuid())
node scripts/extract-probe.mjs $probeRoot
if ($LASTEXITCODE -ne 0) { throw 'Extraction failed' }
javac --release 21 -d "$probeRoot/classes" "$probeRoot/src/probe/Filter.java" "$probeRoot/src/probe/Operator.java" "$probeRoot/src/probe/InterpreterProbe.java"
if ($LASTEXITCODE -ne 0) { throw 'Compilation failed' }
java -Xmx128m -cp "$probeRoot/classes" probe.InterpreterProbe
if ($LASTEXITCODE -ne 0) { throw 'Checks failed' }
```

Require successful execution and the printed assertion count. Record actual runtime,
failed or skipped checks. Compilation targeting 21 alone does not establish execution on
a Java 21 runtime. No project upgrade is required.

The template checks depth and occurrence limits, permissions before reads, operand
validation, immutable literals, errors under negation and short-circuit order. Compare
direct and compiled evaluation on 200 generated trees across four boolean documents.
Only the fixture's checked boundary validates before compilation. Never reuse permission
results for another caller. Parser, SQL translation, concurrency and application behavior
remain outside these checks.

## Inputs to the extractor

```java
public sealed interface Filter permits Filter.And, Filter.Or, Filter.Not, Filter.Comparison {

    record And(Filter left, Filter right) implements Filter {
        public And { Objects.requireNonNull(left); Objects.requireNonNull(right); }
    }
    record Or(Filter left, Filter right) implements Filter {
        public Or { Objects.requireNonNull(left); Objects.requireNonNull(right); }
    }
    record Not(Filter inner) implements Filter {
        public Not { Objects.requireNonNull(inner); }
    }

    record Comparison(Field field, Operator operator, Value value) implements Filter {
        public Comparison {
            Objects.requireNonNull(field); Objects.requireNonNull(operator); Objects.requireNonNull(value);
        }
    }
}

public enum Operator { EQ, NEQ, GT, GTE, LT, LTE, CONTAINS }
```

```java
static void checkStructure(Filter root) {
    record Pending(Filter node, int depth) {}
    var pending = new ArrayDeque<Pending>();
    pending.push(new Pending(Objects.requireNonNull(root), 1));
    int nodes = 0;
    while (!pending.isEmpty()) {
        var next = pending.pop();
        if (next.depth() > 16 || ++nodes > 100) {
            throw new IllegalArgumentException("filter exceeds depth/node budget");
        }
        int depth = next.depth() + 1;
        switch (next.node()) {
            case Filter.And a -> {
                pending.push(new Pending(a.right(), depth));
                pending.push(new Pending(a.left(), depth));
            }
            case Filter.Or o -> {
                pending.push(new Pending(o.right(), depth));
                pending.push(new Pending(o.left(), depth));
            }
            case Filter.Not n -> pending.push(new Pending(n.inner(), depth));
            case Filter.Comparison c -> { }
        }
    }
}
```

```java
static boolean matches(Filter filter, Document doc) {
    return switch (filter) {
        case And a -> matches(a.left(), doc) && matches(a.right(), doc);
        case Or o -> matches(o.left(), doc) || matches(o.right(), doc);
        case Not n -> !matches(n.inner(), doc);
        case Comparison c -> compare(doc.valueOf(c.field()), c.operator(), c.value());
    };
}
```

```java
static List<Issue> validate(Filter filter, Set<Field> permitted) {
    return switch (filter) {
        case And a -> concat(validate(a.left(), permitted), validate(a.right(), permitted));
        case Or o -> concat(validate(o.left(), permitted), validate(o.right(), permitted));
        case Not n -> validate(n.inner(), permitted);
        case Comparison c -> {
            if (!permitted.contains(c.field())) {
                yield List.of(Issue.forbiddenField(c.field()));
            }
            var issues = new ArrayList<Issue>();
            if (!c.field().supports(c.operator())) {
                issues.add(Issue.badOperator(c.field(), c.operator()));
            } else if (!c.field().accepts(c.operator(), c.value())) {
                issues.add(Issue.typeMismatch(c.field(), c.operator(), c.value()));
            }
            yield issues;
        }
    };
}
```

```java
static Predicate<Document> compile(Filter filter) {
    return switch (filter) {
        case And a -> { var l = compile(a.left()); var r = compile(a.right());
                        yield d -> l.test(d) && r.test(d); }
        case Or o -> { var l = compile(o.left()); var r = compile(o.right());
                       yield d -> l.test(d) || r.test(d); }
        case Not n -> { var i = compile(n.inner()); yield d -> !i.test(d); }
        case Comparison c -> { var field = c.field(); var op = c.operator(); var v = c.value();
                               yield d -> compare(d.valueOf(field), op, v); }
    };
}
```
