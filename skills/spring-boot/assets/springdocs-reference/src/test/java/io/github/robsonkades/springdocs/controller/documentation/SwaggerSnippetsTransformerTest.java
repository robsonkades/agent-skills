package io.github.robsonkades.springdocs.controller.documentation;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

class SwaggerSnippetsTransformerTest {
    @Test
    void preservesConfigurationAcrossWhitespaceChanges() {
        String initializer = "window.ui = SwaggerUIBundle (\n { configUrl: '/docs', oauth2RedirectUrl: '/login' });";
        assertThat(SwaggerSnippetsTransformer.enableSnippets(initializer))
                .isEqualTo("window.ui = SwaggerUIBundle (\n {\n    requestSnippetsEnabled: true,"
                        + " configUrl: '/docs', oauth2RedirectUrl: '/login' });");
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "otherSwaggerUIBundle({})",
            "SwaggerUIBundle({}); SwaggerUIBundle({})",
            "SwaggerUIBundle({requestSnippetsEnabled: false})"
    })
    void rejectsChangedOrConflictingInitializers(String initializer) {
        assertThatIllegalStateException()
                .isThrownBy(() -> SwaggerSnippetsTransformer.enableSnippets(initializer));
    }
}
