package example.booking;

import example.booking.Screening.Decision;
import example.booking.Screening.InsufficientSeats;
import example.booking.Screening.ScreeningId;
import example.booking.Screening.Seats;
import example.booking.Screening.SeatsReserved;

import java.util.ConcurrentModificationException;
import java.util.Objects;

public final class ReservationHandler {
    public record ReserveSeats(ScreeningId id, Seats quantity) {
        public ReserveSeats {
            Objects.requireNonNull(id);
            Objects.requireNonNull(quantity);
        }
    }

    public record Loaded(Screening root, long revision) {
        public Loaded {
            Objects.requireNonNull(root);
        }
    }

    public interface Store {
        // Load a fresh root for one command. Signal absence separately from read failures.
        Loaded load(ScreeningId id);

        // Atomically commit state, revision increment and pending facts, or write nothing.
        // Return false only on conflict. Propagate infrastructure failures.
        boolean saveIfCurrent(Screening root, long expectedRevision);
    }

    private final Store store;

    public ReservationHandler(Store store) {
        this.store = Objects.requireNonNull(store);
    }

    public Decision handle(ReserveSeats command) {
        var loaded = store.load(command.id());
        var screening = loaded.root();
        return switch (screening.reserve(command.quantity())) {
            case InsufficientSeats rejection -> rejection;
            case SeatsReserved fact -> {
                if (!store.saveIfCurrent(screening, loaded.revision())) {
                    throw new ConcurrentModificationException("Screening changed during reservation");
                }
                yield fact;
            }
        };
    }
}
