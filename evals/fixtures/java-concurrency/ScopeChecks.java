import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

final class ScopeChecks {
    private static long end(long millis) {
        return System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(millis);
    }

    public static void main(String[] args) throws Exception {
        RequiredPair pair = new RequiredPair(2);
        var failure = new IllegalStateException("second lookup failed");
        var acquired = new CountDownLatch(1);
        var interrupted = new AtomicBoolean();
        var released = new AtomicBoolean();
        try {
            pair.<Integer>fetch(left -> {
                acquired.countDown();
                try {
                    new CountDownLatch(1).await(4, TimeUnit.SECONDS);
                    throw new AssertionError("sibling not stopped");
                } catch (InterruptedException signal) {
                    interrupted.set(true);
                    throw signal;
                } finally {
                    released.set(true);
                }
            }, left -> {
                if (!acquired.await(2, TimeUnit.SECONDS)) throw new AssertionError("no sibling");
                try {
                    pair.fetch(n -> 1, n -> 2, end(1000));
                    throw new AssertionError("oversubscription");
                } catch (RejectedExecutionException expected) {
                    throw failure;
                }
            }, end(6000));
            throw new AssertionError("failure disappeared");
        } catch (StructuredTaskScope.FailedException actual) {
            assert actual.getCause() == failure;
            assert interrupted.get() && released.get();
        }

        try {
            pair.fetch(n -> 1, n -> 2, end(-1));
            throw new AssertionError("expired work started");
        } catch (TimeoutException expected) {
            assert expected.getMessage().contains("expired");
        }
        var started = new AtomicBoolean();
        var stopped = new AtomicBoolean();
        try {
            pair.fetch(left -> {
                started.set(true);
                try {
                    new CountDownLatch(1).await(4, TimeUnit.SECONDS);
                    throw new AssertionError("timeout lost");
                } finally {
                    stopped.set(true);
                }
            }, left -> 2, end(500));
            throw new AssertionError("scope did not time out");
        } catch (StructuredTaskScope.TimeoutException expected) {
            assert started.get() && stopped.get();
        }

        assert pair.fetch(n -> 4, n -> 9, end(3000)).equals(List.of(4, 9));
        System.out.println("PASS Java 25 preview failure cause, sibling cleanup, deadline and readmission");
    }
}
