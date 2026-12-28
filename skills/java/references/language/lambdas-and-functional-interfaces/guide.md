# Captures and callback execution

Read for lambdas, method references, callback composition and functional interface
selection. Inspect the consuming API before changing syntax. Determine when arguments
are evaluated, how often the callback can run, on which thread and who observes failure.

## Inspect the conversion

- Prefer an existing JDK interface when it preserves the result, checked failures and
  meaning. Choose primitive specializations for primitive paths. Use a custom
  `@FunctionalInterface` ONLY IF the required contract cannot be expressed clearly
  by an existing type. Never introduce checked-exception wrappers merely to force a stream.
- `Consumer<String> submit = queue::offer` compiles while discarding rejection.
  Preserve the boolean and handle a full queue. Check overload resolution when choosing
  between `Runnable` and `Callable` or a void and value-producing callback.
- `receiver::run` evaluates and null-checks the receiver when the reference is created.
  `() -> receiver.run()` can defer failure. `() -> provider.get().run()` can repeat a
  lookup on every invocation. Preserve timing, count and receiver identity.
- Inspect captures of `this`, mutable collections, large graphs and borrowed closeables.
  An effectively final local does not freeze its referent. Avoid retaining an enclosing
  service for a long-lived callback. A lambda uses the enclosing `this` where an anonymous
  class may have used its own. Store the callback instance when deregistration requires it.
- Require pure retryable updates. Atomic update functions may run more than once.
  Never embed mandatory writes in optional, short-circuited or elidable callbacks.
  Do not infer request-context propagation from capture.
- A callback returning another stage may need composition. Observe the returned stage.
  Do not convert a failed operation into a successful empty result or discard a checked
  failure. Preserve interruption on translation.

## Verify

Force no invocation, repeated invocation, late execution after the outer method returns,
rejection and callback failure where permitted. Assert exact effects and the consumer's
result. For asynchronous use verify context, lifetime and cancellation. Measure retained
graphs and allocation before claiming a method reference or lambda is cheaper.
