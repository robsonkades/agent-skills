# Resource ownership on every exit

Read for open files, readers, cursors, stream views, wrappers or closeable return values.
Trace acquisition, last actual use and release for success, short-circuit, initialization
failure, use failure, cancellation and close failure.

## Establish one owner

- Use try-with-resources for owned lexical lifetimes. Never close a borrowed object
  without an explicit transfer. Document a returned resource's closing owner. Do not
  return a lazy view of an object closed on method exit.
- Prefer `Files.newBufferedWriter(path, charset)` with the agreed charset. For fallible
  decorators acquire each owned resource separately when double close is safe.
  `try (var raw = open(); var wrapped = wrap(raw))` closes the raw input even if
  wrapping fails. If release is not idempotent use explicit ownership transfer on
  success and cleanup on failure. Check wrapper behavior.
- `Files.lines`, `walk`, `find` and `list` return closeable streams. Keep the owning
  scope around terminal traversal, including `findFirst`. `BufferedReader.lines()` does
  not transfer reader ownership. An iterator or spliterator cannot discharge the
  source stream's closing obligation.

```java
// Java 17, imports java.nio.file.Files, Path, java.nio.charset.StandardCharsets,
// java.io.IOException and java.util.Optional
static Optional<String> firstLine(Path path) throws IOException {
    try (var reader = Files.newBufferedReader(path, StandardCharsets.UTF_8)) {
        return Optional.ofNullable(reader.readLine());
    }
}
```

- Close in reverse dependency order. Attempt every required release. If the body
  succeeds, close can still be the primary failure. A failed flush may leave partial
  effects. Preserve a prior failure and distinct suppressed failures. Never reuse
  the same throwable for body and close or let a return from `finally` hide failure.
- Narrow the exceptions declared by `close()`. Specify repeated close and post-close
  use. Avoid throwing `InterruptedException` from cleanup. Never rely on a finalizer,
  GC or a Cleaner deadline for required release.

## Verify

Use a recording or throwing closeable. Fail acquisition of the second resource, fail
the body and close together, fail only close and stop traversal after one element.
Assert release count, order, cause and suppression. Verify a borrowed resource remains
usable. Include asynchronous lifetime checks whenever a callback can outlive the scope.
