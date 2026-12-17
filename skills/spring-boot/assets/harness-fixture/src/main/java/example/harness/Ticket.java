package example.harness;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Version;

@Entity
public class Ticket {
    @Id
    private String id;
    // A null version identifies a new ticket even though the caller supplied its ID.
    @Version
    private Long version;
    @Column(nullable = false, length = 40)
    private String note;

    protected Ticket() {}

    public Ticket(String id, String note) {
        this.id = id;
        this.note = note;
    }

    public String getId() { return id; }
    public String getNote() { return note; }
}
