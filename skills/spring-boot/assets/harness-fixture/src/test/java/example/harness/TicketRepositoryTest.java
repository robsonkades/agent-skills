package example.harness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import jakarta.persistence.PersistenceException;
import java.sql.SQLException;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.test.context.transaction.AfterTransaction;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
class TicketRepositoryTest {
    @Autowired
    TicketRepository tickets;

    @Autowired
    TestEntityManager entities;

    private final String id = UUID.randomUUID().toString();

    @Test
    void maximumLengthNoteRoundTripsThroughTheDatabase() {
        String note = "x".repeat(40);
        tickets.save(new Ticket(id, note));
        entities.flush();
        entities.clear();

        assertThat(tickets.findById(id)).get()
                .extracting(Ticket::getNote).isEqualTo(note);
    }

    @Test
    void flushExposesTheDatabaseLengthConstraint() {
        entities.persist(new Ticket(id, "x".repeat(41)));

        assertThatThrownBy(entities::flush)
                .isInstanceOf(PersistenceException.class)
                .rootCause().isInstanceOfSatisfying(SQLException.class,
                        cause -> assertThat(cause.getSQLState()).isEqualTo("22001"));
    }

    @AfterTransaction
    void testWritesWereRolledBack() {
        assertThat(tickets.existsById(id)).isFalse();
    }
}
