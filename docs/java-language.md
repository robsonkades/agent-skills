# Java language migration

Use `java-language` for Java source and JDK API decisions. The
[entrypoint](../skills/java-language/SKILL.md) resolves the project release and routes
each affected contract to a local guide. The 33 former package names remain searchable.
Ordinary installation requires no additional skill.

## Changes in 1.1.0

- For existing modules preserve the effective compiler target and supported runtimes.
  Standalone examples with no specified target use Java 25 without preview.
- Start Java source work with [modern Java](../skills/java-language/references/modern-java.md).
  For shared state, tasks and context also use the
  [concurrency checks](../skills/java-language/references/concurrency.md).
  The entrypoint links every guide directly. Replace bookmarks to removed catalogues
  and examples with the corresponding topic below.
- The build and security routes now focus on Java compilation, API compatibility and
  JDK trust boundaries. Use the framework specialist for Spring configuration. The
  [password migration regression](../evals/fixtures/java-language/password-migration.md)
  and its external dependencies are outside the installed skill.
- The eight suggestions cover concurrency, performance, memory, JVM execution, testing,
  DDD, Spring and design patterns. `--with-suggests` no longer brings in architecture
  governance, database performance, distributed systems, JVM platform, engineering
  workflow or enterprise application architecture through this skill. Existing companions
  stay installed. Preview the selected graph before opting in.

## Existing installations

1. Check the agent and scope with `agent-skills list`. Inspect `skills.lock`, scripts
   and installed dependents for the names in the table below. Back up local edits.
2. Replace the old package names in install lists with `java-language` once.
   For example, preview a Codex project install with
   `agent-skills install java-language --project --agent codex --dry-run`.
   Use the same scope and agent when installing. For Claude Code use `--agent claude`.
3. Update or reinstall packages that still require the old names before removing
   those installations. The [component and release guide](architecture-governance.md)
   now suggests `java-language`. Check that the lockfile and installed dependents reflect
   the change. Keep the original registry revision available to reproduce older pins.
4. Verify the new entrypoint and the relevant topic files, then uninstall only the
   obsolete packages managed in that scope. For example, if no remaining package
   requires it, run `agent-skills uninstall java-clean-code --project --agent codex`.
   Review the resulting lockfile diff. Preserve locally edited files.

The former names are search keywords. They no longer resolve as install targets
in the current index. An update cannot rename installations or rewrite old pins.
If a project must reproduce an old lockfile, keep it on its matching registry
revision until the project can migrate.

## Maintainer checks

From the repository root, run the migration test after the workspace build. It checks
both projected agent layouts, direct Markdown routes and reachable probe inputs.
Use a JDK 25 toolchain for the separate executable checks. The typed-ID probe also
requires a POSIX shell such as Git Bash on Windows.

```sh
node --test --test-name-pattern="^each java-language migration" scripts/java-language.test.mjs
node scripts/check-java-language-examples.mjs
sh skills/java-language/scripts/primitive-obsession/verify.sh
```

The Java check extracts the shipped code blocks, compiles them with preview disabled
for their declared releases and runs them with assertions enabled. It also runs the
object, temporal and filter probes. A newer runtime executing older bytecode does
not verify that older runtime. The synthetic password check has separate prerequisites.

## Topic map

<!-- routes -->

| Former package                           | Local guide                                                                                                             |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `java-annotations`                       | [Java Annotations](../skills/java-language/references/annotations/guide.md)                                             |
| `java-api-design`                        | [Java API Design](../skills/java-language/references/api-design/guide.md)                                               |
| `java-application-security-basics`       | [Java Application Security Basics](../skills/java-language/references/application-security-basics/guide.md)             |
| `java-build-and-dependencies`            | [Java Build and Dependencies](../skills/java-language/references/build-and-dependencies/guide.md)                       |
| `java-clean-code`                        | [Java Clean Code](../skills/java-language/references/clean-code/guide.md)                                               |
| `java-code-smells`                       | [Java Code Smells](../skills/java-language/references/code-smells/guide.md)                                             |
| `java-cohesion-coupling`                 | [Java Cohesion and Coupling](../skills/java-language/references/cohesion-coupling/guide.md)                             |
| `java-composition-over-inheritance`      | [Composition over Inheritance](../skills/java-language/references/composition-over-inheritance/guide.md)                |
| `java-date-and-time`                     | [Java Date and Time](../skills/java-language/references/date-and-time/guide.md)                                         |
| `java-defensive-programming`             | [Java Defensive Programming](../skills/java-language/references/defensive-programming/guide.md)                         |
| `java-dependency-inversion`              | [Java Dependency Inversion](../skills/java-language/references/dependency-inversion/guide.md)                           |
| `java-design-by-contract`                | [Java Design by Contract](../skills/java-language/references/design-by-contract/guide.md)                               |
| `java-dry-kiss-yagni`                    | [DRY, KISS and YAGNI as Economic Decisions](../skills/java-language/references/dry-kiss-yagni/guide.md)                 |
| `java-enums`                             | [Java Enums](../skills/java-language/references/enums/guide.md)                                                         |
| `java-exception-design`                  | [Java Exception Design](../skills/java-language/references/exception-design/guide.md)                                   |
| `java-fluent-apis`                       | [Java Fluent APIs](../skills/java-language/references/fluent-apis/guide.md)                                             |
| `java-generics`                          | [Java Generics](../skills/java-language/references/generics/guide.md)                                                   |
| `java-immutability`                      | [Java Immutability](../skills/java-language/references/immutability/guide.md)                                           |
| `java-lambdas-and-functional-interfaces` | [Java Lambdas and Functional Interfaces](../skills/java-language/references/lambdas-and-functional-interfaces/guide.md) |
| `java-law-of-demeter`                    | [Java Law of Demeter](../skills/java-language/references/law-of-demeter/guide.md)                                       |
| `java-null-safety`                       | [Java Null Safety](../skills/java-language/references/null-safety/guide.md)                                             |
| `java-numeric-types`                     | [Java Numeric Types](../skills/java-language/references/numeric-types/guide.md)                                         |
| `java-object-construction`               | [Java Object Construction](../skills/java-language/references/object-construction/guide.md)                             |
| `java-object-contracts`                  | [Java Object Contracts](../skills/java-language/references/object-contracts/guide.md)                                   |
| `java-optional`                          | [Java Optional](../skills/java-language/references/optional/guide.md)                                                   |
| `java-refactoring`                       | [Java Refactoring](../skills/java-language/references/refactoring/guide.md)                                             |
| `java-resource-management`               | [Java Resource Management](../skills/java-language/references/resource-management/guide.md)                             |
| `java-serialization-hardening`           | [Java Serialization Hardening](../skills/java-language/references/serialization-hardening/guide.md)                     |
| `java-solid`                             | [Java SOLID Review](../skills/java-language/references/solid/guide.md)                                                  |
| `java-streams`                           | [Java Streams](../skills/java-language/references/streams/guide.md)                                                     |
| `java-strings-and-text`                  | [Java Strings and Text](../skills/java-language/references/strings-and-text/guide.md)                                   |
| `java-tell-dont-ask`                     | [Java Tell, Don't Ask](../skills/java-language/references/tell-dont-ask/guide.md)                                       |
| `refactoring-automation`                 | [Refactoring Automation](../skills/java-language/references/refactoring-automation/guide.md)                            |
