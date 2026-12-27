# Resource lifetime across tasks and pools

Read when a resource crosses a future, executor, task scope, pool or application shutdown.
Trace two separate events for every user of the resource. When does the caller observe
completion, and when does actual access stop?

## Decide ownership before scheduling

- BAN `try (var c = pool.get()) { return async(c); }` when the operation can still run
  after return. Prefer acquiring inside the actual task and releasing there. If a resource
  spans stages, keep the owner alive until every user finishes. Cover synchronous startup
  failure and executor rejection before any task runs.
- Never use cancellation of a returned future as proof of termination. A cancelled
  dependent `whenComplete` can skip its action. Cancelling the source can instead trigger
  cleanup too soon. Keep cleanup under the lifetime owner's control and observe its
  failures even when a caller has left.
- A borrowed connection must cover the cursor and transaction that use it. Complete or
  roll back an owned transaction before returning the connection. Respect external
  transaction ownership. Verify reset and eviction after failure. Bound acquisition
  time and waiting callers independently of the pool's connection cap.
- With an already authorized structured scope, nest the task scope inside the resource
  scope. Verify the release-specific join and close requirements. Cancellation remains
  cooperative. No deadline guarantees cleanup of an uninterruptible resource user.

## Keep acquisition inside the task

For an existing UTF-8 path API on Java 21, when I/O errors must complete the result
exceptionally, retain the path and use the shared executor. This assumes it reports
rejection. Rejection can occur synchronously before the task acquires anything.

```java
static CompletableFuture<Optional<String>> read(Path file, Executor executor) {
    Objects.requireNonNull(file, "file");
    Objects.requireNonNull(executor, "executor");
    return CompletableFuture.supplyAsync(() -> {
        try (var reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            return Optional.ofNullable(reader.readLine());
        } catch (IOException failure) {
            throw new CompletionException(failure);
        }
    }, executor);
}
```

Only EOF returns empty. A blank line is a present empty string. Cancellation can mask
a later failure from the waiting caller. If that failure must be observed, provide a
separate owner. The task never closes the shared executor.

## Drain explicitly

Only the executor owner initiates shutdown. Default `ExecutorService.close()` on 19+
can wait indefinitely for termination. For bounded shutdown stop admission, wait with
a deadline, request interruption on expiry, account for returned never-started tasks
and wait again. Cancel or otherwise settle their outstanding results. A caller-runs
task can be outside pool termination tracking. Include every resource user before
destroying the resource. Report any users still alive and the escalation owner.

## Verify

Hold a task inside the resource using a latch. Cancel its exposed future and assert
the resource remains valid until actual exit. Test rejected submission, cancellation
before start, close failure, ignored interruption, pool exhaustion and shutdown while
busy. Use bounded waits and guaranteed test release. Assert no borrowed handle,
permit or result is abandoned. Never label a long legitimate borrow a leak without
ownership evidence.
