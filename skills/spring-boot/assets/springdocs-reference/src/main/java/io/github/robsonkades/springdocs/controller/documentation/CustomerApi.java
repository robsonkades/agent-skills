package io.github.robsonkades.springdocs.controller.documentation;

import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiBadRequest;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiCreated;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiInternalServerError;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiNotAcceptable;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiRequestBody;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiUnprocessableContent;
import io.github.robsonkades.springdocs.controller.documentation.annotations.ApiUnsupportedMediaType;
import io.github.robsonkades.springdocs.controller.documentation.annotations.TechMetricsExtension;
import io.github.robsonkades.springdocs.model.CreateCustomerRequest;
import io.github.robsonkades.springdocs.model.CustomerResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;

import static org.springframework.http.MediaType.APPLICATION_PROBLEM_JSON_VALUE;

@RequestMapping("/customers")
@Tag(name = "Customer", description = "Cadastro de pessoas físicas e jurídicas")
public interface CustomerApi {

    @PostMapping
    @TechMetricsExtension(apiDomain = "CUSTOMER", apiLevel = "CRITICAL")
    @Operation(
            operationId = "createCustomer",
            summary = "Cadastrar cliente",
            description = """
                    Use `_discriminator` para escolher os dados do cadastro.

                    * `PESSOA_FISICA` exige o nome completo em `name` e o CPF em `cpf`.
                    * `PESSOA_JURIDICA` exige a razão social em `name` e o CNPJ em `cnpj`.

                    A resposta identifica o tipo de pessoa em `type` e inclui o identificador e as datas do cadastro.
                    """)
    @ApiRequestBody(
            description = "Envie o documento como texto, sem pontuação, preservando os zeros à esquerda.",
            content = @Content(
                    schema = @Schema(oneOf = {CreateCustomerRequest.Individual.class, CreateCustomerRequest.Company.class}),
                    examples = {
                            @ExampleObject(name = "pessoa-fisica", summary = "Pessoa física com CPF",
                                    description = "Informe o nome completo e os 11 dígitos do CPF.",
                                    value = CustomerApiExamples.INDIVIDUAL_REQUEST),
                            @ExampleObject(name = "pessoa-juridica", summary = "Pessoa jurídica com CNPJ",
                                    description = "Informe a razão social e o CNPJ numérico ou alfanumérico.",
                                    value = CustomerApiExamples.COMPANY_REQUEST)
                    }))
    @ApiCreated(
            description = "Cliente cadastrado com sucesso.",
            content = @Content(examples = {
                    @ExampleObject(name = "pessoa-fisica", summary = "Pessoa física cadastrada",
                            description = "O campo name contém o nome completo. A resposta omite o CPF.",
                            value = CustomerApiExamples.INDIVIDUAL_RESPONSE),
                    @ExampleObject(name = "pessoa-juridica", summary = "Pessoa jurídica cadastrada",
                            description = "O campo name contém a razão social. A resposta omite o CNPJ.",
                            value = CustomerApiExamples.COMPANY_RESPONSE)
            }))
    @ApiBadRequest(description = "Corpo ausente ou ilegível. Confira a sintaxe e os tipos dos campos.")
    @ApiNotAcceptable
    @ApiUnsupportedMediaType
    @ApiUnprocessableContent(
            description = "O documento informado não é válido para o cadastro.",
            content = @Content(
                    mediaType = APPLICATION_PROBLEM_JSON_VALUE,
                    schema = @Schema(implementation = ProblemDetailSchema.class),
                    examples = {
                            @ExampleObject(name = "cpf-invalido", summary = "CPF inválido",
                                    description = "Os dígitos verificadores não correspondem à base do CPF.",
                                    value = CustomerApiExamples.INVALID_CPF),
                            @ExampleObject(name = "cnpj-invalido", summary = "CNPJ inválido",
                                    description = "Os dígitos verificadores não correspondem à base do CNPJ.",
                                    value = CustomerApiExamples.INVALID_CNPJ)
                    }))
    @ApiInternalServerError
    ResponseEntity<CustomerResponse> create(@RequestBody CreateCustomerRequest customer);
}
