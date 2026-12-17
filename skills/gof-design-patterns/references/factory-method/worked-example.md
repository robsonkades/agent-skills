# Worked example: an import pipeline whose subclasses only picked a parser

## Before

Partial Java 17 snippets: domain types, imports, repository wiring and parser implementations
are omitted. Assume eager parsing closes file resources before returning rows; parsers themselves
hold no closeable resources. A streaming or closeable parser needs explicit per-run cleanup,
including parse/save failure paths.

This refactor assumes inspection found all subclasses/callers application-controlled, no
supported overrides of `isValid` or `run`, and no external extension/binary contract. These are
preconditions, not conclusions from three example subclasses. If a plugin supplies validation,
another algorithm step or covariant results, retain those hooks or migrate them explicitly
before making the creator final.

```java
public abstract class ImportJob {

    public ImportResult run(Path file) {
        var parser = createParser();                 // the hook
        var rows = parser.parse(file);
        var valid = rows.stream().filter(this::isValid).toList();
        repository.saveAll(valid);
        return new ImportResult(rows.size(), valid.size());
    }

    protected abstract Parser createParser();
    protected boolean isValid(Row row) { return row.isComplete(); }
}

public final class CsvImportJob extends ImportJob {
    @Override protected Parser createParser() { return new CsvParser(';'); }
}
public final class XmlImportJob extends ImportJob {
    @Override protected Parser createParser() { return new XmlParser(); }
}
public final class FixedWidthImportJob extends ImportJob {
    @Override protected Parser createParser() { return new FixedWidthParser(LAYOUT); }
}
```

Three subclasses, three one-line overrides, and the hierarchy has to be extended to answer the
question "which parsers do we support?" — the answer is spread across three files and whatever
wiring picks the subclass.

There is real inherited behaviour here (`run`), so this is genuine GoF Factory Method, not a
misnamed `Supplier`. Here the observed cost is scattered format selection; under the stated
closed-extension assumptions, a provider registry makes that selection visible. A small existing
hierarchy can remain adequate when no coordination or maintenance problem warrants changing it.

## After — the per-run creation function is passed in

```java
public final class ImportJob {
    private final Supplier<? extends Parser> parsers;
    private final ImportRepository repository;

    public ImportJob(Supplier<? extends Parser> parsers, ImportRepository repository) {
        this.parsers = Objects.requireNonNull(parsers);
        this.repository = Objects.requireNonNull(repository);
    }

    public ImportResult run(Path file) {
        var parser = Objects.requireNonNull(parsers.get(), "parser supplier returned null");
        var rows = parser.parse(file);
        var valid = rows.stream().filter(Row::isComplete).toList();
        repository.saveAll(valid);
        return new ImportResult(rows.size(), valid.size());
    }
}
```

The selection-only subclasses are no longer needed. `ImportJob` is now `final` under the closed
extension assumptions above. The supplier runs once per invocation, preserving the original
creation frequency when wired to constructors. A supplier returning a shared parser changes
that lifetime and requires a separate justification.

## Selection moves to one visible place

```java
public enum SourceFormat { CSV, XML, FIXED_WIDTH }

@Configuration
class Parsers {
    @Bean
    Map<SourceFormat, Supplier<Parser>> parsers() {
        return Map.of(SourceFormat.CSV, () -> new CsvParser(';'),
                      SourceFormat.XML, XmlParser::new,
                      SourceFormat.FIXED_WIDTH, () -> new FixedWidthParser(LAYOUT));
    }
}
```

```java
if (format == null) throw new IllegalArgumentException("source format is required");
Supplier<Parser> selected = parsers.get(format);
if (selected == null) throw new UnsupportedSourceFormat(format, parsers.keySet());
var job = new ImportJob(selected, repository);
```

Every supported format is now readable in one place, and adding one is a map entry rather than a
class plus its wiring. The required-key check precedes lookup because the `Map.of` registry
need not accept a null query. Missing and unsupported formats follow explicit failure paths.

Share instances only when the parser and its collaborators support concurrent reuse and their
lifetime permits it. A supplier is a creation function replacing the GoF hook, not that
inheritance pattern. The Spring configuration is optional wiring and needs the project's
existing Spring dependencies; the map can be built directly without a framework.

## When creation transfers an owned resource

Keep the simpler supplier above for its stated resource-free contract. This separate Java 17
variant applies when the original API already exposes `IOException` and each successful
creation transfers one parser to the current run. A named functional interface preserves that
checked failure without forcing inheritance or converting it into an unchecked exception.
Reuse an existing provider with this contract when available.

Partial replacement members; imports and domain types remain omitted. `parse` materializes
rows that remain valid after parser closure, and `saveAll` completes its use synchronously.
The factory and repository parameters are required; the repository is borrowed.

```java
interface OwnedParser extends AutoCloseable {
    List<Row> parse(Path file) throws IOException;
    @Override void close() throws IOException;
}

@FunctionalInterface
interface ParserFactory {
    // On success, transfers a non-null parser for this run to the caller.
    // On failure, releases resources acquired internally before throwing.
    OwnedParser open() throws IOException;
}

static ImportResult runOwned(Path file, ParserFactory factory, ImportRepository repository)
        throws IOException {
    Objects.requireNonNull(factory, "parser factory");
    Objects.requireNonNull(repository, "repository");
    try (var parser = Objects.requireNonNull(factory.open(), "parser factory returned null")) {
        var rows = parser.parse(file);
        var valid = rows.stream().filter(Row::isComplete).toList();
        repository.saveAll(valid);
        return new ImportResult(rows.size(), valid.size());
    }
}
```

This calls the factory once and closes the returned parser after success, parse failure or save
failure. If `open` throws before returning, the caller has no parser to close; partial acquisition
cleanup belongs inside the factory. If processing and close both fail, try-with-resources keeps
the processing exception primary and suppresses the close failure; a close-only failure
propagates. See [JLS 17 try-with-resources](https://docs.oracle.com/javase/specs/jls/se17/html/jls-14.html#jls-14.20.3).
Closing the parser does not roll back `saveAll`; a failed close after saving is not evidence that
retrying the import is safe.

The decisive counterexample is a factory that returns an application-owned shared parser. It
does not satisfy this transfer contract: do not put that borrowed parser in this per-run
try-with-resources block. Keep cleanup with its owner, or obtain an explicit per-run lease.
For streaming rows, asynchronous saving or multiple acquired resources, pass the acquisition
path, aliases and last-use boundary to `java-language` (resource management) and obtain a cleanup protocol;
if unavailable, keep that lifecycle change conditional rather than copying this lexical scope.

Verify factory invocation count, null rejection before parsing, acquisition failure without
processing, and closure on parse/save failure. Include simultaneous processing/close failures
to check the primary exception, and a borrowed-product case to prevent accidental closure.

## Where the hook correctly stays

A framework may expose a required creation hook. This illustrative SPI invokes it after
construction; retain it when the published extension contract requires this shape:

```java
abstract class FrameworkImporter {
    public final ImportResult execute(Path file) {
        return createJob().run(file);
    }
    protected abstract ImportJob createJob();
}
```

Inspect actual registration/injection options before assuming the creator must be framework
constructed with no arguments. Spring's `AbstractRoutingDataSource.determineCurrentLookupKey()`
selects a lookup key, not a new product: it is a routing hook, not a creation-hook example.
See its [Spring 6.2.0 API contract](https://docs.spring.io/spring-framework/docs/6.2.0/javadoc-api/org/springframework/jdbc/datasource/lookup/AbstractRoutingDataSource.html);
verify the project's resolved version when applying the example.

## The trap this refactor also removed

The original had a latent version of the constructor defect:

```java
public abstract class ImportJob {
    private final Parser parser;
    protected ImportJob() { this.parser = createParser(); }   // would break CsvImportJob
    ...
}

public final class CsvImportJob extends ImportJob {
    private final char delimiter;
    public CsvImportJob(char delimiter) { this.delimiter = delimiter; }
    @Override protected Parser createParser() { return new CsvParser(delimiter); }  // NUL in super()
}
```

Had anyone moved `createParser()` into the constructor to "create it once", `delimiter` would
have been read before its initialiser ran, and every CSV import would have parsed on a NUL
separator. The refactored job stores its provider during construction and invokes it only in
`run`, avoiding this call into partially initialized subclass state. Invoking a provider in
the constructor would still require checking whether its dependencies are ready.

## Testing, before and after

```java
// before: a test subclass, coupled to protected members and to the hierarchy
class TestImportJob extends ImportJob {
    @Override protected Parser createParser() { return file -> List.of(new Row("a", "b")); }
}

// after: a lambda
var job = new ImportJob(() -> file -> List.of(new Row("a", "b")), repository);
```

The second version no longer depends on a protected creation override or on keeping `ImportJob`
subclassable. It still depends on the public constructor, provider contract and observable
behavior: changing those may require test updates. This benefit does not justify removing a
supported subclass extension point.

## What it cost

Under the inspected assumptions, no used behavior was lost. A format-specific `isValid`, another
algorithm hook or a public subclass contract would invalidate this replacement as written:
`Row::isComplete` does not preserve an override, and `final` prevents existing subclasses from
linking. Keep the supported hierarchy or provide an explicit compatible migration; a sealed set
also restricts open extension. Verify creation count, returned rows/results, save behavior and
creation/parse/save failures with the same consumer cases on both sides.
