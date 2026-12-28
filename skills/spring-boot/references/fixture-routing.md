# Select one executable example by claim

ONLY open a matching example for the reuse, example or reproduction task defined in the root.
Read the linked entry first. Inspect the named implementation and its corresponding tests
before adapting the mechanism. When two claims require different fixtures, keep their
evidence separate. For each selected project read its POM before resolving dependencies.
For behavior, inspect only the corresponding production sources, test classes and
configuration resources beneath its src directory. For execution include that entire
tree. Check discovery against this table before accepting a run.

| Claim                                                                                 | Mandatory entry                                                            | Expected executions |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------- |
| Inward dependency guard, composition or the cost of bypassing the transaction wrapper | Boundary `assets/boundary-fixture/README.md`                               | 12                  |
| Shared fake/JDBC contract or two drivers of the same authorized operation             | Contract `assets/contract-fixture/README.md`                               | 19                  |
| Stale edit, optimistic race or rollback after flush                                   | Persistence `assets/persistence-fixture/README.md`                         | 9                   |
| MVC and JPA slices versus commit and duplicate behavior through the real chain        | Harness `assets/harness-fixture/README.md`                                 | 9                   |
| Parentage over MVC, async execution and managed HTTP                                  | Observation `assets/observation-fixture/README.md`                         | 2                   |
| Full Customer API, polymorphic search, PATCH, async or shared errors                  | Customer `assets/customer-reference/README.md`                             | 126                 |
| Proposed registration, composed responses, `x-techmetrics` or request snippets        | Springdocs POM `assets/springdocs-reference/pom.xml` and the section below | 35                  |

## Springdocs only

Read the contract `assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/CustomerApi.java`,
test adapter `assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/CustomerRestController.java`
and emission assertions `assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/OpenApiTests.java`.
Follow only the affected annotations, examples and models. For extension metadata trace
the customizer `assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/TechMetricsExtensionCustomizer.java`.
For requested UI snippets inspect the transformer `assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/SwaggerSnippetsTransformer.java`
and its tests `assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/controller/documentation/SwaggerSnippetsTransformerTest.java`.
The controller and registration substitute are test-only. A proposed 201 or 422 contract
cannot establish registration, persistence or exception handling in a deployed service.

## Execute only within the authorized mode

Use Java 25 and Maven 3.9.x. Springdocs uses Boot 4.2.1 and springdoc 3.2.1. All other
fixtures use Boot 4.1.1. Customer uses springdoc 3.1.1. Keep each POM intact.
Copy only `pom.xml` and `src/` to a fresh temporary directory for each project.
Remove inherited application configuration, credentials, agents and exporter settings
from the child environment. [Check isolation](testing/context-and-services.md) before DDL.
NEVER build under an installed skill or change the target toolchain to run a fixture.

Run `mvn -B -ntp verify` in the copy. Add `-o` only with a complete dependency cache.
Count fresh Surefire results against the selected row. Explain every failure, error,
skip or discovery difference. State the mechanism tested and the target behavior
that still requires verification. Documentation requests alone do not authorize these runs.
