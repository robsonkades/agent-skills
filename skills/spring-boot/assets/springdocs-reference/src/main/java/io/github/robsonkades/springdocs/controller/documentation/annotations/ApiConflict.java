package io.github.robsonkades.springdocs.controller.documentation.annotations;

import io.github.robsonkades.springdocs.controller.documentation.ProblemDetailSchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import org.springframework.core.annotation.AliasFor;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import static org.springframework.http.MediaType.APPLICATION_PROBLEM_JSON_VALUE;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@ApiResponse(responseCode = "409")
public @interface ApiConflict {

    @AliasFor(annotation = ApiResponse.class)
    String description() default "A requisição conflita com o estado atual do recurso.";

    @AliasFor(annotation = ApiResponse.class)
    Content[] content() default @Content(
            mediaType = APPLICATION_PROBLEM_JSON_VALUE,
            schema = @Schema(implementation = ProblemDetailSchema.class),
            examples = @ExampleObject(name = "Conflict", summary = "Registro duplicado", value = """
                    {
                      "type": "about:blank",
                      "title": "Conflict",
                      "status": 409,
                      "detail": "Já existe um registro com o identificador informado."
                    }
                    """));

    @AliasFor(annotation = ApiResponse.class)
    String ref() default "";
}
