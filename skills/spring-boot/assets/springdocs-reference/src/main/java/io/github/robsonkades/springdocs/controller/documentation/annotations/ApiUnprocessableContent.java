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
@ApiResponse(responseCode = "422")
public @interface ApiUnprocessableContent {

    @AliasFor(annotation = ApiResponse.class)
    String description() default "Os dados enviados não atendem às regras da operação.";

    @AliasFor(annotation = ApiResponse.class)
    Content[] content() default @Content(
            mediaType = APPLICATION_PROBLEM_JSON_VALUE,
            schema = @Schema(implementation = ProblemDetailSchema.class),
            examples = @ExampleObject(name = "UnprocessableContent", summary = "Dados inválidos", value = """
                    {
                      "type": "about:blank",
                      "title": "Unprocessable Content",
                      "status": 422,
                      "detail": "Confira os dados informados e tente novamente."
                    }
                    """));

    @AliasFor(annotation = ApiResponse.class)
    String ref() default "";
}
