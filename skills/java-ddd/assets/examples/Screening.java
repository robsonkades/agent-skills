package example.booking;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public final class Screening {
    public record ScreeningId(UUID value) {
        public ScreeningId {
            Objects.requireNonNull(value);
        }
    }

    public record Seats(int count) {
        public Seats {
            if (count <= 0) throw new IllegalArgumentException("Seat count must be positive");
        }
    }

    public sealed interface Decision permits SeatsReserved, InsufficientSeats {}

    public record SeatsReserved(ScreeningId screeningId, Seats quantity) implements Decision {
        public SeatsReserved {
            Objects.requireNonNull(screeningId);
            Objects.requireNonNull(quantity);
        }
    }

    public record InsufficientSeats(int available) implements Decision {
        public InsufficientSeats {
            if (available < 0) throw new IllegalArgumentException("Negative availability");
        }
    }

    private final ScreeningId id;
    private final int capacity;
    private int remaining;
    private final List<SeatsReserved> pending = new ArrayList<>();

    private Screening(ScreeningId id, int capacity, int remaining) {
        this.id = Objects.requireNonNull(id);
        if (capacity <= 0 || remaining < 0 || remaining > capacity) {
            throw new IllegalArgumentException("Invalid screening capacity or availability");
        }
        this.capacity = capacity;
        this.remaining = remaining;
    }

    public static Screening schedule(ScreeningId id, int capacity) {
        return new Screening(id, capacity, capacity);
    }

    public static Screening restore(ScreeningId id, int capacity, int remaining) {
        return new Screening(id, capacity, remaining);
    }

    public Decision reserve(Seats quantity) {
        if (quantity.count() > remaining) return new InsufficientSeats(remaining);

        var fact = new SeatsReserved(id, quantity);
        remaining -= quantity.count();
        pending.add(fact);
        return fact;
    }

    public ScreeningId id() {
        return id;
    }

    public int capacity() {
        return capacity;
    }

    public int remaining() {
        return remaining;
    }

    public List<SeatsReserved> pendingEvents() {
        return List.copyOf(pending);
    }
}
