package io.github.robsonkades.springdocs.controller.documentation;

import io.github.robsonkades.springdocs.controller.documentation.annotations.TechMetricsExtension;
import io.swagger.v3.oas.models.Operation;
import org.springdoc.core.customizers.GlobalOperationCustomizer;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;

import java.util.Map;

@Component
class TechMetricsExtensionCustomizer implements GlobalOperationCustomizer {

    @Override
    public Operation customize(Operation operation, HandlerMethod handlerMethod) {
        var metrics = handlerMethod.getMethodAnnotation(TechMetricsExtension.class);
        if (metrics != null) {
            operation.addExtension("x-techmetrics", Map.of(
                    "apiDomain", metrics.apiDomain(),
                    "apiLevel", metrics.apiLevel(),
                    "seasonal", metrics.seasonal()));
        }
        return operation;
    }
}
