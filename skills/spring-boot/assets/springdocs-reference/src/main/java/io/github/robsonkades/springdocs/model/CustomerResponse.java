package io.github.robsonkades.springdocs.model;

import io.swagger.v3.oas.annotations.media.Schema;

import static io.swagger.v3.oas.annotations.media.Schema.AccessMode.READ_ONLY;

@Schema(description = "Dados do cliente cadastrado. A resposta omite o CPF e o CNPJ.",
        requiredProperties = {"id", "name", "type", "createdAt", "updatedAt"})
public record CustomerResponse(

        @Schema(description = "Identificador atribuído ao cliente.", accessMode = READ_ONLY, example = "cli_123")
        String id,

        @Schema(description = "Nome completo ou razão social do cliente.", example = "Ana Silva")
        String name,

        @Schema(description = "Tipo de pessoa informado em `_discriminator` no cadastro.",
                allowableValues = {"PESSOA_FISICA", "PESSOA_JURIDICA"}, example = "PESSOA_FISICA")
        String type,

        @Schema(description = "Data e hora do cadastro.", accessMode = READ_ONLY,
                format = "date-time", example = "2026-01-15T14:30:00Z")
        String createdAt,

        @Schema(description = "Data e hora da última atualização.", accessMode = READ_ONLY,
                format = "date-time", example = "2026-01-15T14:30:00Z")
        String updatedAt
) {}
