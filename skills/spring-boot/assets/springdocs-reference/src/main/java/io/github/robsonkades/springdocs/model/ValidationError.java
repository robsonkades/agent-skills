package io.github.robsonkades.springdocs.model;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Erro de validação de um campo da requisição.", requiredProperties = {"field", "code", "message"})
public record ValidationError(
        @Schema(description = "Nome do campo no JSON da requisição.", example = "cpf")
        String field,

        @Schema(description = "Código que identifica a regra de validação violada.", example = "CPF_INVALIDO")
        String code,

        @Schema(description = "Orientação para corrigir o campo.", example = "Confira os dígitos verificadores do CPF.")
        String message
) {}
