import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.common.Attributes;
import io.opentelemetry.api.trace.Span;
import io.opentelemetry.api.trace.SpanContext;
import io.opentelemetry.api.trace.SpanKind;
import io.opentelemetry.api.trace.StatusCode;
import io.opentelemetry.api.trace.TraceFlags;
import io.opentelemetry.api.trace.TraceState;
import io.opentelemetry.api.trace.Tracer;
import io.opentelemetry.context.Context;
import io.opentelemetry.context.Scope;
import io.opentelemetry.sdk.common.CompletableResultCode;
import io.opentelemetry.sdk.trace.SdkTracerProvider;
import io.opentelemetry.sdk.trace.data.LinkData;
import io.opentelemetry.sdk.trace.data.SpanData;
import io.opentelemetry.sdk.trace.export.BatchSpanProcessor;
import io.opentelemetry.sdk.trace.export.SimpleSpanProcessor;
import io.opentelemetry.sdk.trace.export.SpanExporter;
import io.opentelemetry.sdk.trace.samplers.Sampler;
import io.opentelemetry.sdk.trace.samplers.SamplingResult;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Collection;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.IntSupplier;

// Contract probes only: no agent, global registration, autoconfiguration or network exporter.
// Reference baseline: OTel 1.62.0 with Java 17-compatible bytecode.
// See references/contract-checks.md for explicit dependencies, isolation and limits.
public final class OtelContractChecks {
    private static int assertions;

    static void check(boolean condition, String message) {
        assertions++;
        if (!condition) throw new AssertionError(message);
    }

    static final class ManualExecutor implements Executor {
        final Queue<Runnable> tasks = new ArrayDeque<>();
        public void execute(Runnable task) { tasks.add(task); }
        void runNext(Span worker) {
            try (Scope ignored = worker.makeCurrent()) {
                tasks.remove().run();
                check(Span.current().getSpanContext().equals(worker.getSpanContext()),
                        "worker context restored");
            }
        }
    }

    static class CaptureExporter implements SpanExporter {
        final List<SpanData> attempted = new CopyOnWriteArrayList<>();
        final AtomicInteger calls = new AtomicInteger();
        volatile boolean shutdown;
        public CompletableResultCode export(Collection<SpanData> spans) {
            attempted.addAll(spans);
            calls.incrementAndGet();
            return CompletableResultCode.ofSuccess();
        }
        public CompletableResultCode flush() { return CompletableResultCode.ofSuccess(); }
        public CompletableResultCode shutdown() {
            shutdown = true;
            return CompletableResultCode.ofSuccess();
        }
        SpanData named(String name) {
            return attempted.stream().filter(s -> s.getName().equals(name)).findFirst().orElseThrow();
        }
    }

    static int instrumented(Tracer tracer, String name, IntSupplier action) {
        Span span = tracer.spanBuilder(name).startSpan();
        try (Scope ignored = span.makeCurrent()) {
            return action.getAsInt();
        } catch (Throwable failure) {
            span.recordException(failure);
            span.setStatus(StatusCode.ERROR);
            throw failure;
        } finally {
            span.end();
        }
    }

    static void parent(CaptureExporter exporter, String name, Span expected) {
        SpanData child = exporter.named(name);
        check(child.getParentSpanId().equals(expected.getSpanContext().getSpanId()), name + " parent");
        check(child.getTraceId().equals(expected.getSpanContext().getTraceId()), name + " trace");
        check(child.hasEnded(), name + " ended");
    }

    static void finish(SdkTracerProvider provider) {
        CompletableResultCode result = provider.shutdown().join(5, TimeUnit.SECONDS);
        check(result.isDone() && result.isSuccess(), "owned provider shutdown completed");
    }

    static void propagationAndLifecycle() throws Exception {
        CaptureExporter exporter = new CaptureExporter();
        SdkTracerProvider provider = SdkTracerProvider.builder()
                .addSpanProcessor(SimpleSpanProcessor.create(exporter)).build();
        Tracer tracer = provider.get("contract-check");
        Span a = tracer.spanBuilder("A").setNoParent().startSpan();
        Span b = tracer.spanBuilder("B").setNoParent().startSpan();
        Span c = tracer.spanBuilder("C").setNoParent().startSpan();
        ManualExecutor raw = new ManualExecutor();
        Executor perSubmission = Context.taskWrapping(raw);
        try {
            Context origin;
            Executor fixed;
            try (Scope ignored = a.makeCurrent()) {
                origin = Context.current();
                fixed = origin.wrap(raw);
                perSubmission.execute(() -> instrumented(tracer, "direct-A", () -> 1));
                Context submitted = Context.current();
                raw.execute(submitted.wrap(() -> {
                    instrumented(tracer, "explicit-A", () -> 1);
                }));
                try {
                    instrumented(tracer, "sync-failure", () -> { throw new IllegalStateException("test"); });
                    throw new AssertionError("exception swallowed");
                } catch (IllegalStateException expected) {
                    check(Span.current().getSpanContext().equals(a.getSpanContext()), "sync failure restored A");
                }
            }
            try (Scope ignored = b.makeCurrent()) {
                perSubmission.execute(() -> instrumented(tracer, "direct-B", () -> 1));
                fixed.execute(() -> instrumented(tracer, "fixed-A", () -> 1));
            }
            while (!raw.tasks.isEmpty()) raw.runNext(c);
            parent(exporter, "direct-A", a);
            parent(exporter, "explicit-A", a);
            parent(exporter, "direct-B", b);
            parent(exporter, "fixed-A", a);
            parent(exporter, "sync-failure", a);
            check(exporter.named("sync-failure").getStatus().getStatusCode() == StatusCode.ERROR,
                    "exception status recorded");
            check(exporter.named("sync-failure").getEvents().size() == 1, "exception event recorded once");

            CompletableFuture<Integer> source = new CompletableFuture<>();
            CompletableFuture<Integer> wrong;
            CompletableFuture<Integer> correct;
            CompletableFuture<Integer> failed;
            try (Scope ignored = a.makeCurrent()) {
                wrong = source.thenApplyAsync(v -> instrumented(tracer, "submission-B", () -> v), perSubmission);
                correct = source.thenApplyAsync(origin.wrapFunction(v -> instrumented(tracer, "registration-A", () -> v)), perSubmission);
                failed = source.thenApplyAsync(origin.wrapFunction(v -> instrumented(tracer, "async-failure", () -> {
                    throw new IllegalArgumentException("test");
                })), perSubmission);
            }
            try (Scope ignored = b.makeCurrent()) {
                source.complete(7);
                check(Span.current().getSpanContext().equals(b.getSpanContext()), "completer B restored");
            }
            while (!raw.tasks.isEmpty()) raw.runNext(c);
            check(wrong.join() == 7 && correct.join() == 7, "continuation values preserved");
            try {
                failed.join();
                throw new AssertionError("callback exception swallowed");
            } catch (CompletionException expected) {
                check(expected.getCause() instanceof IllegalArgumentException, "callback failure preserved");
            }
            parent(exporter, "submission-B", b);
            parent(exporter, "registration-A", a);
            parent(exporter, "async-failure", a);
            check(exporter.named("async-failure").getStatus().getStatusCode() == StatusCode.ERROR,
                    "async failure status");
            try (Scope ignored = a.makeCurrent()) {
                Executor inline = Context.taskWrapping((Executor) Runnable::run);
                check(CompletableFuture.completedFuture(9).thenApplyAsync(v ->
                        instrumented(tracer, "already-complete-A", () -> v), inline).join() == 9,
                        "inline completed continuation value");
                check(Span.current().getSpanContext().equals(a.getSpanContext()), "inline restored A");
            }
            parent(exporter, "already-complete-A", a);

            int before = exporter.attempted.size();
            CompletableFuture<Integer> pending = new CompletableFuture<>();
            CompletableFuture<Integer> cancelled;
            try (Scope ignored = a.makeCurrent()) {
                cancelled = pending.thenApplyAsync(origin.wrapFunction(v ->
                        instrumented(tracer, "must-not-run", () -> v)), perSubmission);
            }
            cancelled.cancel(false);
            pending.complete(1);
            while (!raw.tasks.isEmpty()) raw.runNext(c);
            check(cancelled.isCancelled() && exporter.attempted.size() == before, "cancelled callback not invoked");

            ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(task ->
                    new Thread(() -> {
                        try (Scope ignored = c.makeCurrent()) { task.run(); }
                    }, "otel-contract-scheduler"));
            ScheduledExecutorService wrapped = Context.taskWrapping(scheduler);
            try {
                CompletableFuture<SpanContext> periodicContext = new CompletableFuture<>();
                ScheduledFuture<SpanContext> once;
                ScheduledFuture<?> periodic;
                try (Scope ignored = a.makeCurrent()) {
                    once = wrapped.schedule(() -> Span.current().getSpanContext(), 0, TimeUnit.MILLISECONDS);
                    periodic = wrapped.scheduleAtFixedRate(() ->
                            periodicContext.complete(Span.current().getSpanContext()), 0, 1, TimeUnit.DAYS);
                }
                check(once.get(5, TimeUnit.SECONDS).equals(a.getSpanContext()), "one-shot captures A");
                check(periodicContext.get(5, TimeUnit.SECONDS).equals(c.getSpanContext()), "periodic retains worker C");
                periodic.cancel(false);
            } finally {
                scheduler.shutdownNow();
                check(scheduler.awaitTermination(5, TimeUnit.SECONDS), "scheduler terminated");
            }
            check(!Span.current().getSpanContext().isValid(), "caller root context restored");
            check(exporter.attempted.size() == 9, "wrappers created no extra spans");
        } finally {
            a.end(); b.end(); c.end();
            finish(provider);
        }
        check(exporter.shutdown, "simple exporter lifecycle owned and closed");
    }

    static void sampling() {
        AttributeKey<Boolean> keep = AttributeKey.booleanKey("keep");
        CaptureExporter exporter = new CaptureExporter();
        Sampler sampler = new Sampler() {
            public SamplingResult shouldSample(Context parent, String traceId, String name,
                    SpanKind kind, Attributes attrs, List<LinkData> links) {
                if (name.equals("drop")) return SamplingResult.drop();
                return Boolean.TRUE.equals(attrs.get(keep)) ? SamplingResult.recordAndSample()
                        : SamplingResult.recordOnly();
            }
            public String getDescription() { return "test-creation-attribute"; }
        };
        SdkTracerProvider provider = SdkTracerProvider.builder().setSampler(sampler)
                .addSpanProcessor(SimpleSpanProcessor.create(exporter)).build();
        try {
            Tracer tracer = provider.get("sampling");
            Span late = tracer.spanBuilder("late").startSpan();
            check(late.isRecording() && !late.getSpanContext().isSampled(), "RECORD_ONLY records");
            late.setAttribute(keep, true).setStatus(StatusCode.ERROR);
            late.end();
            check(exporter.attempted.isEmpty(), "post-creation attributes/status do not promote sampling");
            Span selected = tracer.spanBuilder("selected").setAttribute(keep, true).startSpan();
            check(selected.getSpanContext().isSampled(), "creation attribute selects sampling");
            selected.end();
            check(exporter.attempted.size() == 1, "standard processor exported only sampled span");
            Span dropped = tracer.spanBuilder("drop").startSpan();
            check(!dropped.isRecording(), "DROP non-recording");
            dropped.end();
        } finally { finish(provider); }

        SdkTracerProvider parentBased = SdkTracerProvider.builder().build();
        try {
            SpanContext remote = SpanContext.createFromRemoteParent(
                    "0123456789abcdef0123456789abcdef", "0123456789abcdef", TraceFlags.getDefault(), TraceState.getDefault());
            Span child = parentBased.get("parent").spanBuilder("remote-unsampled")
                    .setParent(Context.root().with(Span.wrap(remote))).startSpan();
            check(!child.isRecording() && !child.getSpanContext().isSampled(), "default parent-based honors unsampled remote");
            child.end();
        } finally { finish(parentBased); }
    }

    static void failedAndPendingExports() {
        for (boolean pending : new boolean[] {false, true}) {
            CompletableResultCode exportResult = pending ? new CompletableResultCode() : CompletableResultCode.ofFailure();
            CaptureExporter exporter = new CaptureExporter() {
                public CompletableResultCode export(Collection<SpanData> spans) {
                    super.export(spans);
                    return exportResult;
                }
                public CompletableResultCode shutdown() {
                    if (!exportResult.isDone()) exportResult.fail();
                    return super.shutdown();
                }
            };
            BatchSpanProcessor processor = BatchSpanProcessor.builder(exporter)
                    .setScheduleDelay(Duration.ofDays(1)).setExporterTimeout(Duration.ofMillis(25))
                    .setMaxQueueSize(4).setMaxExportBatchSize(2).build();
            SdkTracerProvider provider = SdkTracerProvider.builder().addSpanProcessor(processor).build();
            try {
                provider.get("failure").spanBuilder("one-attempt").startSpan().end();
                CompletableResultCode flush = provider.forceFlush().join(5, TimeUnit.SECONDS);
                check(flush.isDone() && flush.isSuccess(), "flush success despite failed/pending export");
                check(exporter.calls.get() == 1 && exporter.attempted.size() == 1, "one attempted batch");
                check(!exportResult.isSuccess(), "export did not succeed");
                if (pending) check(!exportResult.isDone(), "processor timeout did not cancel exporter result");
                check(provider.forceFlush().join(5, TimeUnit.SECONDS).isSuccess(), "second flush completed");
                check(exporter.calls.get() == 1, "processor did not retry cleared batch");
            } finally { finish(provider); }
            check(exporter.shutdown, "batch exporter shutdown owned");
        }
    }

    static void boundedQueue() throws Exception {
        CountDownLatch entered = new CountDownLatch(1);
        CompletableResultCode release = new CompletableResultCode();
        CaptureExporter exporter = new CaptureExporter() {
            public CompletableResultCode export(Collection<SpanData> spans) {
                super.export(spans);
                if (calls.get() == 1) { entered.countDown(); return release; }
                return CompletableResultCode.ofSuccess();
            }
        };
        BatchSpanProcessor processor = BatchSpanProcessor.builder(exporter)
                .setScheduleDelay(Duration.ofDays(1)).setExporterTimeout(Duration.ofSeconds(10))
                .setMaxQueueSize(4).setMaxExportBatchSize(1).build();
        SdkTracerProvider provider = SdkTracerProvider.builder().addSpanProcessor(processor).build();
        try {
            Tracer tracer = provider.get("bounded");
            tracer.spanBuilder("in-flight").startSpan().end();
            check(entered.await(5, TimeUnit.SECONDS), "first export is in flight");
            for (int i = 0; i < 100; i++) tracer.spanBuilder("queued-" + i).startSpan().end();
            release.succeed();
            check(provider.forceFlush().join(5, TimeUnit.SECONDS).isSuccess(), "bounded queue drained");
            check(exporter.attempted.size() > 0 && exporter.attempted.size() < 101, "full queue dropped spans");
            check(exporter.attempted.stream().map(SpanData::getSpanId).distinct().count() == exporter.attempted.size(),
                    "no retry/duplicate exports");
            System.out.println("Bounded-queue probe: " + exporter.attempted.size() + " of 101 spans attempted; loss is intentional in fixture.");
        } finally { release.succeed(); finish(provider); }
    }

    public static void main(String[] args) throws Exception {
        String[] groups = args.length == 0
                ? new String[] {"context", "sampling", "export", "queue"} : args;
        for (String group : groups) {
            switch (group) {
                case "context" -> propagationAndLifecycle();
                case "sampling" -> sampling();
                case "export" -> failedAndPendingExports();
                case "queue" -> boundedQueue();
                default -> throw new IllegalArgumentException(
                        "Unknown check group: " + group + "; use context, sampling, export or queue");
            }
        }
        System.out.println("PASS " + assertions + " contract assertions; no performance measurement or agent/Collector coverage claim.");
    }
}
