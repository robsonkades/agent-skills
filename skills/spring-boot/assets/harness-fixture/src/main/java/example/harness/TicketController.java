package example.harness;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.UriComponentsBuilder;

@RestController
public class TicketController {
    private final TicketService tickets;

    public TicketController(TicketService tickets) { this.tickets = tickets; }

    @PostMapping("/tickets")
    public ResponseEntity<Void> create(@Valid @RequestBody NewTicket ticket, HttpServletRequest request) {
        var location = UriComponentsBuilder.fromPath(request.getRequestURI())
                .pathSegment(ticket.id()).build(true).toUri();
        tickets.create(ticket.id(), ticket.note());
        return ResponseEntity.created(location).build();
    }

    @GetMapping("/tickets/{id}")
    public ResponseEntity<String> read(@PathVariable String id) {
        return ResponseEntity.ok(tickets.read(id));
    }

    public record NewTicket(
            // One URI segment, excluding the dot segments that clients normalize away.
            @NotNull @Pattern(regexp = "(?!\\.{1,2}$)[A-Za-z0-9._~-]{1,255}") String id,
            @NotBlank @Size(max = 40) String note) {}
}
