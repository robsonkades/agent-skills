# Skill catalog

Each package includes its entrypoint, local guides and any examples or checks it
needs. Start with [one skill](README.md#install-your-first-skill) or preview the
entire catalog below. Remove names you do not need. The official packages have
no dependencies on each other.

```bash
npx @jvm-expert/agent-skills install architecture database development java spring-boot --project --agent codex --dry-run
```

## Choose by decision

| If the request mentions…   | Choose based on what needs proof                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| A slow Spring endpoint     | `spring-boot` for wiring and interceptors, `database` for the emitted SQL and pool waits, `java` for JVM profiles and GC pauses.            |
| Locks or timeouts          | `java` for a local executor, `database` for a blocked transaction, `architecture` for a lease or retry across processes.                    |
| A failing integration test | `java` for test isolation and fixture lifetime, `spring-boot` for a test slice, bean override or cached application context.                |
| A migration                | `architecture` for service ownership, `database` for schema changes and recovery, `development` for the release plan and rollback criteria. |
| A review                   | `development` for the review process or a skill audit. Choose the technical package for a specific design or runtime question.              |

## Packages

### A. Architecture

#### `architecture` — v4.1.0

[Architecture](skills/architecture/SKILL.md) covers
[application boundaries](skills/architecture/references/application.md),
[DDD](skills/architecture/references/ddd.md),
[GoF patterns](skills/architecture/references/patterns.md),
[distributed systems](skills/architecture/references/distributed.md) and
[governance](skills/architecture/references/governance.md).
Start here for ownership, invariants, failure guarantees and ADRs.

### B. Databases

#### `database` — v4.1.0

[Database](skills/database/SKILL.md) covers physical schemas, query plans,
indexes, locking, transaction isolation, ORM query counts, connection pools and
online migrations in PostgreSQL, MySQL/InnoDB and SQL Server.

### C. Development

#### `development` — v3.1.0

[Development](skills/development/SKILL.md) covers scoping, planning, debugging,
implementation, verification, code review and handoff. Its
[skill engineering guides](skills/development/SKILL.md#skill-engineering)
cover creating, auditing, refactoring and evaluating coding-agent skills.

### D. Java and the JVM

#### `java` — v5.2.0

[Java](skills/java/SKILL.md) covers [language and JDK APIs](skills/java/references/language.md),
[concurrency](skills/java/references/concurrency.md), [testing](skills/java/references/testing.md)
and [performance](skills/java/references/performance.md).
[Java Code Craft](skills/java/SKILL.md#java-code-craft) adds conventions for writing
and reviewing source, APIs, concurrent code and tests. For runtime issues, choose
[memory and GC](skills/java/references/memory-gc.md), [JIT and execution](skills/java/references/execution.md)
or [platform diagnostics](skills/java/references/platform.md).

### E. Spring Boot

#### `spring-boot` — v3.2.0

[Spring Boot](skills/spring-boot/SKILL.md) covers Boot 4 service configuration, MVC,
JPA, transactions, security, events, HTTP clients, observability, integration tests
and [OpenAPI documentation](skills/spring-boot/references/web/complete-api-documentation.md).

## Migrating from an older catalog

The [v2.5.0 release](https://github.com/robsonkades/agent-skills/releases/tag/v2.5.0)
consolidated 16 skills into five. Former names remain search keywords. A search
result gives you the replacement name to install. `update` changes a version
under the same name. It cannot rename an installation.

| Current package | Replaces                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `architecture`  | [enterprise-application-architecture](registry/MIGRATIONS.md#enterprise-application-architecture), [java-ddd](registry/MIGRATIONS.md#java-ddd), [gof-design-patterns](registry/MIGRATIONS.md#gof-design-patterns), [distributed-systems](registry/MIGRATIONS.md#distributed-systems), [architecture-governance](registry/MIGRATIONS.md#architecture-governance)                                                           |
| `database`      | [database-performance](registry/MIGRATIONS.md#database-performance)                                                                                                                                                                                                                                                                                                                                                       |
| `development`   | [engineering-workflow and skill-engineering](registry/MIGRATIONS.md#development)                                                                                                                                                                                                                                                                                                                                          |
| `java`          | [java-language](registry/MIGRATIONS.md#java-language), [java-concurrency](registry/MIGRATIONS.md#java-concurrency), [java-testing-strategy](registry/MIGRATIONS.md#java-testing-strategy), [java-performance](registry/MIGRATIONS.md#java-performance), [jvm-memory-gc](registry/MIGRATIONS.md#jvm-memory-gc), [jvm-execution](registry/MIGRATIONS.md#jvm-execution), [jvm-platform](registry/MIGRATIONS.md#jvm-platform) |
| `spring-boot`   | Same name. See [earlier Spring packages](registry/MIGRATIONS.md#spring-boot).                                                                                                                                                                                                                                                                                                                                             |

### Upgrade a project

1. List the current installations. Save local edits, `skills.lock` and a registry
   revision that still serves the original versions. Keep the original scope and agents.
2. Find each replacement and preview it once. For example, a Codex project using
   both `java-performance` and `jvm-memory-gc` needs one installation of `java`.

   ```bash
   npx @jvm-expert/agent-skills list --project --agent codex
   npx @jvm-expert/agent-skills search java-performance
   npx @jvm-expert/agent-skills install java --project --agent codex --dry-run
   ```

3. Check the source, version and destination. Repeat the install without
   `--dry-run`. Verify `.agents/skills/java/SKILL.md`, the installed version and
   the lockfile. Update scripts and old guide links using the [topic map](registry/MIGRATIONS.md).
4. Preview removal only for old packages still listed. For example, run
   `npx @jvm-expert/agent-skills uninstall java-performance --project --agent codex --dry-run`.
   Remove the flag after checking the paths. Recheck the lockfile, especially
   when another agent still has a copy of that package.

If an old pin is unavailable, [select an explicit version](packages/cli/README.md#versions-and-lockfiles).
To roll back, restore the saved lockfile and reinstall the original names from
the saved registry revision. A lockfile alone cannot restore missing packages.

### Migração

Use `npx @jvm-expert/agent-skills` no lugar de `agent-skills` se a CLI não estiver
instalada globalmente. Os nomes antigos servem para busca. Instale o nome atual
da tabela uma única vez, mesmo quando ele substitui vários pacotes.

1. Confira os nomes, agentes e escopos com `agent-skills list`. Consulte o mapa da
   família e procure os nomes antigos em scripts, dependências e no `skills.lock`.
   Salve as edições locais, o lockfile e a revisão do registro com as versões originais.
2. Escolha um dos comandos de prévia. Mantenha o escopo e os agentes da instalação
   original. Use `--global` para o usuário, `--agent claude` para Claude Code ou
   `--agent codex claude` para registrar ambos na mesma instalação de projeto.

| Situação                                               | Exemplo de prévia                                                           |
| ------------------------------------------------------ | --------------------------------------------------------------------------- |
| Vários nomes antigos passaram a usar um único pacote   | `agent-skills install java --project --agent codex --dry-run`               |
| O nome continua igual e a versão é compatível          | `agent-skills update spring-boot --project --agent codex --dry-run`         |
| A mudança exige uma nova versão principal              | `agent-skills update spring-boot --major --project --agent codex --dry-run` |
| A versão fixada saiu do registro e você escolheu outra | `agent-skills install spring-boot@3.2.0 --project --agent codex --dry-run`  |

3. Confira origem, versão e caminhos. Use `agent-skills info spring-boot` para
   consultar versões e `--registry` para restringir a origem. Veja as
   [regras de versão](packages/cli/README.md#versions-and-lockfiles).
   Os cinco pacotes são independentes. Informe todos os nomes desejados no comando.
4. Execute o comando escolhido sem `--dry-run`. Confira os arquivos instalados e o
   lockfile. Atualize os scripts e caminhos de referência antes de remover pacotes antigos.
5. Remova apenas os pacotes antigos que ainda aparecem em `agent-skills list`.
   Se `java-performance` estiver instalado no projeto para Codex, simule a remoção com
   `agent-skills uninstall java-performance --project --agent codex --dry-run`.
   Confira o destino antes de retirar `--dry-run`. Revise o lockfile após a remoção.
   A entrada do pacote é excluída mesmo que outro agente ainda tenha uma cópia.

Para voltar, restaure o lockfile e reinstale os nomes originais com os mesmos agentes
e escopo, usando um registro que ainda ofereça as versões fixadas. Se o hash divergir,
[investigue a origem](packages/cli/ERRORS.md#security--exit-5) antes de mudar a versão.
