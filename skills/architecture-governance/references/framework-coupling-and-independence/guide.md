# Enforce an explicit framework boundary

Confirm which layers, packages, generated classes and dependency kinds the standard covers.
Check resolved framework versions and actual namespaces. Do not impose a framework-free
domain, separate persistence model or annotation ban from personal preference.

## Java example

Use this JUnit Jupiter test with compatible ArchUnit core on the test classpath.
The example uses ArchUnit 1.5.0 and Java 17 source syntax. Import every required
production output. Replace the expected type in each module from the build inventory.
Keep the list independent of the observed imports. Use separate tests for separately
governed policies.

```java
package com.acme.architecture;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ArchitectureTest {
    private static JavaClasses production() {
        var classes = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("com.acme");
        for (String required : new String[]{
                "com.acme.orders.domain.Order",
                "com.acme.billing.domain.Invoice"}) {
            assertTrue(classes.stream().anyMatch(c -> c.getName().equals(required)),
                    "Missing production type " + required);
        }
        return classes;
    }

    @Test
    void domainAvoidsListedInfrastructure() {
        var classes = production();
        var domain = resideInAPackage("..domain..");
        assertTrue(classes.stream().anyMatch(domain), "No domain classes imported");
        noClasses().that(domain).should().dependOnClassesThat()
                .resideInAnyPackage("..persistence..", "org.springframework..",
                        "jakarta.persistence..", "jakarta.servlet..")
                .check(classes);
    }

    @Test
    void topLevelPackagesHaveNoCycles() {
        slices().matching("com.acme.(*)..").should().beFreeOfCycles().check(production());
    }
}
```

Run the existing test task, for example `./mvnw -Dtest=ArchitectureTest test` or
`./gradlew test --tests com.acme.architecture.ArchitectureTest` in the owning project.
Confirm both methods ran. In multi-project builds choose the actual verification module
and include its production dependencies. Do not disable empty-rule failures.

| Isolated fixture                                                  | Required observation                               |
| ----------------------------------------------------------------- | -------------------------------------------------- |
| Order and Invoice have only allowed fields                        | Both tests pass                                    |
| Order has a field of type `com.acme.orders.persistence.Store`     | Dependency test fails naming the forbidden edge    |
| Order refers to Invoice and Invoice refers to Order               | Cycle test fails naming both slices                |
| Remove only Billing output from an otherwise valid test classpath | Coverage fails for Invoice before claiming success |
| Restore both valid outputs                                        | Both tests pass again                              |

The presence checks prove participation. Compare outputs, exclusions and package roots
against the complete build inventory as well. A new module requires a coverage update.
If the rule permits JPA, remove that ban explicitly. If it bans Jackson, cover the actual
`com.fasterxml.jackson` and `tools.jackson` namespaces in use. A raw return-type check
misses wrappers such as `List<Entity>`. Check generic dependencies and serialized payloads
when the rule concerns leakage. Static imports cannot prove proxy behavior, table ownership
or access via reflection. Require a behavioral check for those claims.
