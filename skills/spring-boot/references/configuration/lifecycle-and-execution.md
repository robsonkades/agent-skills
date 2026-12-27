# Own startup, execution and shutdown

## Startup or shutdown changes

- Classify work as required before serving, deferred with a degraded mode, or optional.
  Bound waits and retries. Do not announce readiness on submission of unfinished required work.
- `@PostConstruct` normally runs before proxy advice is available. Move a required
  transactional startup write to a managed collaborator called through its proxy.
  Verify failure leaves no partial state. Check runner order against readiness transitions.
- For partial acquisition failure, close what was already acquired. A failed factory can
  leave no registered bean for destruction. Check normal close, failed startup and interruption.
- Trace admission stop, dependent resource order, in-flight drain, cancellation and cleanup.
  HTTP drain does not stop scheduled work. Test queued work, the configured shutdown budget
  and effects that must survive abrupt termination.

## Executor or scheduler changes

Resolve `@EnableAsync`, the actual proxy crossing, qualifier, executor candidates,
`applicationTaskExecutor`, customizers, rejection policy and any decorator. Verify worker
identity and who observes failures. Do not infer transaction or credential propagation
from successful tracing.

- If virtual threads are enabled, verify that the selected executor actually uses them.
  Bound downstream use independently. Check daemon keep-alive for non-web applications.
- On Boot 4.1.1 a virtual-thread `SimpleAsyncTaskScheduler` can run fixed-delay jobs on
  one scheduler thread. Pool sizing there cannot isolate a slow job. If completion-to-next-start
  delay is required, keep `fixedDelay` and select an appropriate managed scheduler.
  Switching to fixed rate or dispatching the body asynchronously changes that guarantee.
- For a dedicated scheduler retain the intended lifecycle, thread naming, error handling
  and cancellation settings. Verify independent job progress, no forbidden self-overlap,
  delay from real completion, rejection under saturation and termination during work.

Check the [task execution contract](https://docs.spring.io/spring-boot/reference/features/task-execution-and-scheduling.html)
for the resolved release before setting pool or scheduler properties.
