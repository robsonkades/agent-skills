package io.github.robsonkades.springdocs.controller.documentation;

import org.springdoc.core.properties.SwaggerUiConfigParameters;
import org.springdoc.core.properties.SwaggerUiConfigProperties;
import org.springdoc.core.properties.SwaggerUiOAuthProperties;
import org.springdoc.core.providers.ObjectMapperProvider;
import org.springdoc.webmvc.ui.SwaggerIndexPageTransformer;
import org.springdoc.webmvc.ui.SwaggerWelcomeCommon;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.regex.Pattern;

@Component
@ConditionalOnProperty(name = {"springdoc.api-docs.enabled", "springdoc.swagger-ui.enabled"}, matchIfMissing = true)
class SwaggerSnippetsTransformer extends SwaggerIndexPageTransformer {

    private static final Pattern INITIALIZER = Pattern.compile("\\bSwaggerUIBundle\\s*\\(\\s*\\{");

    SwaggerSnippetsTransformer(SwaggerUiConfigProperties ui, SwaggerUiOAuthProperties oauth,
                               SwaggerWelcomeCommon welcome, ObjectMapperProvider mapper) {
        super(ui, oauth, welcome, mapper);
    }

    @Override
    protected String defaultTransformations(SwaggerUiConfigParameters parameters, InputStream input) throws IOException {
        return enableSnippets(super.defaultTransformations(parameters, input));
    }

    // The pinned springdoc release has no requestSnippetsEnabled property.
    // Reject an unexpected webjar layout instead of shipping a silently disabled feature.
    static String enableSnippets(String initializer) {
        var match = INITIALIZER.matcher(initializer);
        if (!match.find()) {
            throw new IllegalStateException("Swagger UI initializer missing. Check the webjar version.");
        }
        int insertion = match.end();
        if (match.find() || initializer.contains("requestSnippetsEnabled")) {
            throw new IllegalStateException("Ambiguous Swagger UI initializer or existing snippet setting.");
        }
        return initializer.substring(0, insertion) + "\n    requestSnippetsEnabled: true,"
                + initializer.substring(insertion);
    }
}
