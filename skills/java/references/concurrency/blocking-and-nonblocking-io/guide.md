# Classify each blocking boundary

Use for blocking providers, event loops, asynchronous channels and suspected carrier retention.
Trace from entry to the actual read, write, completion callback and resource release. Record thread
kind, provider, buffer owner, timeout semantics and who can wake each blocked operation.

## Choose by observed path

| Operation                                    | Check before selecting execution                                                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Blocking JDK socket on a virtual thread      | Verify the provider's supported wait path and enclosing monitors, JNI, FFM or VM frames                          |
| File, DNS, TLS or third-party client         | Inspect implementation and wall time. Some paths retain carriers, some have compensation hooks                   |
| Selector or event-loop callback              | Limit work per turn. Never perform a blocking call, permit wait, caller-runs fallback or blocking rejection here |
| Completion API                               | Locate workers, hidden queues and callback dispatch. Confirm what a completed handle actually transfers          |
| Native call without cooperative cancellation | Isolate and bound concurrency. Establish an independent abort or report residual work                            |

A nonblocking method name cannot establish that its provider is nonblocking. A callback-only
provider can still offload onto a finite platform pool. For event loops, follow later stages,
error recovery and completion dispatch. After every handoff verify the thread at the **actual**
blocking call. Moving one source upstream cannot fix a second blocking callback on the loop.

## Protect buffers and completion

- Handle short reads and writes explicitly. For readiness paths return control on zero progress,
  retain the offset and subscribe to the needed readiness. Never spin or treat zero as EOF.
- Give each outstanding operation exclusive use of its buffer until the provider releases it.
  Account for pooled and direct bytes across pending writes, cancellations and completion callbacks.
  A completed write may report only a prefix. Define durability separately.
- With streaming HTTP responses, header or Future completion can precede body consumption.
  Close abandoned bodies and partial responses on success, failure and cancellation. A cancelled
  response alone cannot establish reusable capacity or absence of remote effects.
- For an AsynchronousFileChannel custom executor, honor its documented expectation of an
  unbounded work queue and no inline execution on the submitter. Enforce a finite application
  window **before** submitting I/O, including buffers and callback work. Never require a completion
  thread to wait for a permit it must release. Close channels before the owned executor.
- Check channel sharing before interrupt or close. Some operations invalidate the resource
  for concurrent users. Prefer a documented per-request abort for multiplexed transports.

## Verify

Force partial progress, late completion after abandonment, offload rejection, exhausted resources
and a provider that delays abort. Measure loop delay or ready backlog under fixed CPU and input.
Verify no blocking fallback ran inline, no buffer was reused early, every body was closed and no
pending operation lost its observer. Classify unmounting, compensated blocking and pinning separately.

See [AsynchronousFileChannel](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/nio/channels/AsynchronousFileChannel.html)
and [HTTP body ownership](https://docs.oracle.com/en/java/javase/25/docs/api/java.net.http/java/net/http/HttpResponse.BodyHandlers.html).
