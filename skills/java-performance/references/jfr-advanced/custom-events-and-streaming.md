# Custom events and consumers

## Custom event selection

Use a custom JFR event only when it supplies application semantics needed to correlate a
decision and when event frequency/payload/privacy can be bounded. Prefer existing built-in
events, metrics, traces, or logs when they already provide the relationship at lower cost.

| Need                                            | Design                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------ |
| duration of an application operation            | durational custom event with threshold and bounded fields                      |
| exact count/aggregate of a hot method in JDK 25 | evaluate JEP 520 method timing before source instrumentation                   |
| individual selected calls with stack            | narrow JEP 520/custom trace window; high perturbation review                   |
| relation between two custom event types         | custom metadata annotation marked `@Relational`                                |
| periodic application state                      | periodic event/hook or bounded scheduled emission; avoid per-request event     |
| unique request correlation                      | sampled/bounded token or trace join, not every raw trace/request ID by default |

## Correct relational metadata

`@Relational` targets annotation types, not event fields:

```java
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import jdk.jfr.Label;
import jdk.jfr.MetadataDefinition;
import jdk.jfr.Name;
import jdk.jfr.Relational;

@MetadataDefinition
@Relational
@Name("com.example.CorrelationId")
@Label("Correlation ID")
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.FIELD)
public @interface CorrelationId {}
```

Apply `@CorrelationId` to compatible fields on related events. Define value namespace,
collision/reuse, missing value, cardinality, privacy, and retention. Tools may use the metadata
to relate values; JFR does not enforce a foreign key or guarantee both events were recorded.

A custom annotation's `@Name` sets its recorded name; its Java class may have a different
name. In the inspected HotSpot 25 implementation, `field.getAnnotation(CorrelationId.class)`
matches the Java class name, so it returns `null` when that differs from the recorded name.
Do not read that as missing metadata. Inspect `field.getAnnotationElements()`, match
`AnnotationElement.getTypeName()` against `"com.example.CorrelationId"`, and inspect that
element's meta-annotations for `jdk.jfr.Relational`. This also supports readers without the
producer's annotation class. Keep class-based lookup when names match; verify both cases on
the target reader JDK. Test a missing marker separately from a named marker the class-based
lookup misses.

## Event schema

```java
import jdk.jfr.Category;
import jdk.jfr.DataAmount;
import jdk.jfr.Description;
import jdk.jfr.Event;
import jdk.jfr.Label;
import jdk.jfr.Name;
import jdk.jfr.StackTrace;

@Name("com.example.RequestOperation")
@Label("Request Operation")
@Description("Bounded application-operation outcome")
@Category({"Application", "Request"})
@StackTrace(false)
public final class RequestOperationEvent extends Event {
    @Label("Operation")
    String operation; // canonical route/enum; never a raw URI

    @Label("Outcome")
    String outcome; // bounded enum-like value

    @Label("Response Bytes")
    @DataAmount(DataAmount.BYTES)
    long responseBytes;
}
```

Use primitive/String/Class/Thread field types supported by the JFR API and content-type
annotations for units. Enum, array and other unsupported reference fields are silently omitted,
not serialized as objects. Encode an enum-like value as a bounded String/int code and assert
its descriptor and value in a recorded positive control. Avoid mutable objects, payloads,
exception messages, arbitrary headers, or `toString()` values. Event schema/name changes need
versioned reader tests; adding a field is usually more compatible than changing meaning/unit
under the same name.

## Hot-path emission

Duration-aware partial pattern for the schema above, which has no custom setting predicate:

```java
RequestOperationEvent event = new RequestOperationEvent();
boolean succeeded = false;
event.begin();
try {
    response = service.handle(request);
    succeeded = true;
} finally {
    event.end();
    if (event.shouldCommit()) {
        try {
            event.operation = canonicalOperation(request);
            event.outcome = succeeded ? "success" : "failure";
            event.responseBytes = succeeded ? boundedResponseSize(response) : 0;
            event.commit();
        } catch (RuntimeException telemetryFailure) {
            // Optional bounded, non-throwing telemetry-error accounting.
            // Preserve the operation's result or original exception.
        }
    }
}
```

Subtleties:

- `Event.isEnabled()` and `shouldCommit()` are instance methods. The latter includes duration
  threshold and custom settings and should be evaluated after timing.
- Defer expensive payload work until `shouldCommit()` only for fields not read by a custom
  setting predicate. Populate bounded filter inputs first; the measured operation itself
  cannot be skipped. Keep predicate evaluation inside the telemetry failure boundary when
  expected telemetry exceptions could otherwise replace the business result.
- A static `EventType` coarse guard can avoid allocation/preamble when disabled, but event
  registration and dynamic concurrent settings must be tested. It cannot know a duration
  threshold before execution.
- This is partial application code: initialize `response` before the try, and make the size
  helper handle the application's valid responses (including null if permitted). Failed calls
  record a bounded failure label and do not dereference an absent response. Expected telemetry
  failures must not replace the business exception; this is not a policy to suppress fatal VM errors.
- Multiple recordings use the most permissive active need for whether application event work
  may execute. Test enabling/disabling dynamically.

The [`Enabled` API](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/Enabled.html)
notes that the JIT may eliminate disabled-event allocation. Do not assume that optimization or
free payload work. Verify the relevant compiled path with JMH/assembly/allocation profiling if
that cost matters; do not replace evidence with fixed ns/cycle claims.

## `isEnabled` versus `shouldCommit`

| Check                   | Use                                                          | Does not prove                                      |
| ----------------------- | ------------------------------------------------------------ | --------------------------------------------------- |
| `EventType.isEnabled()` | coarse type-level active enablement before expensive prework | this instance exceeds threshold/filter              |
| `event.isEnabled()`     | instance type currently enabled                              | duration threshold satisfied                        |
| `event.shouldCommit()`  | enabled and duration/settings allow this instance            | callback/backend will process it or privacy is safe |

Settings can change during operation. Design fields so a late `shouldCommit` decision remains
valid and never let telemetry affect business correctness.

## Custom settings

Advanced events can define `@SettingDefinition` methods backed by `SettingControl`. This allows
custom filtering/combination across recordings, but parsing, `combine(Set<String>)`, dynamic
changes, thread safety, allocation, and failure semantics are part of the event API. Use only
when standard threshold/stack/period controls and bounded fields cannot express the decision.

- Populate fields used by the predicate before `shouldCommit()`, and keep those fields stable
  through `commit()`. For example, an operation-code filter cannot accept `"checkout"` if the
  code is assigned only inside `if (event.shouldCommit())` and is still null at the check.
- Keep predicates cheap, non-throwing and free of side effects. In the inspected HotSpot 25
  implementation, `commit()` calls `shouldCommit()` again; one successful precheck does not
  reserve an event or promise exactly one predicate call. Recheck implementation-sensitive
  assumptions on the target build.
- `combine` must preserve at least the events each active recording requests, such as a union
  of accepted codes rather than their intersection. It must not throw, return null or have side
  effects. Ignore invalid setting values rather than throwing from `combine`/`setValue`, and
  provide a valid initial `getValue()` before registration. Reject invalid user configuration
  separately when strict validation is required.

Test unset/matching/rejected filter fields, repeated predicate evaluation, multiple simultaneous
recording values and malformed strings. Bounded String/int codes avoid needing expensive or
sensitive payload construction just to evaluate a filter.

## Programmatic `Recording`

Lifecycle:

```java
try (Recording recording = new Recording()) {
    recording.setName("bounded-incident");
    recording.enable("com.example.RequestOperation")
        .withThreshold(Duration.ofMillis(5))
        .withoutStackTrace();
    recording.setMaxAge(Duration.ofMinutes(15));
    recording.setMaxSize(256L * 1024 * 1024);
    recording.setDestination(destination);
    recording.start();
    // externally bounded operation/window
    recording.stop();
}
```

Exact destination/dump/retention/disk behavior and when data becomes readable must be tested on
the target JDK. `maxAge`/`maxSize` are retention bounds, not guaranteed history; high event rate,
chunks, disk failure, process exit, and memory-only mode affect survivability.

Do not perform long blocking disk/network work in a request thread to dump a recording. Trigger
an owned bounded worker, deduplicate alerts, verify free space, and checksum/read the result.

## `RecordingStream`

Use for live local reactions/export when callback processing is bounded. This partial Java 17
example bounds the observation window but does not guarantee that the final events are consumed:

```java
try (RecordingStream stream = new RecordingStream()) {
    stream.setMaxAge(Duration.ofMinutes(1));
    stream.setMaxSize(64L * 1024 * 1024);
    stream.enable("com.example.RequestOperation")
        .withThreshold(Duration.ofMillis(5))
        .withoutStackTrace();
    stream.onEvent("com.example.RequestOperation", event -> {
        if (!handoff.offer(minimize(event))) {
            dropped.increment();
        }
    });
    stream.onError(error -> consumerErrors.increment());
    stream.startAsync();
    stream.awaitTermination(Duration.ofSeconds(30)); // bounded example window; then close
}
```

The callback example intentionally performs no network I/O. It requires imports, a bounded handoff
queue, counters and a minimizing function; interruption must propagate or restore interrupt status.
`minimize` copies only required values into an immutable application value. Event streams allow
object reuse by default; while reuse is enabled, do not retain the callback's `RecordedEvent`
after return. Alternatively set `setReuse(false)` before starting when retaining event objects
is necessary, with a bounded retention budget. Copying a small value also limits the retained
payload independently of that option.
Use a bounded queue; track oldest-event lag, drops, exceptions, memory, export retries, and
shutdown deadline.

Ordered event streams sort each batch by event **end time**, not start time. A later batch can
contain an event with an earlier end time; `onFlush` only marks the current batch's completion.
Do not finalize a time window or discard an apparently late event merely because a flush occurred.
For joins/windows, define the timestamp, correlation key, tie handling, allowed lateness and
bounded buffering/revision/drop policy. If exact completeness is required and lateness cannot
be bounded, prefer a bounded recording followed by offline analysis of the captured population;
sorting cannot recover lost, censored or uncommitted events. A count-only aggregation
may not need sorting (`setOrdered(false)`), provided no other handler depends on order. Neither
chronology nor matching timestamps establish causality between threads or event types.

`start()` blocks the caller while processing; that can be correct on a dedicated owned thread. Use
`startAsync()` when lifecycle code must continue. It returns `void`, not a future/thread;
retain the stream and coordinate its lifetime. Leaving a try-with-resources block immediately
after `startAsync()` closes the stream before a useful observation window.

Choose shutdown semantics explicitly:

- Java 20+: `stop()` stops a started recording stream and waits for recorded events to be
  consumed. Call it from the lifecycle controller, never an event/flush action: waiting on that
  action can block indefinitely. Then close to release resources.
- Verify completion separately when cancellation or failure occurs. In the inspected
  [HotSpot 25.0.3 implementation](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/jdk.jfr/share/classes/jdk/jfr/consumer/RecordingStream.java),
  `stop()` catches interruption and I/O exceptions in its stop/wait path and returns whether
  the underlying recording stopped. Interrupting the consumption wait can therefore return
  `true` with callbacks still pending and the interrupt flag cleared. Track controller
  cancellation explicitly; neither that boolean nor a cleared flag proves a complete tail.
  Use tested completion/count accounting under the shutdown deadline, or report incomplete
  coverage. Recheck this implementation-sensitive behavior on the target JDK.
- `close()` is abrupt; `awaitTermination(timeout)` merely limits waiting and does not initiate
  a drain. If a controller enforces a shutdown deadline by closing, report incomplete coverage.
- Java 17: do not generate a call to `stop()` or upgrade the application implicitly. If complete
  bounded capture is required, use `Recording.stop()` plus dump/offline reading, or a separately
  tested completion protocol. The live example above accepts an incomplete tail.
- Stream draining does not acknowledge an external queue or backend. Finish owned export work
  separately under its deadline and loss policy; slow/blocking callbacks can also delay `stop()`.

## Offline `RecordingFile`

Build readers from descriptors:

```java
try (RecordingFile file = new RecordingFile(path)) {
    while (file.hasMoreEvents()) {
        RecordedEvent event = file.readEvent();
        EventType type = event.getEventType();
        if (!supportedSchemas.contains(type.getName())) {
            continue; // or fail under a strict contract
        }
        ValueDescriptor field = type.getField("operation");
        if (field == null) {
            throw new IllegalArgumentException("incompatible event schema");
        }
        // typed access under the selected schema adapter
    }
}
```

Handle null stack/thread, truncation, experimental/unknown fields, renamed event versions, and
custom event absence. Validate complete/readable files before processing and preserve raw
recordings.

The name allowlist and field-presence check above only identify candidates. Validate the chosen
adapter against each encountered event type's field types and unit annotations, even if its name
was already seen. See [same-name event types](event-catalogue.md#same-name-event-types) before
caching schemas or combining values across registrations.

`RecordingFile.readEvent()` advances through the file; do not assume a global chronological
order. If analysis requires ordering, select start/end time and a suitable tie policy explicitly,
then sort the needed values within a size budget or use an external sort. `readAllEvents` retains
all events and is intended for small/simple cases, not large incident recordings. Pure counts or
other order-independent aggregates can use the sequential reader without sorting.

## MXBean and remote control

`FlightRecorderMXBean` provides remote management but expands the security and failure surface:
authentication/authorization, TLS, network exposure, recording ownership conflicts, stale
clients, payload size, and target overhead. Prefer an authenticated control plane with
allowlisted configurations/durations/limits rather than arbitrary remote settings. Audit who
started/stopped/dumped what.

## Failure tests

Select the cases relevant to the event, recording or consumer contract under change; existing
adequate fixtures can supply evidence. A focused offline reader does not need a live exporter.

- event disabled, below/above threshold, and settings change mid-operation;
- filter input unset versus populated before `shouldCommit`, repeated calls, invalid setting
  strings and permissive combination across recordings;
- two recordings with different thresholds/stack settings;
- event burst and callback/exporter slowdown;
- callback exception and queue full;
- default event-object reuse versus copied values or explicit `setReuse(false)`;
- older event in a later batch, equal timestamps and start-time versus end-time ordering;
- controller-initiated stream drain versus abrupt deadline close; export queue still pending;
- controller interrupted during the consumption wait; stop result versus actual callback count;
- disk full/unwritable destination/process shutdown during chunk/dump;
- malformed/unknown JFC/event/setting;
- old/new reader against old/new custom schema and Java 25 events;
- sensitive/high-cardinality field rejection;
- same-name custom types with incompatible units, class-loader copies, and name/class/ID selection;
- no positive-control events versus a genuinely valid zero-event window.

## Authoritative references

- [Creating and recording custom events](https://docs.oracle.com/en/java/javase/25/jfapi/creating-and-recording-your-first-event.html)
- [Custom annotations guide](https://docs.oracle.com/en/java/javase/25/jfapi/custom-annotations.html)
- [`Event`](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/Event.html)
- [`EventType`](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/EventType.html)
- [`AnnotationElement` metadata access (Java 17)](https://docs.oracle.com/en/java/javase/17/docs/api/jdk.jfr/jdk/jfr/AnnotationElement.html)
- [HotSpot 25.0.3 annotation lookup](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/jdk.jfr/share/classes/jdk/jfr/internal/AnnotationConstruct.java)
- [`SettingControl` (Java 17)](https://docs.oracle.com/en/java/javase/17/docs/api/jdk.jfr/jdk/jfr/SettingControl.html)
- [HotSpot 25.0.3 event instrumentation](https://github.com/openjdk/jdk25u/blob/jdk-25.0.3%2B9/src/jdk.jfr/share/classes/jdk/jfr/internal/EventInstrumentation.java)
- [`Recording`](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/Recording.html)
- [`RecordingStream`](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/consumer/RecordingStream.html)
- [`EventStream` reuse and batch-order contract (Java 17)](https://docs.oracle.com/en/java/javase/17/docs/api/jdk.jfr/jdk/jfr/consumer/EventStream.html)
- [`RecordingFile` sequential and whole-file readers](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.jfr/jdk/jfr/consumer/RecordingFile.html)
- [`FlightRecorderMXBean`](https://docs.oracle.com/en/java/javase/25/docs/api/jdk.management.jfr/jdk/management/jfr/FlightRecorderMXBean.html)
