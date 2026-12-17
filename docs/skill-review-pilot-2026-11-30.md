# Revisão do catálogo — 2026-11-30

O [escopo vigente](skill-review-authorization-2026-11-30.md) cobre **305 skills em pesquisa e planejamento, sem alterações no conteúdo**. A instrução mais recente substituiu a autorização de implementação. O nome deste arquivo conserva a origem histórica do acompanhamento; não limita a investigação a um piloto.

Cada responsável avalia uma skill nas dez dimensões, com até vinte revisores simultâneos. As etapas de edição do prompt genérico ficam suspensas pela instrução do usuário. A investigação inicial já possui 305 avaliações e planos; a retomada confere sua cobertura, preserva a proveniência dos pareceres originais e atualiza conclusões afetadas por mudanças anteriores. Uma revisão estática não equivale à eficácia comportamental medida.

## Baseline e preservação

A investigação original registrou 1.609 arquivos no HEAD `082d2f46`. O início desta retomada já continha alterações em 17 skills e quatro arquivos adicionais, totalizando 1.613 arquivos não ignorados. O snapshot atual está em `.tmp/review-resume-2026-11-30/baseline.json`, com cópias e SHA-256. As mudanças anteriores, inclusive a exclusão de `dir.json`, são preservadas. Os dois ajustes de referência feitos nesta retomada foram desfeitos após a correção de escopo.

Relatórios em `skills/<nome>/.tmp/modernization-review-2026-11-30.json` alimentam as atualizações dos documentos 04 e 08. São evidência local ignorada; conclusões, fontes e planos úteis são consolidados nos documentos entregues. Relatórios anteriores com status de implementação são históricos, não autorização atual ou evidência de novas alterações.

## Fila integral

Cobertura consolidada: 305 avaliações e 305 planos, com 33 reavaliações atuais e
272 pareceres originais preservados porque suas fontes continuam no baseline.
As 17 skills com diferenças anteriores em relação ao HEAD estão entre as 33
reavaliadas. Nenhum parecer reaproveitado é apresentado como nova execução.

| Skill                                    | Proveniência                         | Estado                         |
| ---------------------------------------- | ------------------------------------ | ------------------------------ |
| adapter-sidecar-pattern                  | Parecer original + reavaliação atual | Avaliação e plano documentados |
| allocation-profiling                     | Parecer original + reavaliação atual | Avaliação e plano documentados |
| ambassador-pattern                       | Parecer original + reavaliação atual | Avaliação e plano documentados |
| api-gateway-and-bff                      | Parecer original + reavaliação atual | Avaliação e plano documentados |
| architecture-and-performance             | Parecer original + reavaliação atual | Avaliação e plano documentados |
| architecture-characteristics             | Parecer original + reavaliação atual | Avaliação e plano documentados |
| architecture-coupling-and-quanta         | Parecer original + reavaliação atual | Avaliação e plano documentados |
| architecture-decision-making             | Parecer original + reavaliação atual | Avaliação e plano documentados |
| architecture-fitness-functions           | Parecer original + reavaliação atual | Avaliação e plano documentados |
| architecture-refactoring-paths           | Parecer original + reavaliação atual | Avaliação e plano documentados |
| architecture-testing                     | Parecer original + reavaliação atual | Avaliação e plano documentados |
| architecture-trade-off-analysis          | Parecer original + reavaliação atual | Avaliação e plano documentados |
| async-profiler-advanced                  | Parecer original + reavaliação atual | Avaliação e plano documentados |
| blocking-and-nonblocking-io              | Parecer original + reavaliação atual | Avaliação e plano documentados |
| bounded-context-design                   | Parecer original + reavaliação atual | Avaliação e plano documentados |
| c2-sea-of-nodes                          | Parecer original + reavaliação atual | Avaliação e plano documentados |
| cache-sharding-and-replication           | Parecer original + reavaliação atual | Avaliação e plano documentados |
| caching-strategies                       | Parecer original + reavaliação atual | Avaliação e plano documentados |
| cancellation-and-interruption            | Parecer original + reavaliação atual | Avaliação e plano documentados |
| capacity-planning                        | Parecer original + reavaliação atual | Avaliação e plano documentados |
| cascading-failures                       | Parecer original + reavaliação atual | Avaliação e plano documentados |
| change-data-capture-operations           | Parecer original + reavaliação atual | Avaliação e plano documentados |
| circuit-breakers                         | Parecer original + reavaliação atual | Avaliação e plano documentados |
| clean-delivery-workflow                  | Parecer original + reavaliação atual | Avaliação e plano documentados |
| code-cache-segments                      | Parecer original + reavaliação atual | Avaliação e plano documentados |
| code-review                              | Parecer original + reavaliação atual | Avaliação e plano documentados |
| coding-agent-discipline                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| collaborative-feature-definition         | Parecer original + reavaliação atual | Avaliação e plano documentados |
| compilation-and-inlining-logs            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| completablefuture-composition            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| component-and-release-boundaries         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| concurrency-diagnostics                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| concurrency-limiting-and-bulkheads       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| concurrency-testing                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| concurrent-collections-and-synchronizers | Parecer original; fonte preservada   | Avaliação e plano documentados |
| connection-pool-sizing                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| consensus-and-quorums                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| consistency-models                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| consistent-hashing                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| container-awareness                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| continuous-profiling                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| coordinated-omission                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| cpu-cache-and-numa                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| cross-service-query-design               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| data-source-patterns                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| database-bulk-loading                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| database-engine-selection-and-migration  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| database-index-design                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| database-performance                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| debugging                                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| delivery-semantics                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| deoptimization                           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| distributed-aggregation-and-barriers     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| distributed-failure-catalogue            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| distributed-locks-and-leases             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| distributed-systems                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| distributed-systems-testing              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| distributed-tracing-design               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| distributed-transactions-and-sagas       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| distribution-boundaries                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| domain-logic-organization                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| ebpf-for-jvm                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| engineering-communication                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| enterprise-application-architecture      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| enterprise-architecture-smells           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| enterprise-base-patterns                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| enterprise-transactions                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| epsilon-and-shenandoah-internals         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| escape-analysis-internals                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| estimation-under-uncertainty             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| event-driven-architecture                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| event-sourcing                           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| executors-and-task-lifecycle             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| failure-models                           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| false-sharing-and-contended              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-architecture-analysis            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-context-analysis                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-contract-definition              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-decision-analysis                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-decomposition                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-discovery                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-engineering                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-execution                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-feasibility-experiment           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-implementation-plan              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-progress-tracking                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-readiness-review                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-requirement-clarification        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-risk-analysis                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-scope-analysis                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| feature-solution-analysis                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| flame-graph-analysis                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| forkjoinpool-and-work-stealing           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| framework-coupling-and-independence      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| g1-concurrent-marking                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| g1-internals                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| g1-tuning-for-slo                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gc-fundamentals                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gc-log-analysis                          | Parecer original + reavaliação atual | Avaliação e plano documentados |
| gof-abstract-factory                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-adapter                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-bridge                               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-builder                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-chain-of-responsibility              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-command                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-composite                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-decorator                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-facade                               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-factory-method                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-flyweight                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-interpreter                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-iterator                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-mediator                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-memento                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-observer                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-pattern-antipatterns                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-pattern-confusion                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-pattern-selection                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-pattern-thinking                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-patterns-and-distribution            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-patterns-in-modern-java              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-prototype                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-proxy                                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-singleton                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-state                                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-strategy                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-template-method                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| gof-visitor                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| graalvm-jit                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| graalvm-native-image                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| grpc-http2-service-mesh-performance      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| heap-dump-analysis                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| hot-partitions-and-rebalancing           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| humble-objects-and-functional-core       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| idempotency                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| incident-evidence-capture                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| inheritance-mapping-strategies           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| io-uring-and-zero-copy                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-annotations                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-api-design                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-application-security-basics         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-build-and-dependencies              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-clean-code                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-code-smells                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-cohesion-coupling                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-composition-over-inheritance        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-concurrency                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-date-and-time                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-ddd                                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-ddd-aggregates                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-ddd-domain-events                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-ddd-domain-services                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-ddd-repositories                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-ddd-testing                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-ddd-use-cases                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-ddd-value-objects                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-defensive-programming               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-dependency-inversion                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-design-by-contract                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-dry-kiss-yagni                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-enums                               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-exception-design                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-fluent-apis                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-generics                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-immutability                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-lambdas-and-functional-interfaces   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-law-of-demeter                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-legacy-code-testing                 | Parecer original + reavaliação atual | Avaliação e plano documentados |
| java-memory-model                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-null-safety                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-numeric-types                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-object-construction                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-object-contracts                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-optional                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-performance                         | Parecer original + reavaliação atual | Avaliação e plano documentados |
| java-refactoring                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-reference-types-and-leaks           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-reflection-and-method-handles       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-resource-management                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-serialization-hardening             | Parecer original + reavaliação atual | Avaliação e plano documentados |
| java-solid                               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-streams                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-strings-and-text                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-tell-dont-ask                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-test-design                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-test-doubles                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-testing-strategy                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| java-thread-safety-contracts             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jdk-upgrade-impact                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jfr-advanced                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jfr-and-async-profiler                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jhsdb-and-core-dumps                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jit-compilation                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jit-inlining-and-escape-analysis         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jmh-advanced                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jmh-microbenchmarks                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jni-and-ffm                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jvm-bytecode                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jvm-class-loading                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jvm-gc-tuning                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jvm-memory-regions                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jvm-ml-inference                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| jvm-performance-review                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| kafka-consumers-in-java                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| kubernetes-service-lifecycle             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| latency-statistics                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| layering-and-boundaries                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| leader-election                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| legacy-enterprise-modernization          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| linux-for-jvm                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| littles-law-and-queueing                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| load-balancing-and-routing               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| load-testing                             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| load-testing-advanced                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| lock-free-patterns                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| lock-inflation                           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| low-latency-jvm                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| message-ordering-and-partitioning        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| metadata-mapping                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| metaspace-internals                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| metrics-and-cardinality                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| microservices-architecture               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| mvc-and-request-handling                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| mysql-innodb-performance                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| numa-and-cpu-affinity                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| object-layout-and-footprint              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| off-heap-memory                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| offline-concurrency-control              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| online-database-schema-migrations        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| opentelemetry-performance                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| orm-behavioral-patterns                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| orm-fetch-and-batching-performance       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| orm-structural-mapping                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| pattern-selection-and-composition        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| patterns-and-modern-frameworks           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| pause-attribution                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| performance-engineering-program          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| performance-incident-response            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| performance-methodology                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| performance-regression-ci                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| poison-messages-and-dlq                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| postgresql-performance                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| progressive-service-delivery             | Parecer original; fonte preservada   | Avaliação e plano documentados |
| project-valhalla                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| quality-gates                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| query-objects-and-specifications         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| queueing-models                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| rate-limiting-and-load-shedding          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| reactive-and-virtual-thread-selection    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| reactive-backpressure                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| reading-jit-assembly                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| refactoring-automation                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| remote-facade-and-dto                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| repository-pattern                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| requirements-and-acceptance              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| retries-and-backoff                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| rpc-and-api-contracts                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| safepoints                               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| scatter-gather                           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| schema-evolution-and-compatibility       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| scoped-values                            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| serialization-performance                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| service-data-ownership                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| service-discovery                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| service-identity-and-trust               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| service-layer-design                     | Parecer original; fonte preservada   | Avaliação e plano documentados |
| session-state-strategies                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| sharding-and-partitioning                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| sidecar-pattern                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| simd-and-vector-api                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| skill-engineering                        | Parecer original; fonte preservada   | Avaliação e plano documentados |
| slo-and-alerting                         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-boot                              | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-boot-clean-architecture           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-boot-hexagonal-architecture       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-boot-jpa                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-boot-observability                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-boot-testing                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-boot-web                          | Parecer original + reavaliação atual | Avaliação e plano documentados |
| spring-http-clients                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-security-for-apis                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| spring-transactions-and-events           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| sql-query-performance                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| sql-server-performance                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| startup-cds-crac-leyden                  | Parecer original; fonte preservada   | Avaliação e plano documentados |
| stateless-service-design                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| stream-processing-runtime-performance    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| streaming-pipeline-topologies            | Parecer original; fonte preservada   | Avaliação e plano documentados |
| structured-concurrency                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| structured-logging                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| tail-latency-analysis                    | Parecer original; fonte preservada   | Avaliação e plano documentados |
| task-queues-and-competing-consumers      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| tcp-tuning                               | Parecer original; fonte preservada   | Avaliação e plano documentados |
| tdd                                      | Parecer original; fonte preservada   | Avaliação e plano documentados |
| technical-debt-decisions                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| thread-sizing-and-virtual-threads        | Parecer original + reavaliação atual | Avaliação e plano documentados |
| timeouts-and-deadlines                   | Parecer original; fonte preservada   | Avaliação e plano documentados |
| unified-logging                          | Parecer original; fonte preservada   | Avaliação e plano documentados |
| universal-scalability-law                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| varhandles-and-memory-ordering           | Parecer original; fonte preservada   | Avaliação e plano documentados |
| view-and-representation-patterns         | Parecer original; fonte preservada   | Avaliação e plano documentados |
| virtual-thread-migration                 | Parecer original; fonte preservada   | Avaliação e plano documentados |
| virtual-threads-internals                | Parecer original; fonte preservada   | Avaliação e plano documentados |
| zgc-and-shenandoah                       | Parecer original; fonte preservada   | Avaliação e plano documentados |
| zgc-generational-internals               | Parecer original; fonte preservada   | Avaliação e plano documentados |

## Critérios de conclusão

Na consolidação desta retomada: cobertura e links aprovados; 1.613 arquivos de
skills preservados por hash; 81 fontes externas fixadas recuperadas. A validação
estrutural dos 305 pacotes passou sem erros/avisos. O comando agregado `verify`
parou no índice preexistente desatualizado; não foi marcado como aprovado.
`check:versions` passou e `test:only` aprovou 584 testes em 73 suites, sem falhas,
skips ou cancelamentos. Todos os revisores de skills encerraram as escritas.

Todas as skills precisam de avaliação nas dez dimensões e plano sustentado por evidência. O coordenador confere cobertura, fontes, links e hashes, consolida os dez documentos e executa `npm run verify` depois do encerramento dos revisores. Não regenera o índice nem altera versões nesta investigação; inconsistências preexistentes são relatadas. Resultados técnicos, walkthroughs e avaliações de agentes são registrados separadamente. Implementação futura depende de uma nova instrução do usuário.

Sem commit, publicação, instalação global, chamadas pagas ou mudança na configuração real de agentes.
