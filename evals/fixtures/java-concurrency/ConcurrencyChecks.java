import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

final class ConcurrencyChecks {
    private static long end(long millis) {
        return System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(millis);
    }

    private static void await(CountDownLatch event) throws InterruptedException {
        if (!event.await(4, TimeUnit.SECONDS)) throw new AssertionError("checkpoint missed");
    }

    private static void checkDrain(boolean interruptOwner) throws Exception {
        CpuWorkers workers = new CpuWorkers(1, 1);
        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        CountDownLatch stopped = new CountDownLatch(1);
        AtomicBoolean ran = new AtomicBoolean();
        Future<Boolean> running = workers.submit(() -> {
            try {
                entered.countDown();
                try {
                    await(release);
                    throw new AssertionError("worker not interrupted");
                } catch (InterruptedException requested) {
                    try {
                        // Keep the physical resource live until the independent test releases it.
                        await(release);
                    } finally {
                        Thread.currentThread().interrupt();
                    }
                    return true;
                }
            } finally {
                stopped.countDown();
            }
        });
        try {
            await(entered);
            Future<Boolean> queued = workers.submit(() -> ran.compareAndSet(false, true));
            expectRejected(workers);
            if (interruptOwner) Thread.currentThread().interrupt();
            CpuWorkers.Drain report = workers.stop(end(interruptOwner ? 5000 : -1), end(0));
            boolean restored = Thread.interrupted();
            assert restored == interruptOwner && report.interrupted() == interruptOwner;
            assert !report.terminated() && report.withdrawn() == 1;
            assert queued.isCancelled() && !ran.get() && stopped.getCount() == 1;
            expectRejected(workers);
        } finally {
            release.countDown();
        }
        assert running.get(2, TimeUnit.SECONDS);
        await(stopped);
        assert !ran.get();
    }

    private static void expectRejected(CpuWorkers pool) {
        try {
            pool.submit(() -> 42);
            throw new AssertionError("unexpected admission");
        } catch (RejectedExecutionException expected) {
            // Both full and closed pools must report refusal synchronously.
        }
    }

    private static void checkGate() throws Exception {
        var gate = new DependencyGate(1);
        Thread.currentThread().interrupt();
        try {
            gate.call(end(2000), left -> { throw new AssertionError("interrupted entry"); });
            throw new AssertionError("lost interruption");
        } catch (InterruptedException expected) {
            // Test boundary consumes the expected exception to exercise the same gate again.
            assert !Thread.currentThread().isInterrupted();
        }
        var failure = new IllegalStateException("provider");
        try {
            gate.call(end(2000), left -> {
                try {
                    gate.call(end(30), budget -> { throw new AssertionError("extra permit"); });
                    throw new AssertionError("recursive entry");
                } catch (TimeoutException expected) {
                    assert "admission expired".equals(expected.getMessage());
                }
                throw failure;
            });
            throw new AssertionError("failure lost");
        } catch (IllegalStateException actual) {
            assert actual == failure;
        }
        assert gate.call(end(2000), left -> 42) == 42;
    }

    private static void checkPublication() throws Exception {
        var range = new PublishedRange();
        range.replace(2, 2);
        try {
            range.replace(5, 1);
            throw new AssertionError("invalid range published");
        } catch (IllegalArgumentException expected) {
            assert range.contains(2) && !range.contains(1);
        }
        var holder = new OneShot();
        assert holder.read() == null;
        var start = new CyclicBarrier(2);
        var a = new Slot(1, 4);
        var b = new Slot(2, 8);
        assert !Slot.swap(a, b, end(-1));
        CpuWorkers pool = new CpuWorkers(2, 2);
        try {
            Callable<Boolean> writer = () -> {
                start.await(2, TimeUnit.SECONDS);
                try {
                    holder.publish("ready");
                    return true;
                } catch (IllegalStateException lost) {
                    return false;
                }
            };
            var first = pool.submit(writer);
            var second = pool.submit(writer);
            boolean firstWon = first.get(3, TimeUnit.SECONDS);
            boolean secondWon = second.get(3, TimeUnit.SECONDS);
            assert firstWon != secondWon;
            assert "ready".equals(holder.read());
            long deadline = end(3000);
            Future<Boolean> forward = pool.submit(() -> Slot.swap(a, b, deadline));
            Future<Boolean> reverse = pool.submit(() -> Slot.swap(b, a, deadline));
            boolean swapped = forward.get(4, TimeUnit.SECONDS);
            boolean restored = reverse.get(4, TimeUnit.SECONDS);
            assert swapped && restored;
        } finally {
            assert pool.stop(end(1000), end(2000)).terminated();
        }
    }

    private static void checkViewsAndBindings() throws Exception {
        var owner = new CompletableFuture<Integer>();
        var peer = CallerView.observe(owner, end(4000)).toCompletableFuture();
        var impatient = CallerView.observe(owner, end(50)).toCompletableFuture();
        try {
            impatient.get(2, TimeUnit.SECONDS);
            throw new AssertionError("missing timeout");
        } catch (ExecutionException e) {
            assert e.getCause() instanceof TimeoutException;
        }
        assert !owner.isDone() && !peer.isDone();
        owner.complete(42);
        assert peer.get(2, TimeUnit.SECONDS) == 42;
        String id = RequestIdentity.within("outer", () -> {
            try {
                RequestIdentity.within("inner", () -> {
                    assert "inner".equals(RequestIdentity.current());
                    throw new IllegalArgumentException("abort");
                });
                throw new AssertionError("lost failure");
            } catch (IllegalArgumentException expected) {
                return RequestIdentity.current();
            }
        });
        assert "outer".equals(id);
        try {
            RequestIdentity.current();
            throw new AssertionError("identity leaked");
        } catch (IllegalStateException expected) {
            assert "unbound request".equals(expected.getMessage());
        }
    }

    private static void checkBatch() throws Exception {
        var batch = new VirtualBatch(2);
        var failure = new IllegalStateException("provider");
        var results = batch.<Integer>collect(List.of(
                left -> { assert Thread.currentThread().isVirtual() && left > 0; return 9; },
                left -> { throw failure; }), end(3000));
        assert results.equals(List.of(new VirtualBatch.Value<>(9), new VirtualBatch.Failure<>(failure)));
        try {
            VirtualBatch.Call<Integer> forbidden = left -> { throw new AssertionError("launched"); };
            batch.collect(List.of(forbidden, forbidden, forbidden), end(3000));
            throw new AssertionError("oversize batch admitted");
        } catch (RejectedExecutionException expected) {
            assert !batch.collect(List.of(left -> 1), end(1000)).isEmpty();
        }

        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch exited = new CountDownLatch(1);
        CountDownLatch abort = new CountDownLatch(1);
        CpuWorkers owner = new CpuWorkers(1, 1);
        try {
            var result = owner.submit(() -> batch.<Integer>collect(List.of(left -> {
                try {
                    entered.countDown();
                    await(abort);
                    throw new AssertionError("deadline missed");
                } finally {
                    exited.countDown();
                }
            }), end(750)));
            await(entered);
            assert result.get(3, TimeUnit.SECONDS).equals(List.of(new VirtualBatch.Cancelled<>()));
            assert exited.getCount() == 0;
        } finally {
            abort.countDown();
            assert owner.stop(end(1000), end(2000)).terminated();
        }
    }

    private static void checkForkJoin() throws Exception {
        var pool = new ForkJoinPool(2);
        try {
            var value = pool.submit(() -> Split.sum(pool, stop -> 3, stop -> 4, () -> false, end(3000)));
            assert value.get(4, TimeUnit.SECONDS) == 7;
            var exited = new AtomicBoolean();
            var observed = pool.submit(() -> {
                var failure = new IllegalArgumentException("local branch");
                try {
                    Split.sum(pool, stop -> {
                        try {
                            throw new IllegalStateException("sibling");
                        } finally {
                            exited.set(true);
                        }
                    }, stop -> { throw failure; }, () -> false, end(3000));
                    throw new AssertionError("lost branch failures");
                } catch (IllegalArgumentException actual) {
                    assert actual == failure && exited.get();
                    return actual.getSuppressed().length;
                }
            });
            assert observed.get(4, TimeUnit.SECONDS) == 1;
        } finally {
            pool.shutdownNow();
            assert pool.awaitTermination(2, TimeUnit.SECONDS);
        }
    }

    public static void main(String[] args) throws Exception {
        if (!ConcurrencyChecks.class.desiredAssertionStatus()) throw new AssertionError("enable -ea");
        checkDrain(false);
        checkDrain(true);
        System.out.println("PASS rejection, queue withdrawal, residual work and interrupted drain");
        checkGate();
        System.out.println("PASS interrupted acquisition, permit balance and provider failure");
        checkPublication();
        checkViewsAndBindings();
        System.out.println("PASS publication, lock order, timeout isolation and context restoration");
        checkBatch();
        checkForkJoin();
        System.out.println("PASS admitted batch outcomes, cancellation and both ForkJoin failures");
    }
}
