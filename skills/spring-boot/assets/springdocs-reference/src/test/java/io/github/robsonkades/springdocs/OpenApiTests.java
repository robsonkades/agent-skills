package io.github.robsonkades.springdocs;

import io.github.robsonkades.springdocs.controller.documentation.ProblemDetailSchema;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiBadRequest;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiConflict;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiContentTooLarge;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiForbidden;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiInternalServerError;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiMethodNotAllowed;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiNotAcceptable;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiNotFound;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiServiceUnavailable;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiUnauthorized;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiUnprocessableContent;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiUnsupportedMediaType;
import io.github.robsonkades.springdocs.model.CreateCustomerRequest;
import io.github.robsonkades.springdocs.model.CustomerResponse;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.http.MediaType.APPLICATION_JSON_VALUE;
import static org.springframework.http.MediaType.APPLICATION_PROBLEM_JSON_VALUE;
import static org.springframework.http.MediaType.TEXT_PLAIN_VALUE;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Import({CustomerRestController.class, OpenApiTests.ExamplesController.class})
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class OpenApiTests {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @MockitoBean
    private CustomerRestController.Registration registration;

    private ResultActions document;
    private JsonNode api;

    @BeforeAll
    void loadApiDocs() throws Exception {
        document = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk());
        api = mapper.readTree(document.andReturn().getResponse().getContentAsByteArray());
    }

    @Test
    void publishesConfiguredApiInfo(@Autowired Environment environment) throws Exception {
        for (var field : List.of("title", "version", "description", "contact.name", "contact.url")) {
            var expected = environment.getRequiredProperty("springdoc.open-api.info." + field);
            document.andExpect(jsonPath("$.info." + field).value(expected));
        }
        document.andExpect(jsonPath("$.components.responses").doesNotExist());
    }

    @Test
    void customerMetadataIsLimitedToAnnotatedOperations() throws Exception {
        var metrics = "$.paths['/customers'].post['x-techmetrics']";
        document.andExpect(jsonPath(metrics + ".apiDomain").value("CUSTOMER"))
                .andExpect(jsonPath(metrics + ".apiLevel").value("CRITICAL"))
                .andExpect(jsonPath(metrics + ".seasonal").value(false))
                .andExpect(jsonPath("$.paths['/plain'].post['x-techmetrics']").doesNotExist());
    }

    @Test
    void swaggerUiUsesTheLocalDocumentAndEnablesRequestSnippets() throws Exception {
        mvc.perform(get("/v3/api-docs/swagger-config")).andExpect(status().isOk())
                .andExpect(jsonPath("$.showExtensions").value(true))
                .andExpect(jsonPath("$.displayOperationId").value(true))
                .andExpect(jsonPath("$.displayRequestDuration").value(true))
                .andExpect(jsonPath("$.filter").value("true"))
                .andExpect(jsonPath("$.defaultModelExpandDepth").value("2"))
                .andExpect(jsonPath("$.defaultModelsExpandDepth").value("2"))
                .andExpect(jsonPath("$.url").value("/v3/api-docs"));
        var initializer = mvc.perform(get("/swagger-ui/swagger-initializer.js")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(initializer).containsOnlyOnce("requestSnippetsEnabled: true")
                .contains("/v3/api-docs/swagger-config");
    }

    @Test
    void requestOffersExactlyTheMappedVariants() {
        var operation = api.at("/paths/~1customers/post");
        assertThat(operation.path("operationId").asString()).isEqualTo("createCustomer");
        assertThat(operation.path("tags").get(0).asString()).isEqualTo("Customer");
        assertThat(operation.path("summary").asString()).isNotBlank();
        assertThat(operation.path("description").asString()).contains("_discriminator");
        var content = operation.at("/requestBody/content/application~1json");
        assertThat(content.has("example")).isFalse();
        var base = api.at("/components/schemas/CreateCustomerRequest");
        assertThat(base.path("required").get(0).asString()).isEqualTo("_discriminator");
        assertThat(base.at("/discriminator/propertyName").asString()).isEqualTo("_discriminator");
        var mapping = base.at("/discriminator/mapping");
        assertThat(mapping.path("PESSOA_FISICA").asString()).isEqualTo("#/components/schemas/CreateIndividualCustomerRequest");
        assertThat(mapping.path("PESSOA_JURIDICA").asString()).isEqualTo("#/components/schemas/CreateCompanyCustomerRequest");
        assertThat(content.at("/schema/oneOf")).extracting(item -> item.path("$ref").asString())
                .containsExactlyInAnyOrder(mapping.path("PESSOA_FISICA").asString(),
                        mapping.path("PESSOA_JURIDICA").asString());
    }

    @Test
    void responseHasReadOnlyIdentityAndDatesAndOmitsDocuments() throws Exception {
        var schema = "$.components.schemas.CustomerResponse";
        var fields = containsInAnyOrder("id", "name", "type", "createdAt", "updatedAt");
        document.andExpect(jsonPath(schema + ".required").value(fields))
                .andExpect(jsonPath(schema + ".properties.keys()").value(fields))
                .andExpect(jsonPath(schema + ".properties.id.readOnly").value(true))
                .andExpect(jsonPath(schema + ".properties.type.enum").value(containsInAnyOrder("PESSOA_FISICA", "PESSOA_JURIDICA")));
        for (var date : List.of("createdAt", "updatedAt")) {
            document.andExpect(jsonPath(schema + ".properties." + date + ".readOnly").value(true))
                    .andExpect(jsonPath(schema + ".properties." + date + ".format").value("date-time"));
        }
    }

    @Test
    void problemDetailDescribesOptionalErrors() throws Exception {
        var schema = "$.components.schemas.ProblemDetail";
        document.andExpect(jsonPath(schema + ".required").value(containsInAnyOrder("title", "status")))
                .andExpect(jsonPath(schema + ".properties.type.format").value("uri-reference"))
                .andExpect(jsonPath(schema + ".properties.instance.format").value("uri-reference"))
                .andExpect(jsonPath(schema + ".properties.properties").doesNotExist())
                .andExpect(jsonPath(schema + ".properties.errors.type").value("array"))
                .andExpect(jsonPath(schema + ".properties.errors.items.$ref").value("#/components/schemas/ValidationError"))
                .andExpect(jsonPath("$.components.schemas.ValidationError.required")
                        .value(containsInAnyOrder("field", "code", "message")));
    }

    @ParameterizedTest
    @ValueSource(strings = {"pessoa-fisica", "pessoa-juridica"})
    void customerRequestExamplesRoundTripThroughJacksonAndMvc(String name) throws Exception {
        var body = api.at("/paths/~1customers/post/requestBody");
        assertThat(body.path("required").asBoolean()).isTrue();
        var example = body.path("content").path(APPLICATION_JSON_VALUE).path("examples").path(name).path("value");
        var request = mapper.treeToValue(example, CreateCustomerRequest.class);
        assertThat(mapper.readTree(mapper.writeValueAsString(request))).isEqualTo(example);
        var created = api.at("/paths/~1customers/post/responses/201/content/application~1json/examples")
                .path(name).path("value");
        when(registration.register(request)).thenReturn(mapper.treeToValue(created, CustomerResponse.class));
        var response = mvc.perform(post("/customers").contentType(APPLICATION_JSON_VALUE)
                        .content(mapper.writeValueAsBytes(example)))
                .andExpect(status().isCreated()).andReturn().getResponse();
        assertThat(mapper.readTree(response.getContentAsByteArray())).isEqualTo(created);
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"_discriminator\":\"UNKNOWN\"}"})
    void missingOrUnknownDiscriminatorIsRejectedByMvc(String invalid) throws Exception {
        mvc.perform(post("/customers").contentType(APPLICATION_JSON_VALUE).content(invalid))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
        verifyNoInteractions(registration);
    }

    @ParameterizedTest
    @CsvSource({"pessoa-fisica, PESSOA_FISICA", "pessoa-juridica, PESSOA_JURIDICA"})
    void createdExamplesUseTheCustomerResponse(String name, String type) throws Exception {
        var content = "$.paths['/customers'].post.responses['201'].content['application/json']";
        document.andExpect(jsonPath(content + ".schema.$ref").value("#/components/schemas/CustomerResponse"))
                .andExpect(jsonPath(content + ".example").doesNotHaveJsonPath())
                .andExpect(jsonPath(content + ".examples['" + name + "'].value.type").value(type));
    }

    @ParameterizedTest
    @CsvSource({"cpf-invalido, cpf, CPF_INVALIDO", "cnpj-invalido, cnpj, CNPJ_INVALIDO"})
    void businessErrorsIdentifyTheInvalidDocument(String example, String field, String code) throws Exception {
        var content = "$.paths['/customers'].post.responses['422'].content['application/problem+json']";
        var error = content + ".examples['" + example + "'].value.errors[0]";
        document.andExpect(jsonPath(content + ".schema.$ref").value("#/components/schemas/ProblemDetail"))
                .andExpect(jsonPath(content + ".example").doesNotHaveJsonPath())
                .andExpect(jsonPath(content + ".examples['" + example + "'].value.status").value(422))
                .andExpect(jsonPath(error + ".field").value(field))
                .andExpect(jsonPath(error + ".code").value(code))
                .andExpect(jsonPath(error + ".message").isNotEmpty());
    }

    @ParameterizedTest
    @CsvSource({
            "400, BadRequest", "401, Unauthorized", "403, Forbidden", "404, NotFound",
            "405, MethodNotAllowed", "406, NotAcceptable", "409, Conflict", "413, ContentTooLarge",
            "415, UnsupportedMediaType", "422, UnprocessableContent", "500, InternalServerError",
            "503, ServiceUnavailable"
    })
    void eachStatusAnnotationProvidesANamedProblemDetailExample(int statusCode, String name) {
        var response = api.at("/paths/~1defaults/post/responses").path(String.valueOf(statusCode));
        var content = response.path("content").path(APPLICATION_PROBLEM_JSON_VALUE);
        var example = content.path("examples").path(name);
        assertThat(response.path("description").asString()).isNotBlank();
        assertThat(content.at("/schema/$ref").asString()).isEqualTo(ProblemDetailSchema.REF);
        assertThat(content.has("example")).isFalse();
        assertThat(example.path("summary").asString()).isNotBlank();
        assertThat(example.at("/value/status").asInt()).isEqualTo(statusCode);
        assertThat(example.at("/value/title").asString()).isNotBlank();
        assertThat(example.at("/value/detail").asString()).isNotBlank();
    }

    @Test
    void onlyDeclaredErrorsAppearOnEachOperation() throws Exception {
        document.andExpect(jsonPath("$.paths['/customers'].post.responses.keys()")
                        .value(containsInAnyOrder("201", "400", "406", "415", "422", "500")))
                .andExpect(jsonPath("$.paths['/plain'].post.responses.keys()").value(containsInAnyOrder("200")))
                .andExpect(jsonPath("$.paths['/partial'].post.responses['400'].description").value("Corpo inválido."))
                .andExpect(jsonPath("$.paths['/partial'].post.responses['400'].content['application/problem+json']"
                        + ".examples.BadRequest.value.status").value(400))
                .andExpect(jsonPath("$.paths['/partial'].post.responses['415']").doesNotHaveJsonPath());
    }

    @Test
    void mvcStillProducesProblemDetailsWithoutDocumentationAnnotations() throws Exception {
        mvc.perform(post("/plain").contentType(TEXT_PLAIN_VALUE))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Failed to read request"));
        mvc.perform(post("/plain").contentType(APPLICATION_JSON_VALUE).content("{}"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));
        mvc.perform(get("/unknown")).andExpect(status().isNotFound()).andExpect(jsonPath("$.status").value(404));
        mvc.perform(get("/customers")).andExpect(status().isMethodNotAllowed()).andExpect(jsonPath("$.status").value(405));
    }

    @ParameterizedTest
    @CsvSource({"400, corpo-vazio, Corpo ausente", "415, formato-xml, XML não suportado"})
    void localExamplesKeepTheProblemDetailSchema(int statusCode, String name, String title) throws Exception {
        var response = "$.paths['/examples'].post.responses['" + statusCode + "']";
        var content = response + ".content['application/problem+json']";
        var example = content + ".examples['" + name + "'].value";
        document.andExpect(jsonPath(response + ".$ref").doesNotHaveJsonPath())
                .andExpect(jsonPath(response + ".description").isNotEmpty())
                .andExpect(jsonPath(content + ".schema.$ref").value("#/components/schemas/ProblemDetail"))
                .andExpect(jsonPath(content + ".example").doesNotHaveJsonPath())
                .andExpect(jsonPath(example + ".status").value(statusCode))
                .andExpect(jsonPath(example + ".title").value(title));
    }

    @TestComponent
    @RestController
    static class ExamplesController {
        @PostMapping(value = "/plain", consumes = TEXT_PLAIN_VALUE)
        ResponseEntity<Void> plain(@RequestBody String body) {
            return ResponseEntity.ok().build();
        }

        @PostMapping(value = "/partial", consumes = APPLICATION_JSON_VALUE)
        @ApiBadRequest(description = "Corpo inválido.")
        ResponseEntity<Void> partial(@RequestBody String body) {
            return ResponseEntity.noContent().build();
        }

        @PostMapping("/defaults")
        @ApiBadRequest
        @ApiUnauthorized
        @ApiForbidden
        @ApiNotFound
        @ApiMethodNotAllowed
        @ApiNotAcceptable
        @ApiConflict
        @ApiContentTooLarge
        @ApiUnsupportedMediaType
        @ApiUnprocessableContent
        @ApiInternalServerError
        @ApiServiceUnavailable
        ResponseEntity<Void> defaults() {
            return ResponseEntity.noContent().build();
        }

        @PostMapping(value = "/examples", consumes = APPLICATION_JSON_VALUE)
        @ApiBadRequest(description = "Informe o corpo.", content = @Content(
                mediaType = APPLICATION_PROBLEM_JSON_VALUE,
                schema = @Schema(implementation = ProblemDetailSchema.class),
                examples = @ExampleObject(name = "corpo-vazio", value = """
                        {"status": 400, "title": "Corpo ausente"}
                        """)))
        @ApiUnsupportedMediaType(content = @Content(
                mediaType = APPLICATION_PROBLEM_JSON_VALUE,
                schema = @Schema(implementation = ProblemDetailSchema.class),
                examples = @ExampleObject(name = "formato-xml", value = """
                        {"status": 415, "title": "XML não suportado"}
                        """)))
        ResponseEntity<Void> create(@RequestBody String body) {
            return ResponseEntity.noContent().build();
        }
    }
}
