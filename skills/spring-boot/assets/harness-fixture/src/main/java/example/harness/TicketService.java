package example.harness;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TicketService {
    private final TicketRepository tickets;

    public TicketService(TicketRepository tickets) {
        this.tickets = tickets;
    }

    @Transactional
    public void create(String id, String note) {
        try {
            tickets.saveAndFlush(new Ticket(id, note));
        } catch (DataIntegrityViolationException failure) {
            // This fixture inserts one row and its only unique key is the ticket ID.
            if (failure.getCause() instanceof ConstraintViolationException violation
                    && violation.getKind() == ConstraintViolationException.ConstraintKind.UNIQUE) {
                throw new DuplicateTicket(failure);
            }
            throw failure;
        }
    }

    @Transactional(readOnly = true)
    public String read(String id) {
        return tickets.findById(id)
                .orElseThrow(() -> new MissingTicket(id))
                .getNote();
    }

    public static class MissingTicket extends RuntimeException {
        public MissingTicket(String id) { super(id); }
    }

    public static class DuplicateTicket extends RuntimeException {
        public DuplicateTicket(Throwable cause) { super("Ticket already exists", cause); }
    }
}
