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

@Component
@ConditionalOnProperty(name = {"springdoc.api-docs.enabled", "springdoc.swagger-ui.enabled"}, matchIfMissing = true)
class SwaggerSnippetsTransformer extends SwaggerIndexPageTransformer {

    SwaggerSnippetsTransformer(SwaggerUiConfigProperties ui, SwaggerUiOAuthProperties oauth,
                               SwaggerWelcomeCommon welcome, ObjectMapperProvider mapper) {
        super(ui, oauth, welcome, mapper);
    }

    @Override
    protected String defaultTransformations(SwaggerUiConfigParameters parameters, InputStream input) throws IOException {
        // Keep springdoc's config URL and OAuth/CSRF handling in the bundled UI initializer.
        return super.defaultTransformations(parameters, input)
                .replace("SwaggerUIBundle({", "SwaggerUIBundle({\n    requestSnippetsEnabled: true,");
    }
}
