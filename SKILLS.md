# Skill catalog

Choose the package that owns the decision. Each has one `SKILL.md` and links to
specialized guides. Install only the packages you need. See the [registry](registry/skills.yaml)
for versions and integrity hashes and the [migration map](registry/MIGRATIONS.md)
for previous names.

```bash
npx @jvm-expert/agent-skills install architecture database development java spring-boot --project --agent codex --dry-run
```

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

#### `java` — v5.1.0

[Java](skills/java/SKILL.md) covers [language and JDK APIs](skills/java/references/language.md),
[concurrency](skills/java/references/concurrency.md), [testing](skills/java/references/testing.md)
and [performance](skills/java/references/performance.md). For runtime issues, choose
[memory and GC](skills/java/references/memory-gc.md), [JIT and execution](skills/java/references/execution.md)
or [platform diagnostics](skills/java/references/platform.md).

### E. Spring Boot

#### `spring-boot` — v3.2.0

[Spring Boot](skills/spring-boot/SKILL.md) covers Boot 4 service configuration, MVC,
JPA, transactions, security, events, HTTP clients, observability, integration tests
and [OpenAPI documentation](skills/spring-boot/references/web/complete-api-documentation.md).

## Migrating from an older catalog

Former names remain searchable. Use `install` to change package names and `update`
to change versions of the same package. Install each replacement once.

| Current package | Replaces                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `architecture`  | [enterprise-application-architecture](registry/MIGRATIONS.md#enterprise-application-architecture), [java-ddd](registry/MIGRATIONS.md#java-ddd), [gof-design-patterns](registry/MIGRATIONS.md#gof-design-patterns), [distributed-systems](registry/MIGRATIONS.md#distributed-systems), [architecture-governance](registry/MIGRATIONS.md#architecture-governance)                                                           |
| `database`      | [database-performance](registry/MIGRATIONS.md#database-performance)                                                                                                                                                                                                                                                                                                                                                       |
| `development`   | [engineering-workflow and skill-engineering](registry/MIGRATIONS.md#development)                                                                                                                                                                                                                                                                                                                                          |
| `java`          | [java-language](registry/MIGRATIONS.md#java-language), [java-concurrency](registry/MIGRATIONS.md#java-concurrency), [java-testing-strategy](registry/MIGRATIONS.md#java-testing-strategy), [java-performance](registry/MIGRATIONS.md#java-performance), [jvm-memory-gc](registry/MIGRATIONS.md#jvm-memory-gc), [jvm-execution](registry/MIGRATIONS.md#jvm-execution), [jvm-platform](registry/MIGRATIONS.md#jvm-platform) |
| `spring-boot`   | Same name. See [earlier Spring packages](registry/MIGRATIONS.md#spring-boot).                                                                                                                                                                                                                                                                                                                                             |

```bash
npx @jvm-expert/agent-skills search java-performance
npx @jvm-expert/agent-skills install java --project --agent codex --dry-run
```

### Migração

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
   [regras de versão](packages/cli/README.md#versions-and-lockfiles) e as
   [sugestões opcionais](packages/cli/README.md#direct-suggestions).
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
