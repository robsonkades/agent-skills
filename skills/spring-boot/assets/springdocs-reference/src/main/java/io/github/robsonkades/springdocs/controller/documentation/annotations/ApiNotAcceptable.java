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
@ApiResponse(responseCode = "406")
public @interface ApiNotAcceptable {

    @AliasFor(annotation = ApiResponse.class)
    String description() default "O cabeçalho `Accept` é inválido ou incompatível com os formatos da resposta.";

    @AliasFor(annotation = ApiResponse.class)
    Content[] content() default @Content(
            mediaType = APPLICATION_PROBLEM_JSON_VALUE,
            schema = @Schema(implementation = ProblemDetailSchema.class),
            examples = @ExampleObject(name = "NotAcceptable", summary = "Cabeçalho Accept inválido", value = """
                    {
                      "type": "about:blank",
                      "title": "Not Acceptable",
                      "status": 406,
                      "detail": "Could not parse Accept header."
                    }
                    """));

    @AliasFor(annotation = ApiResponse.class)
    String ref() default "";
}
