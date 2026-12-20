package io.github.robsonkades.springdocs;

import io.github.robsonkades.springdocs.controller.documentation.CustomerApi;
import io.github.robsonkades.springdocs.model.CreateCustomerRequest;
import io.github.robsonkades.springdocs.model.CustomerResponse;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.http.HttpStatus.CREATED;

// Test adapter for the proposed contract. The real registration use case is still under development.
@TestComponent
@RestController
class CustomerRestController implements CustomerApi {

    interface Registration {
        CustomerResponse register(CreateCustomerRequest request);
    }

    private final Registration registration;

    CustomerRestController(Registration registration) {
        this.registration = registration;
    }

    @Override
    public ResponseEntity<CustomerResponse> create(CreateCustomerRequest customer) {
        return ResponseEntity.status(CREATED).body(registration.register(customer));
    }
}
