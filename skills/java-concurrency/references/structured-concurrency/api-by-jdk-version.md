# Match the structured scope to the target JDK

Use before selecting, compiling, reviewing or migrating a scope. Inspect the actual compiler and
`--release`, preview policy, test JVMs, packaged runtime and library consumers. Require one
matching feature release with `--enable-preview` at compilation and every launch. A newer javac
with an older release flag cannot compile that older preview. A class using preview features
is tied to its release. A successful `java --enable-preview -version` proves no build settings.

## Select exactly one column

| Decision              | 21–24 previews                                       | 25 preview                                    | 26 preview                                          | 27 preview                                                                    |
| --------------------- | ---------------------------------------------------- | --------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------- |
| Create                | Constructor or ShutdownOnFailure / ShutdownOnSuccess | open with optional Joiner                     | open                                                | open, additional configuration overload                                       |
| All required          | join then throwIfFailed on ShutdownOnFailure         | default open                                  | default open                                        | default open                                                                  |
| All successful values | Inspect joined subtasks                              | allSuccessfulOrThrow gives Stream of subtasks | List of values                                      | List of values                                                                |
| First success         | ShutdownOnSuccess.result after join                  | anySuccessfulResultOrThrow                    | anySuccessfulOrThrow                                | anySuccessfulOrThrow, optional exception mapping                              |
| Wait and inspect all  | Base scope, retain handles                           | awaitAll, retain handles                      | awaitAll, retain handles                            | awaitAll removed. Use allUntil with a never-stop predicate and inspect states |
| All required failure  | Check throwIfFailed                                  | FailedException                               | FailedException                                     | ExecutionException by default                                                 |
| Deadline              | joinUntil with Instant, shut down on expiry          | Configuration.withTimeout                     | Configuration.withTimeout                           | Configuration.withTimeout                                                     |
| allUntil on timeout   | Unavailable API                                      | Scope TimeoutException                        | Returns subtask list                                | Returns subtask list                                                          |
| Custom joiner timeout | Unavailable API                                      | Scope throws                                  | onTimeout, then result if callback returns normally | timeout supplies the result or throws instead of result                       |

Do not mix `ShutdownOnFailure` with `open`, paste 25 stream operations onto a 26 list or
reuse a 25 catch block on 27. The configuration function changes to UnaryOperator in 26.
Custom callbacks receive `Subtask<? extends T>` in 25 and `Subtask<T>` in 26–27. Check the
additional exception type parameter on 27. For default 27 failure mapping, a timeout appears
as ExecutionException with CancelledByTimeoutException as cause. Custom policies can differ.

For 21–24 check the target's contained-thread permissions. Keep join and close on the owner.
For 25+ perform open, forks, single join and close on the owner. A scope timeout in 25+
starts at opening. Translate remaining time at that boundary. For 21–24 derive the wall-clock
join deadline from the remaining budget and account for clock adjustment. Do not restart a
full timeout after submitting work.

## Prove compatibility

Run the actual module compiler and tests with the project's flags. For an isolated Java 25 probe
that already has preview approval, use `javac --enable-preview --release 25` and
`java --enable-preview`. Check a failure, a timeout and a successful return. On 26–27 inspect
allUntil states even on normal return. UNAVAILABLE also occurs after early cancellation.
Use an explicit timeout signal if the distinction matters.

If preview is forbidden, use an owned final-API batch or sequential calls. If the release is
outside this matrix, consult its matching API and compile before emitting a preview solution.
Do not assume a future release retains these signatures.

Check the exact contracts for [21](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/StructuredTaskScope.html),
[25](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/concurrent/StructuredTaskScope.Joiner.html),
[26](https://docs.oracle.com/en/java/javase/26/docs/api/java.base/java/util/concurrent/StructuredTaskScope.Joiner.html)
and [27](https://docs.oracle.com/en/java/javase/27/docs/api/java.base/java/util/concurrent/StructuredTaskScope.Joiner.html).
