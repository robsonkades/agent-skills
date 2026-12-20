package io.github.robsonkades.springdocs.controller.documentation;

import io.github.robsonkades.springdocs.model.ValidationError;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(name = "ProblemDetail", description = "Detalhes do erro HTTP conforme a RFC 9457.", requiredProperties = {"title", "status"})
public record ProblemDetailSchema(

        @Schema(format = "uri-reference", description = "URI que identifica o tipo de problema. O valor padrão é about:blank.")
        String type,

        @Schema(description = "Resumo do problema.")
        String title,

        @Schema(description = "Código HTTP da resposta.")
        int status,

        @Schema(description = "Explicação desta ocorrência.")
        String detail,

        @Schema(format = "uri-reference", description = "URI que identifica esta ocorrência do problema.")
        String instance,

        @Schema(description = "Erros de validação associados aos campos da requisição.")
        List<ValidationError> errors
) {
    public static final String REF = "#/components/schemas/ProblemDetail";
}
