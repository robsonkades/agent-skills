package io.github.robsonkades.springdocs.model;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import io.swagger.v3.oas.annotations.media.DiscriminatorMapping;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.SchemaProperty;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "_discriminator")
@JsonSubTypes({
        @JsonSubTypes.Type(value = CreateCustomerRequest.Individual.class, name = "PESSOA_FISICA"),
        @JsonSubTypes.Type(value = CreateCustomerRequest.Company.class, name = "PESSOA_JURIDICA")
})
@Schema(
        description = "Dados para o cadastro de uma pessoa física ou jurídica.",
        discriminatorProperty = "_discriminator",
        discriminatorMapping = {
                @DiscriminatorMapping(value = "PESSOA_FISICA", schema = CreateCustomerRequest.Individual.class),
                @DiscriminatorMapping(value = "PESSOA_JURIDICA", schema = CreateCustomerRequest.Company.class)
        },
        requiredProperties = "_discriminator")
@SchemaProperty(name = "_discriminator", schema = @Schema(type = "string", description = "Selecione PESSOA_FISICA para enviar CPF ou PESSOA_JURIDICA para enviar CNPJ.", allowableValues = {"PESSOA_FISICA", "PESSOA_JURIDICA"}))
public sealed interface CreateCustomerRequest {

    @Schema(name = "CreateIndividualCustomerRequest", description = "Cadastro de pessoa física com CPF.")
    @SchemaProperty(name = "_discriminator", schema = @Schema(type = "string", allowableValues = "PESSOA_FISICA", example = "PESSOA_FISICA"))
    record Individual(
            @Schema(description = "Nome completo da pessoa física.", requiredMode = REQUIRED, minLength = 1, example = "Ana Silva")
            String name,

            @Schema(description = "CPF com 11 dígitos, sem pontos ou hífen.", requiredMode = REQUIRED, minLength = 11, maxLength = 11, pattern = "^[0-9]{11}$", example = "52998224725")
            String cpf
    ) implements CreateCustomerRequest {}

    @Schema(name = "CreateCompanyCustomerRequest", description = "Cadastro de pessoa jurídica com CNPJ.")
    @SchemaProperty(name = "_discriminator", schema = @Schema(type = "string", allowableValues = "PESSOA_JURIDICA", example = "PESSOA_JURIDICA"))
    record Company(
            @Schema(description = "Razão social da pessoa jurídica.", requiredMode = REQUIRED, minLength = 1, example = "Aurora Comércio Ltda.")
            String name,

            @Schema(description = "CNPJ sem pontuação. Use 12 letras maiúsculas ou números e dois dígitos finais.", requiredMode = REQUIRED, minLength = 14, maxLength = 14, pattern = "^[A-Z0-9]{12}[0-9]{2}$", example = "12ABC34501DE35")
            String cnpj
    ) implements CreateCustomerRequest {}
}
