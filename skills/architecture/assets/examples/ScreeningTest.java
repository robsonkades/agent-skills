package example.booking;

import example.booking.ReservationHandler.Loaded;
import example.booking.ReservationHandler.ReserveSeats;
import example.booking.Screening.InsufficientSeats;
import example.booking.Screening.ScreeningId;
import example.booking.Screening.Seats;
import example.booking.Screening.SeatsReserved;

import java.util.ArrayList;
import java.util.ConcurrentModificationException;
import java.util.List;
import java.util.UUID;

public final class ScreeningTest {
    private static final ScreeningId ID = new ScreeningId(new UUID(0, 1));
    private static final Seats ONE = new Seats(1);
    private static final ReserveSeats LAST_SEAT = new ReserveSeats(ID, ONE);
    private static final SeatsReserved FACT = new SeatsReserved(ID, ONE);

    public static void main(String[] args) {
        invalidInputsFailAtConstruction();
        exactCapacityAndIndependentEventSnapshots();
        rejectionPreservesStateAndPendingFacts();
        restorationDoesNotReplayReservations();
        rejectedCommandDoesNotWrite();
        staleWriteCannotConfirmTheLastSeatTwice();
        System.out.println("6 screening checks passed");
    }

    private static void invalidInputsFailAtConstruction() {
        expect(NullPointerException.class, () -> new ScreeningId(null));
        expect(NullPointerException.class, () -> new ReserveSeats(ID, null));
        expect(IllegalArgumentException.class, () -> new Seats(0));
        expect(IllegalArgumentException.class, () -> new Seats(-1));
        expect(IllegalArgumentException.class, () -> Screening.schedule(ID, 0));
        expect(IllegalArgumentException.class, () -> Screening.restore(ID, 1, -1));
        expect(IllegalArgumentException.class, () -> Screening.restore(ID, 1, 2));
    }

    private static void exactCapacityAndIndependentEventSnapshots() {
        var root = Screening.schedule(ID, 2);
        var before = root.pendingEvents();
        var two = new Seats(2);
        var fact = new SeatsReserved(ID, two);
        check(root.reserve(two).equals(fact), "Exact capacity must succeed");
        check(root.remaining() == 0 && root.capacity() == 2, "Incorrect capacity");
        check(before.isEmpty(), "Earlier snapshot changed");
        check(root.pendingEvents().equals(List.of(fact)), "Wrong occurrence");
        expect(UnsupportedOperationException.class, () -> root.pendingEvents().clear());
    }

    private static void rejectionPreservesStateAndPendingFacts() {
        var root = Screening.schedule(ID, 2);
        root.reserve(ONE);
        var remaining = root.remaining();
        var events = List.copyOf(root.pendingEvents());
        check(events.equals(List.of(FACT)), "Missing first reservation");
        var result = root.reserve(new Seats(Integer.MAX_VALUE));
        check(result.equals(new InsufficientSeats(1)), "Wrong rejection");
        check(root.id().equals(ID) && root.capacity() == 2, "Identity or capacity changed");
        check(root.remaining() == remaining, "Rejection consumed seats");
        check(root.pendingEvents().equals(events), "Rejection changed facts");
        check(root.reserve(ONE).equals(FACT), "Last seat lost");
        check(root.pendingEvents().equals(List.of(FACT, FACT)), "Distinct purchases collapsed");
    }

    private static void restorationDoesNotReplayReservations() {
        var restored = Screening.restore(ID, 8, 1);
        check(restored.id().equals(ID) && restored.capacity() == 8, "Stored facts lost");
        check(restored.remaining() == 1 && restored.pendingEvents().isEmpty(), "Replayed history");
        check(restored.reserve(ONE).equals(FACT), "Restored seat unavailable");
        check(restored.reserve(ONE).equals(new InsufficientSeats(0)), "Oversold");
        check(restored.pendingEvents().equals(List.of(FACT)), "Wrong restored events");
    }

    private static void rejectedCommandDoesNotWrite() {
        var store = new SimulatedStore();
        var handler = new ReservationHandler(store);
        var result = handler.handle(new ReserveSeats(ID, new Seats(2)));
        check(result.equals(new InsufficientSeats(1)), "Unexpected decision");
        check(store.attempts == 0 && store.committed.isEmpty(), "Rejected command reached storage");
    }

    private static void staleWriteCannotConfirmTheLastSeatTwice() {
        var store = new SimulatedStore();
        var handler = new ReservationHandler(store);
        store.afterRead = () -> check(handler.handle(LAST_SEAT).equals(FACT), "Winner failed");
        expect(ConcurrentModificationException.class, () -> handler.handle(LAST_SEAT));
        check(store.attempts == 2 && store.revision == 8, "Wrong number of writes");
        check(store.remaining == 0 && store.committed.equals(List.of(FACT)), "Stale effects escaped");
        check(handler.handle(LAST_SEAT).equals(new InsufficientSeats(0)), "Reload missed winner");
        check(store.attempts == 2, "Reload wrote again");
    }

    // Interleave two reads deterministically. Only a real adapter test can verify isolation.
    private static final class SimulatedStore implements ReservationHandler.Store {
        private int remaining = 1;
        private long revision = 7;
        private int attempts;
        private final List<SeatsReserved> committed = new ArrayList<>();
        private Runnable afterRead;

        @Override
        public Loaded load(ScreeningId id) {
            check(id.equals(ID), "Wrong screening");
            var loaded = new Loaded(Screening.restore(id, 1, remaining), revision);
            var otherCommand = afterRead;
            afterRead = null;
            if (otherCommand != null) otherCommand.run();
            return loaded;
        }

        @Override
        public boolean saveIfCurrent(Screening root, long expectedRevision) {
            attempts++;
            if (expectedRevision != revision) return false;
            remaining = root.remaining();
            committed.addAll(root.pendingEvents());
            revision++;
            return true;
        }
    }

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    private static void expect(Class<? extends RuntimeException> type, Runnable action) {
        try {
            action.run();
        } catch (RuntimeException failure) {
            if (type.isInstance(failure)) return;
            throw failure;
        }
        throw new AssertionError("Expected " + type.getSimpleName());
    }
}
