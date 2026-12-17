package example.harness;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.TestConstructor;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
class TicketCreationTest {
    private final MockMvc mvc;
    private final TicketRepository tickets;

    TicketCreationTest(MockMvc mvc, TicketRepository tickets) {
        this.mvc = mvc;
        this.tickets = tickets;
    }

    @Test
    void duplicatePostCannotReplaceTheTicketAtTheCreatedLocation() throws Exception {
        String prefix = UUID.randomUUID() + ".";
        String id = prefix + "x".repeat(255 - prefix.length());
        try {
            var response = mvc.perform(post("/support/tickets").contextPath("/support")
                            .with(user("writer").roles("WRITER")).with(csrf())
                            .contentType("application/json").content("""
                                    {"id":"%s","note":"first"}
                                    """.formatted(id)))
                    .andExpect(status().isCreated())
                    .andExpect(header().string("Location", "/support/tickets/" + id))
                    .andReturn().getResponse();
            mvc.perform(post("/support/tickets").contextPath("/support")
                            .with(user("writer").roles("WRITER")).with(csrf())
                            .contentType("application/json").content("""
                                    {"id":"%s","note":"replacement"}
                                    """.formatted(id)))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.detail").value("Ticket already exists"));
            mvc.perform(get(response.getHeader("Location")).contextPath("/support").with(user("reader")))
                    .andExpect(status().isOk())
                    .andExpect(content().string("first"));
        } finally {
            tickets.deleteById(id);
        }
    }
}
