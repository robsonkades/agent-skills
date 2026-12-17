# Revisões com implementação — 2026-11-30

O usuário autorizou correções fundamentadas após a atualização do método.
Em 16/12/2026, a retomada passou a priorizar exclusivamente a família Spring Boot.

Baseline: `082d2f461c536014331a85182157c68f6d4b68e9` mais o estado de trabalho preservado; 305 skills e 1614 arquivos distribuídos. Dezoito skills já tinham mudanças anteriores; elas não são atribuídas a esta rodada. O método skill-engineering 1.1.0 permanece congelado durante os trabalhos.

Há 229 avaliações consolidadas, das quais 176 resultaram em mudanças e 53 mantiveram
o conteúdo. As 76 restantes aguardam retomada ou conferência. A verificação desta
etapa se aplica ao recorte Spring e ao estado atual do repositório.

## Spring Boot

Em 16/12/2026, o recorte ficou em dez skills com 175 arquivos distribuídos. A
revisão de `spring-boot` veio da etapa anterior. O coordenador repetiu os quatro
casos de inicialização em Java 25.0.3 e Boot 4.1.1. Nove revisores retomaram os
outros pacotes, um por skill. A versão 1.4.2 de Web já constava da cópia inicial.
As revisões fora desse recorte estão pausadas, inclusive as entregas da etapa
anterior que ainda aguardam conferência.

Cada link leva aos achados, decisões e critérios de aceitação. A
[auditoria](skill-modernization/04-current-repository-audit.md#spring-boot)
registra as dez dimensões, arquivos inspecionados, fontes, comandos e limitações.

| Skill                                                                                                 | Versão | Evidência técnica                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Spring Boot](skill-modernization/08-skill-by-skill-plans.md#spring-boot)                             | 1.2.4  | Quatro cenários distinguem arquivo obrigatório de valor obrigatório na inicialização.                                                                           |
| [Clean Architecture](skill-modernization/08-skill-by-skill-plans.md#spring-boot-clean-architecture)   | 1.0.2  | 12 testes passaram. O controle com outra URL de banco bloqueou a criação de tabelas.                                                                            |
| [Hexagonal](skill-modernization/08-skill-by-skill-plans.md#spring-boot-hexagonal-architecture)        | 1.0.3  | 18 testes passaram. A proteção precede o primeiro DROP e a camada de persistência distingue registro inválido de entrada inválida.                              |
| [JPA](skill-modernization/08-skill-by-skill-plans.md#spring-boot-jpa)                                 | 1.2.2  | Nove testes passaram em três configurações. O teste de rollback detectou falha precoce e ausência de escrita. A página cheia revelou uma contagem incorreta.    |
| [Observabilidade](skill-modernization/08-skill-by-skill-plans.md#spring-boot-observability)           | 1.1.1  | Dois testes passaram. Controles detectaram a perda de propagação e uma inspeção que ocultava contexto residual.                                                 |
| [Testes](skill-modernization/08-skill-by-skill-plans.md#spring-boot-testing)                          | 1.1.2  | Seis testes passaram. Os controles distinguiram o limite de 40 caracteres, outra falha SQL e a troca de banco.                                                  |
| [Web](skill-modernization/08-skill-by-skill-plans.md#spring-boot-web)                                 | 1.4.2  | 126 testes e cinco requisições adicionais passaram. A documentação registra a divergência do exemplo de erro de CPF na busca e preserva o código de referência. |
| [Clientes HTTP](skill-modernization/08-skill-by-skill-plans.md#spring-http-clients)                   | 1.1.3  | Cinco verificações distinguiram respostas 200 e 404 com o mesmo conteúdo e preservaram o erro 503.                                                              |
| [Segurança](skill-modernization/08-skill-by-skill-plans.md#spring-security-for-apis)                  | 1.2.3  | 23 casos locais passaram. O exemplo com Boot 4.1.0 aceitou RS256 e rejeitou RS512, emissor errado e audiência errada.                                           |
| [Transações e eventos](skill-modernization/08-skill-by-skill-plans.md#spring-transactions-and-events) | 1.1.2  | 12 verificações locais cobriram o risco de emitir recibo de um pedido desfeito por rollback parcial.                                                            |

Os testes com H2 não validam PostgreSQL ou SQL Server. Os casos de avaliação
com agentes continuam sem execução. A [análise conjunta](skill-modernization/05-gap-analysis.md#spring-boot-test-isolation-and-transaction-evidence)
explica o risco de isolamento e os controles de transação.

Os dez pareceres registram 20 achados corrigidos em 46 arquivos e 55 casos
comportamentais propostos. Um achado e três arquivos são da revisão anterior de
`spring-boot`. A geração do índice validou os 305 pacotes sem erros ou alertas.
Além dos dez pacotes Spring, o índice reflete 186 pacotes com mudanças prévias no
diretório de trabalho. As simulações da CLI em projeto temporário resolveram a
skill principal e suas seis dependências e, em outra execução, as dez skills
explícitas para Claude Code e Codex. O projeto permaneceu vazio.

### Validação de 16/12/2026

**O recorte Spring passou em isolamento.** A cópia de verificação usou o código e
os testes atuais do gerenciador, os 175 arquivos Spring revisados e os outros 295
pacotes da cópia inicial da rodada. As dez entradas Spring, inclusive os hashes,
coincidiram com o índice da árvore de trabalho. Após gerar o índice nessa cópia,
`npm run verify` passou com 622 testes, sem falhas nem testes ignorados. As duas árvores têm
conjuntos diferentes de testes incluídos pelas próprias skills.

**Na árvore de trabalho, a validação global está bloqueada.** Compilação, fronteiras,
lint e formatação das skills Spring passaram. O `npm run verify` parou no Prettier
por causa de [um arquivo de migrações](../skills/database-performance/references/online-database-schema-migrations/postgresql-rehearsal.md)
anterior à retomada. Executei os passos seguintes separadamente. O índice e as versões
passaram. Dos 652 testes, 651 passaram. A [asserção de instalação](../scripts/evaluation-execution.test.mjs#L1063)
espera a lista anterior de dependências de `capacity-planning`. As mudanças já presentes
em `latency-statistics` e `load-testing` alteraram essa lista. O mesmo teste passou
na cópia isolada. Mantive esses arquivos e a asserção intactos.

## Acompanhamento do catálogo

A pesquisa comum de vinte referências e vinte padrões mantém sua proveniência nos documentos 02 e 03. Cada revisor inspeciona o pacote atual e registra dez dimensões, achados, fontes, decisões, checks e casos. Casos escritos não são avaliações comportamentais executadas.

Snapshot, atribuições e handoffs consolidados: `.tmp/catalog-implementation-2026-11-30/`. Os relatórios por skill ficam em `skills/<nome>/.tmp/implementation-review-2026-11-30.json`; as conclusões são consolidadas nos documentos de modernização.

| Skill                                    | Responsável                        | Estado local                           | Arquivos alterados nesta rodada | Validação global |
| ---------------------------------------- | ---------------------------------- | -------------------------------------- | ------------------------------- | ---------------- |
| clean-delivery-workflow                  | review01                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| coding-agent-discipline                  | review02                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| code-review                              | review03                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| debugging                                | review04                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| quality-gates                            | review05                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| requirements-and-acceptance              | review06                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| java-performance                         | review07                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| architecture-and-performance             | review08                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-concurrency                         | review09                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 1                               | pending          |
| java-testing-strategy                    | review10                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| java-application-security-basics         | review11                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 6                               | pending          |
| distributed-systems                      | review12                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| database-performance                     | review13                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| spring-boot                              | review14                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | bloqueada        |
| incident-evidence-capture                | review15                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| performance-methodology                  | review16                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 5                               | pending          |
| adapter-sidecar-pattern                  | review17                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 1                               | pending          |
| allocation-profiling                     | review18                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| ambassador-pattern                       | review19                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| api-gateway-and-bff                      | review20                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| architecture-characteristics             | review21                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| architecture-coupling-and-quanta         | review22                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| architecture-decision-making             | review23                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 1                               | pending          |
| architecture-fitness-functions           | review24                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| architecture-refactoring-paths           | review25                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| architecture-testing                     | review26                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| architecture-trade-off-analysis          | review27                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| async-profiler-advanced                  | review28                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| blocking-and-nonblocking-io              | review29                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 1                               | pending          |
| bounded-context-design                   | review30                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| c2-sea-of-nodes                          | review31                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| cache-sharding-and-replication           | review32                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| caching-strategies                       | review33                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| cancellation-and-interruption            | review34                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| capacity-planning                        | review35                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| cascading-failures                       | review36                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| change-data-capture-operations           | review37                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| circuit-breakers                         | review38                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| code-cache-segments                      | review39                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| collaborative-feature-definition         | review40                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 1                               | pending          |
| compilation-and-inlining-logs            | review41                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| completablefuture-composition            | review42                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| component-and-release-boundaries         | review43                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| concurrency-diagnostics                  | review44                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| concurrency-limiting-and-bulkheads       | review45                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| concurrency-testing                      | review46                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| concurrent-collections-and-synchronizers | review47                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| connection-pool-sizing                   | review48                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| consensus-and-quorums                    | review49                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| consistency-models                       | review04                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| consistent-hashing                       | review02                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| container-awareness                      | review03                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| continuous-profiling                     | review20                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| coordinated-omission                     | review26                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| cpu-cache-and-numa                       | review21                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| cross-service-query-design               | review14                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| data-source-patterns                     | review18                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| database-bulk-loading                    | review30                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| database-engine-selection-and-migration  | review22                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| database-index-design                    | review13                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| delivery-semantics                       | review08                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| deoptimization                           | review24                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| distributed-aggregation-and-barriers     | review10                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| distributed-failure-catalogue            | review07                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| distributed-locks-and-leases             | review17                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| distributed-systems-testing              | review09                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 6                               | pending          |
| distributed-tracing-design               | review05                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| distributed-transactions-and-sagas       | review01                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| distribution-boundaries                  | review36                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| domain-logic-organization                | review16                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| ebpf-for-jvm                             | review31                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| engineering-communication                | review39                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| enterprise-application-architecture      | review25                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| enterprise-architecture-smells           | review11                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| enterprise-base-patterns                 | review37                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| enterprise-transactions                  | review06                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| epsilon-and-shenandoah-internals         | review33                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| escape-analysis-internals                | review28                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| estimation-under-uncertainty             | review29                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| event-driven-architecture                | review49                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| event-sourcing                           | review12                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| executors-and-task-lifecycle             | review19                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| failure-models                           | review23                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| false-sharing-and-contended              | review38                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| feature-architecture-analysis            | review40                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| feature-context-analysis                 | review34                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| feature-contract-definition              | review35                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| feature-decision-analysis                | review15                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 1                               | pending          |
| feature-decomposition                    | review04                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| feature-discovery                        | review27                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| feature-engineering                      | review41                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| feature-execution                        | review42                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| feature-feasibility-experiment           | review43                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| feature-implementation-plan              | review20                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| feature-progress-tracking                | review46                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| feature-readiness-review                 | review32                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| feature-requirement-clarification        | review21                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| feature-risk-analysis                    | review14                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| feature-scope-analysis                   | review45                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| feature-solution-analysis                | review48                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| flame-graph-analysis                     | review03                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| forkjoinpool-and-work-stealing           | review39                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| framework-coupling-and-independence      | review44                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| g1-concurrent-marking                    | review22                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| g1-internals                             | review10                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| g1-tuning-for-slo                        | review18                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gc-fundamentals                          | review08                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| gc-log-analysis                          | review17                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 5                               | pending          |
| gof-abstract-factory                     | review02                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| gof-adapter                              | review16                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| gof-bridge                               | review26                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-builder                              | review29                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| gof-chain-of-responsibility              | review13                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-command                              | review09                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-composite                            | review30                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-decorator                            | review47                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| gof-facade                               | review05                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| gof-factory-method                       | review04                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-flyweight                            | review01                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| gof-interpreter                          | review11                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 6                               | pending          |
| gof-iterator                             | review19                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 5                               | pending          |
| gof-mediator                             | review06                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| gof-memento                              | review40                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| gof-observer                             | review07                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-pattern-antipatterns                 | review37                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-pattern-confusion                    | review15                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-pattern-selection                    | review20                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| gof-pattern-thinking                     | review36                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-patterns-and-distribution            | review24                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-patterns-in-modern-java              | review49                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| gof-prototype                            | review43                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| gof-proxy                                | review12                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| gof-singleton                            | review27                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| gof-state                                | review33                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| gof-strategy                             | review25                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| gof-template-method                      | review42                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| gof-visitor                              | review35                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| graalvm-jit                              | review38                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| graalvm-native-image                     | review23                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| grpc-http2-service-mesh-performance      | review16                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| heap-dump-analysis                       | review46                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| hot-partitions-and-rebalancing           | review41                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| humble-objects-and-functional-core       | review31                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| idempotency                              | review39                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| inheritance-mapping-strategies           | review10                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| io-uring-and-zero-copy                   | review34                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-annotations                         | review15                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| java-api-design                          | review14                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-build-and-dependencies              | review40                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-clean-code                          | review21                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-code-smells                         | review28                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-cohesion-coupling                   | review03                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-composition-over-inheritance        | review04                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-date-and-time                       | review05                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-ddd                                 | review09                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 5                               | pending          |
| java-ddd-aggregates                      | review12                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-ddd-domain-events                   | review13                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-ddd-domain-services                 | review17                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| java-ddd-repositories                    | review18                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-ddd-testing                         | review20                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 6                               | pending          |
| java-ddd-use-cases                       | review24                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| java-ddd-value-objects                   | review29                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| java-defensive-programming               | review30                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-dependency-inversion                | review32                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-design-by-contract                  | review36                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-dry-kiss-yagni                      | review42                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-enums                               | review45                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-exception-design                    | review47                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| java-fluent-apis                         | review48                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| java-generics                            | review26                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-immutability                        | review44                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-lambdas-and-functional-interfaces   | review06                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-law-of-demeter                      | review22                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-legacy-code-testing                 | review01                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 5                               | pending          |
| java-memory-model                        | review08                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| java-null-safety                         | review37                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-numeric-types                       | review33                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-object-construction                 | review02                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| java-object-contracts                    | review19                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| java-optional                            | review43                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-refactoring                         | review07                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| java-reference-types-and-leaks           | review49                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-reflection-and-method-handles       | review25                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-resource-management                 | review35                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| java-serialization-hardening             | review11                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-solid                               | review16                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-streams                             | review39                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-strings-and-text                    | review46                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-tell-dont-ask                       | review41                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| java-test-design                         | review14                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| java-test-doubles                        | review27                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| java-thread-safety-contracts             | review10                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| jdk-upgrade-impact                       | review34                           | paused                                 | —                               | pending          |
| jfr-advanced                             | review40                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| jfr-and-async-profiler                   | review03                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| jhsdb-and-core-dumps                     | review28                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| jit-compilation                          | review38                           | paused                                 | —                               | pending          |
| jit-inlining-and-escape-analysis         | review04                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| jmh-advanced                             | review15                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | pending          |
| jmh-microbenchmarks                      | review21                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| jni-and-ffm                              | review23                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| jvm-bytecode                             | review42                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| jvm-class-loading                        | review22                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| jvm-gc-tuning                            | review30                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| jvm-memory-regions                       | review06                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| jvm-ml-inference                         | review18                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| jvm-performance-review                   | review31                           | assessed (NO_CHANGES_NEEDED)           | 0                               | pending          |
| kafka-consumers-in-java                  | review26                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| kubernetes-service-lifecycle             | review05                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| latency-statistics                       | review37                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| layering-and-boundaries                  | review47                           | paused                                 | —                               | pending          |
| leader-election                          | review44                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| legacy-enterprise-modernization          | review09                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| linux-for-jvm                            | review29                           | paused                                 | —                               | pending          |
| littles-law-and-queueing                 | review48                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| load-balancing-and-routing               | review43                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| load-testing                             | review35                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| load-testing-advanced                    | review33                           | paused                                 | —                               | pending          |
| lock-free-patterns                       | review08                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | pending          |
| lock-inflation                           | review49                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| low-latency-jvm                          | review11                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| message-ordering-and-partitioning        | review12                           | paused                                 | —                               | pending          |
| metadata-mapping                         | review20                           | paused                                 | —                               | pending          |
| metaspace-internals                      | review45                           | paused                                 | —                               | pending          |
| metrics-and-cardinality                  | review07                           | paused                                 | —                               | pending          |
| microservices-architecture               | review39                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 1                               | pending          |
| mvc-and-request-handling                 | review25                           | paused                                 | —                               | pending          |
| mysql-innodb-performance                 | review17                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| numa-and-cpu-affinity                    | review16                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| object-layout-and-footprint              | review32                           | paused                                 | —                               | pending          |
| off-heap-memory                          | review02                           | paused                                 | —                               | pending          |
| offline-concurrency-control              | review36                           | paused                                 | —                               | pending          |
| online-database-schema-migrations        | review19                           | paused                                 | —                               | pending          |
| opentelemetry-performance                | review24                           | paused                                 | —                               | pending          |
| orm-behavioral-patterns                  | review10                           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | pending          |
| orm-fetch-and-batching-performance       | review46                           | paused                                 | —                               | pending          |
| orm-structural-mapping                   | review13                           | paused                                 | —                               | pending          |
| pattern-selection-and-composition        | review03                           | paused                                 | —                               | pending          |
| patterns-and-modern-frameworks           | review21                           | paused                                 | —                               | pending          |
| pause-attribution                        | review14                           | paused                                 | —                               | pending          |
| performance-engineering-program          | review28                           | paused                                 | —                               | pending          |
| performance-incident-response            | review26                           | paused                                 | —                               | pending          |
| performance-regression-ci                | review44                           | paused                                 | —                               | pending          |
| poison-messages-and-dlq                  | review05                           | paused                                 | —                               | pending          |
| postgresql-performance                   | review41                           | paused                                 | —                               | pending          |
| progressive-service-delivery             | review42                           | paused                                 | —                               | pending          |
| project-valhalla                         | review27                           | paused                                 | —                               | pending          |
| query-objects-and-specifications         | review04                           | paused                                 | —                               | pending          |
| queueing-models                          | review01                           | paused                                 | —                               | pending          |
| rate-limiting-and-load-shedding          | review18                           | paused                                 | —                               | pending          |
| reactive-and-virtual-thread-selection    | review37                           | paused                                 | —                               | pending          |
| reactive-backpressure                    | review09                           | paused                                 | —                               | pending          |
| reading-jit-assembly                     | review22                           | paused                                 | —                               | pending          |
| refactoring-automation                   | review31                           | paused                                 | —                               | pending          |
| remote-facade-and-dto                    | review30                           | paused                                 | —                               | pending          |
| repository-pattern                       | review43                           | paused                                 | —                               | pending          |
| retries-and-backoff                      | review23                           | paused                                 | —                               | pending          |
| rpc-and-api-contracts                    | review48                           | paused                                 | —                               | pending          |
| safepoints                               | review49                           | paused                                 | —                               | pending          |
| scatter-gather                           | review39                           | paused                                 | —                               | pending          |
| schema-evolution-and-compatibility       | review10                           | paused                                 | —                               | pending          |
| scoped-values                            | review15                           | paused                                 | —                               | pending          |
| serialization-performance                | review35                           | paused                                 | —                               | pending          |
| service-data-ownership                   | A atribuir                         | queued                                 | —                               | pending          |
| service-discovery                        | A atribuir                         | queued                                 | —                               | pending          |
| service-identity-and-trust               | A atribuir                         | queued                                 | —                               | pending          |
| service-layer-design                     | A atribuir                         | queued                                 | —                               | pending          |
| session-state-strategies                 | A atribuir                         | queued                                 | —                               | pending          |
| sharding-and-partitioning                | A atribuir                         | queued                                 | —                               | pending          |
| sidecar-pattern                          | A atribuir                         | queued                                 | —                               | pending          |
| simd-and-vector-api                      | A atribuir                         | queued                                 | —                               | pending          |
| slo-and-alerting                         | A atribuir                         | queued                                 | —                               | pending          |
| spring-boot-clean-architecture           | spring_boot_clean_architecture     | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | bloqueada        |
| spring-boot-hexagonal-architecture       | spring_boot_hexagonal_architecture | assessed (READY_FOR_GLOBAL_VALIDATION) | 7                               | bloqueada        |
| spring-boot-jpa                          | spring_boot_jpa                    | assessed (READY_FOR_GLOBAL_VALIDATION) | 5                               | bloqueada        |
| spring-boot-observability                | spring_boot_observability          | assessed (READY_FOR_GLOBAL_VALIDATION) | 5                               | bloqueada        |
| spring-boot-testing                      | spring_boot_testing                | assessed (READY_FOR_GLOBAL_VALIDATION) | 7                               | bloqueada        |
| spring-boot-web                          | spring_boot_web                    | assessed (READY_FOR_GLOBAL_VALIDATION) | 6                               | bloqueada        |
| spring-http-clients                      | spring_http_clients                | assessed (READY_FOR_GLOBAL_VALIDATION) | 4                               | bloqueada        |
| spring-security-for-apis                 | spring_security_for_apis           | assessed (READY_FOR_GLOBAL_VALIDATION) | 2                               | bloqueada        |
| spring-transactions-and-events           | spring_transactions_and_events     | assessed (READY_FOR_GLOBAL_VALIDATION) | 3                               | bloqueada        |
| sql-query-performance                    | A atribuir                         | queued                                 | —                               | pending          |
| sql-server-performance                   | A atribuir                         | queued                                 | —                               | pending          |
| startup-cds-crac-leyden                  | A atribuir                         | queued                                 | —                               | pending          |
| stateless-service-design                 | A atribuir                         | queued                                 | —                               | pending          |
| stream-processing-runtime-performance    | A atribuir                         | queued                                 | —                               | pending          |
| streaming-pipeline-topologies            | A atribuir                         | queued                                 | —                               | pending          |
| structured-concurrency                   | A atribuir                         | queued                                 | —                               | pending          |
| structured-logging                       | A atribuir                         | queued                                 | —                               | pending          |
| tail-latency-analysis                    | A atribuir                         | queued                                 | —                               | pending          |
| task-queues-and-competing-consumers      | A atribuir                         | queued                                 | —                               | pending          |
| tcp-tuning                               | A atribuir                         | queued                                 | —                               | pending          |
| tdd                                      | A atribuir                         | queued                                 | —                               | pending          |
| technical-debt-decisions                 | A atribuir                         | queued                                 | —                               | pending          |
| thread-sizing-and-virtual-threads        | A atribuir                         | queued                                 | —                               | pending          |
| timeouts-and-deadlines                   | A atribuir                         | queued                                 | —                               | pending          |
| unified-logging                          | A atribuir                         | queued                                 | —                               | pending          |
| universal-scalability-law                | A atribuir                         | queued                                 | —                               | pending          |
| varhandles-and-memory-ordering           | A atribuir                         | queued                                 | —                               | pending          |
| view-and-representation-patterns         | A atribuir                         | queued                                 | —                               | pending          |
| virtual-thread-migration                 | A atribuir                         | queued                                 | —                               | pending          |
| virtual-threads-internals                | A atribuir                         | queued                                 | —                               | pending          |
| zgc-and-shenandoah                       | A atribuir                         | queued                                 | —                               | pending          |
| zgc-generational-internals               | A atribuir                         | queued                                 | —                               | pending          |
| skill-engineering                        | A atribuir                         | queued                                 | —                               | pending          |

O estado local é distinto da revisão final do coordenador e da integração. Nenhum pacote em fila, incompleto ou bloqueado pode ser omitido do resultado.
