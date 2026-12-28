# Mapa de migração

Procure a seção do pacote que você usava. O nome indicado na linha **Instale**
é o pacote atual. Os links das tabelas levam aos guias correspondentes.
`Retirado` indica um assunto que saiu daquela versão do catálogo.
Confira os [passos de migração](../SKILLS.md#migração) antes de mudar o lockfile.

Se você conhece apenas o nome antigo, use a busca para localizar o pacote atual.
Por exemplo, os dois comandos abaixo devem mostrar `java` no catálogo oficial.

```bash
npx @jvm-expert/agent-skills search java-performance --limit 1
npx @jvm-expert/agent-skills search jvm-memory-gc --limit 1
```

Instale `java` uma única vez para os dois assuntos. Para conferir todas as
substituições, consulte a [tabela dos 16 nomes anteriores](../SKILLS.md#migrating-from-an-older-catalog).

## jvm-memory-gc

**Instale** [`java`](../skills/java/SKILL.md) e consulte o [guia do tópico](../skills/java/references/memory-gc.md).

| Decisão                                       | Procedimento                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Falta evidência ou é preciso coletar dados    | [Custo, autorização e captura](../skills/java/references/memory-gc/evidence-capture.md)                   |
| O tempo de resposta coincide com as pausas?   | [Logs, safepoints e taxas do G1](../skills/java/references/memory-gc/gc-log-analysis.md)                  |
| O heap cabe em todos os limites?              | [RSS, NMT e orçamento por cgroup](../skills/java/references/memory-gc/native-memory-rss.md)               |
| O processo caiu ou foi encerrado?             | [OOM, encerramento e recuperação](../skills/java/references/memory-gc/oom-triage.md)                      |
| Quem alocou e com qual custo?                 | [Taxa, promoção e tamanho dos objetos](../skills/java/references/memory-gc/allocation-pressure.md)        |
| Quem mantém o objeto além do prazo?           | [Retenção e caminhos até as raízes](../skills/java/references/memory-gc/leak-forensics.md)                |
| Vale a pena trocar de coletor?                | [Critérios de comparação e opções por versão](../skills/java/references/memory-gc/collector-selection.md) |
| O G1 não consegue evacuar regiões?            | [G1](../skills/java/references/memory-gc/g1gc-tuning.md)                                                  |
| A alocação trava apesar de pausas curtas?     | [ZGC](../skills/java/references/memory-gc/zgc-diagnostics.md)                                             |
| Há atrasos de alocação ou ciclos degenerados? | [Shenandoah](../skills/java/references/memory-gc/shenandoah-diagnostics.md)                               |

| Nome anterior                      | Destino na versão 2                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `jvm-memory-regions`               | [Orçamento de memória](../skills/java/references/memory-gc/native-memory-rss.md)                      |
| `allocation-profiling`             | [Perfil de alocações](../skills/java/references/memory-gc/allocation-pressure.md)                     |
| `heap-dump-analysis`               | [Análise de heap dumps](../skills/java/references/memory-gc/leak-forensics.md)                        |
| `java-reference-types-and-leaks`   | [Retenção e vazamentos](../skills/java/references/memory-gc/leak-forensics.md)                        |
| `jhsdb-and-core-dumps`             | [Evidências de falha de memória](../skills/java/references/memory-gc/oom-triage.md)                   |
| `metaspace-internals`              | [Metaspace e uso de classes](../skills/java/references/memory-gc/native-memory-rss.md)                |
| `object-layout-and-footprint`      | [Tamanho de alocação e impacto observado](../skills/java/references/memory-gc/allocation-pressure.md) |
| `off-heap-memory`                  | [Memória nativa e buffers](../skills/java/references/memory-gc/native-memory-rss.md)                  |
| `gc-fundamentals`                  | [Interpretação das evidências](../skills/java/references/memory-gc/gc-log-analysis.md)                |
| `jvm-gc-tuning`                    | [Escolha do coletor](../skills/java/references/memory-gc/collector-selection.md)                      |
| `g1-internals`                     | [Evacuação e custo das fases](../skills/java/references/memory-gc/g1gc-tuning.md)                     |
| `g1-concurrent-marking`            | [Marcação e recuperação de espaço](../skills/java/references/memory-gc/g1gc-tuning.md)                |
| `g1-tuning-for-slo`                | [Ajustes do G1 por SLO](../skills/java/references/memory-gc/g1gc-tuning.md)                           |
| `zgc-and-shenandoah`               | [Comparação de coletores concorrentes](../skills/java/references/memory-gc/collector-selection.md)    |
| `zgc-generational-internals`       | [Ciclos e atrasos no ZGC](../skills/java/references/memory-gc/zgc-diagnostics.md)                     |
| `epsilon-and-shenandoah-internals` | [Diagnóstico do Shenandoah](../skills/java/references/memory-gc/shenandoah-diagnostics.md)            |
| `gc-log-analysis`                  | [Análise de logs de GC](../skills/java/references/memory-gc/gc-log-analysis.md)                       |
| `pause-attribution`                | [Atribuição de pausas](../skills/java/references/memory-gc/gc-log-analysis.md)                        |
| `safepoints`                       | [Safepoints e progresso da aplicação](../skills/java/references/memory-gc/gc-log-analysis.md)         |

## jvm-execution

**Instale** [`java`](../skills/java/SKILL.md) e consulte o [guia do tópico](../skills/java/references/execution.md).

| Decisão                                                    | Procedimento                                                                                              |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Faltam registros ou a gravação pode estar incompleta?      | [Captura e correlação](../skills/java/references/execution/capture.md)                                    |
| Qual instrução foi gerada no artefato implantado?          | [Bytecode e locais de chamada](../skills/java/references/execution/bytecode.md)                           |
| Qual compilador atuou e quando a aplicação aqueceu?        | [Níveis e aquecimento](../skills/java/references/execution/tiers-warmup.md)                               |
| A chamada foi incorporada ao código do chamador?           | [Inlining e despacho](../skills/java/references/execution/inlining-dispatch.md)                           |
| A alocação sobreviveu à otimização?                        | [Análise de escape e substituição escalar](../skills/java/references/execution/allocation-elimination.md) |
| A recompilação indica instabilidade ou troca de nível?     | [Desotimização e OSR](../skills/java/references/execution/deoptimization-osr.md)                          |
| Qual caminho atrasou a chegada ao safepoint?               | [Sincronização e pontos de verificação](../skills/java/references/execution/safepoints.md)                |
| O cache impediu novas compilações?                         | [Cache de código](../skills/java/references/execution/code-cache.md)                                      |
| O compilador emitiu instruções vetoriais ou um intrínseco? | [Código gerado](../skills/java/references/execution/generated-code.md)                                    |
| O uso de cache ou código nativo mudou a inicialização?     | [AOT e execução nativa](../skills/java/references/execution/aot-native.md)                                |

| Nome anterior                        | Destino na versão 2                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `jvm-bytecode`                       | [Instruções e BCI](../skills/java/references/execution/bytecode.md)                       |
| `jvm-class-loading`                  | Retirado                                                                                  |
| `startup-cds-crac-leyden`            | [Efeito na execução](../skills/java/references/execution/aot-native.md)                   |
| `jdk-upgrade-impact`                 | Retirado                                                                                  |
| `java-reflection-and-method-handles` | [Custo de invocações dinâmicas](../skills/java/references/execution/inlining-dispatch.md) |
| `jit-compilation`                    | [Progressão entre níveis](../skills/java/references/execution/tiers-warmup.md)            |
| `compilation-and-inlining-logs`      | [Captura e identidade da compilação](../skills/java/references/execution/capture.md)      |
| `jit-inlining-and-escape-analysis`   | [Decisão por chamada](../skills/java/references/execution/inlining-dispatch.md)           |
| `escape-analysis-internals`          | [Eliminação da alocação](../skills/java/references/execution/allocation-elimination.md)   |
| `deoptimization`                     | [Invalidações e desotimização](../skills/java/references/execution/deoptimization-osr.md) |
| `code-cache-segments`                | [Pressão por segmento](../skills/java/references/execution/code-cache.md)                 |
| `c2-sea-of-nodes`                    | [Evidência de transformação](../skills/java/references/execution/generated-code.md)       |
| `reading-jit-assembly`               | [Código de máquina](../skills/java/references/execution/generated-code.md)                |
| `graalvm-jit`                        | [Identificação do compilador Graal](../skills/java/references/execution/tiers-warmup.md)  |
| `graalvm-native-image`               | [Execução do binário](../skills/java/references/execution/aot-native.md)                  |
| `jni-and-ffm`                        | Retirado                                                                                  |
| `simd-and-vector-api`                | [Verificação de vetorização](../skills/java/references/execution/generated-code.md)       |
| `project-valhalla`                   | Retirado                                                                                  |

## java-performance

**Instale** [`java`](../skills/java/SKILL.md) e consulte o [guia do tópico](../skills/java/references/performance.md).

| Nome anterior                     | Escopo da versão 4                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `java-performance`                | [Escolher a primeira medição](../skills/java/references/performance/profiling.md)                             |
| `performance-incident-response`   | [Coletar sem atrasar a recuperação](../skills/java/references/performance/profiling.md)                       |
| `incident-evidence-capture`       | [Preservar dados do processo afetado](../skills/java/references/performance/profiling.md)                     |
| `performance-methodology`         | [Definir a comparação e a decisão](../skills/java/references/performance/verification.md)                     |
| `jvm-performance-review`          | [Verificar flags, coletor e limites do contêiner](../skills/java/references/performance/runtime-container.md) |
| `architecture-and-performance`    | Retirado                                                                                                      |
| `jfr-and-async-profiler`          | [Escolher evento e janela](../skills/java/references/performance/profiling.md)                                |
| `jfr-advanced`                    | [Conferir cobertura e limites de eventos](../skills/java/references/performance/profiling.md)                 |
| `async-profiler-advanced`         | [Verificar mecanismo, prazo e encerramento](../skills/java/references/performance/profiling.md)               |
| `flame-graph-analysis`            | [Interpretar pesos e pilhas](../skills/java/references/performance/profiling.md)                              |
| `ebpf-for-jvm`                    | [Identificar a lacuna que exige análise do kernel](../skills/java/references/performance/profiling.md)        |
| `continuous-profiling`            | [Reaproveitar gravações existentes](../skills/java/references/performance/profiling.md)                       |
| `unified-logging`                 | [Coletar e interpretar logs de GC e safepoints](../skills/java/references/performance/gc-memory.md)           |
| `structured-logging`              | Retirado                                                                                                      |
| `metrics-and-cardinality`         | Retirado                                                                                                      |
| `distributed-tracing-design`      | Retirado                                                                                                      |
| `opentelemetry-performance`       | Retirado                                                                                                      |
| `jmh-microbenchmarks`             | [Construir o experimento](../skills/java/references/performance/jmh-benchmarking.md)                          |
| `jmh-advanced`                    | [Validar estado, forks, resultados e perfis](../skills/java/references/performance/jmh-benchmarking.md)       |
| `load-testing`                    | [Reproduzir a carga da JVM](../skills/java/references/performance/verification.md)                            |
| `load-testing-advanced`           | [Controlar carga oferecida e interferência](../skills/java/references/performance/verification.md)            |
| `coordinated-omission`            | [Detectar viés de chegada](../skills/java/references/performance/verification.md)                             |
| `performance-regression-ci`       | [Validar os resultados antes da promoção](../skills/java/references/performance/verification.md)              |
| `jvm-ml-inference`                | Retirado                                                                                                      |
| `capacity-planning`               | Retirado                                                                                                      |
| `latency-statistics`              | [Comparar distribuições e incerteza](../skills/java/references/performance/verification.md)                   |
| `tail-latency-analysis`           | [Atribuir a latência da coorte lenta](../skills/java/references/performance/verification.md)                  |
| `littles-law-and-queueing`        | Retirado                                                                                                      |
| `queueing-models`                 | Retirado                                                                                                      |
| `universal-scalability-law`       | Retirado                                                                                                      |
| `low-latency-jvm`                 | [Correlacionar variações de latência com compilação](../skills/java/references/performance/hot-path-jit.md)   |
| `slo-and-alerting`                | Retirado                                                                                                      |
| `performance-engineering-program` | Retirado                                                                                                      |

## java-concurrency

**Instale** [`java`](../skills/java/SKILL.md) e consulte o [guia do tópico](../skills/java/references/concurrency.md).

| Pacote anterior                            | Guia local                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `java-concurrency`                         | [Triagem de concorrência](../skills/java/references/concurrency/triage/guide.md)                                          |
| `java-thread-safety-contracts`             | [Contratos de segurança entre threads](../skills/java/references/concurrency/java-thread-safety-contracts/guide.md)       |
| `java-memory-model`                        | [Modelo de memória Java](../skills/java/references/concurrency/java-memory-model/guide.md)                                |
| `concurrent-collections-and-synchronizers` | [Coleções e sincronizadores](../skills/java/references/concurrency/concurrent-collections-and-synchronizers/guide.md)     |
| `varhandles-and-memory-ordering`           | [VarHandle e ordenação de memória](../skills/java/references/concurrency/varhandles-and-memory-ordering/guide.md)         |
| `lock-free-patterns`                       | [Algoritmos sem bloqueio](../skills/java/references/concurrency/lock-free-patterns/guide.md)                              |
| `lock-inflation`                           | [Inflação de monitores](../skills/java/references/concurrency/lock-inflation/guide.md)                                    |
| `false-sharing-and-contended`              | [Falso compartilhamento e Contended](../skills/java/references/concurrency/false-sharing-and-contended/guide.md)          |
| `concurrency-diagnostics`                  | [Diagnóstico de concorrência](../skills/java/references/concurrency/concurrency-diagnostics/guide.md)                     |
| `concurrency-testing`                      | [Testes de concorrência](../skills/java/references/concurrency/concurrency-testing/guide.md)                              |
| `executors-and-task-lifecycle`             | [Executores e ciclo de vida das tarefas](../skills/java/references/concurrency/executors-and-task-lifecycle/guide.md)     |
| `forkjoinpool-and-work-stealing`           | [ForkJoinPool e roubo de trabalho](../skills/java/references/concurrency/forkjoinpool-and-work-stealing/guide.md)         |
| `completablefuture-composition`            | [Composição com CompletableFuture](../skills/java/references/concurrency/completablefuture-composition/guide.md)          |
| `cancellation-and-interruption`            | [Cancelamento e interrupção](../skills/java/references/concurrency/cancellation-and-interruption/guide.md)                |
| `structured-concurrency`                   | [Concorrência estruturada](../skills/java/references/concurrency/structured-concurrency/guide.md)                         |
| `concurrency-limiting-and-bulkheads`       | [Limites de concorrência e isolamento](../skills/java/references/concurrency/concurrency-limiting-and-bulkheads/guide.md) |
| `thread-sizing-and-virtual-threads`        | [Dimensionamento de threads](../skills/java/references/concurrency/thread-sizing-and-virtual-threads/guide.md)            |
| `blocking-and-nonblocking-io`              | [I/O bloqueante e não bloqueante](../skills/java/references/concurrency/blocking-and-nonblocking-io/guide.md)             |
| `reactive-and-virtual-thread-selection`    | [Reativo ou threads virtuais](../skills/java/references/concurrency/reactive-and-virtual-thread-selection/guide.md)       |
| `reactive-backpressure`                    | [Controle de fluxo reativo](../skills/java/references/concurrency/reactive-backpressure/guide.md)                         |
| `virtual-thread-migration`                 | [Migração para threads virtuais](../skills/java/references/concurrency/virtual-thread-migration/guide.md)                 |
| `virtual-threads-internals`                | [Funcionamento das threads virtuais](../skills/java/references/concurrency/virtual-threads-internals/guide.md)            |
| `scoped-values`                            | [Valores com escopo](../skills/java/references/concurrency/scoped-values/guide.md)                                        |

## jvm-platform

**Instale** [`java`](../skills/java/SKILL.md) e consulte o [guia do tópico](../skills/java/references/platform.md).

| Decisão                                                                     | Roteiro                                                                                      |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Compatibilidade da versão, opções de inicialização e recursos experimentais | [Compatibilidade](../skills/java/references/platform/runtime-compatibility.md)               |
| Identidade de classes, JPMS, reflexão e descoberta de serviços              | [Classes e módulos](../skills/java/references/platform/classloading-jpms.md)                 |
| Bytecode, estado do compilador, cache de código e instrumentação            | [Bytecode e agentes](../skills/java/references/platform/bytecode-jit-agents.md)              |
| ABI, permissões e ciclo de vida de recursos JNI e FFM                       | [Integração nativa](../skills/java/references/platform/native-interop.md)                    |
| Limites efetivos, memória, CPU, sinais e encerramento                       | [Contêineres e SO](../skills/java/references/platform/containers-os.md)                      |
| Falhas fatais, OOME, Metaspace e encerramentos 137/143                      | [Diagnóstico](../skills/java/references/platform/runtime-diagnostics.md)                     |
| Imagem personalizada e presença de módulos e provedores                     | [Empacotamento com jlink](../skills/java/references/platform/packaging-jlink.md)             |
| Treinamento, uso de caches e metadados de alcance                           | [AppCDS, AOT e Native Image](../skills/java/references/platform/startup-aot-native-image.md) |

| Tópico anterior                       | Destino                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------ |
| `linux-for-jvm`                       | [Diagnóstico do processo](../skills/java/references/platform/runtime-diagnostics.md) |
| `container-awareness`                 | [Limites e recursos](../skills/java/references/platform/containers-os.md)            |
| `kubernetes-service-lifecycle`        | [Sinais e encerramento](../skills/java/references/platform/containers-os.md)         |
| `cpu-cache-and-numa`                  | Retirado                                                                             |
| `numa-and-cpu-affinity`               | Retirado                                                                             |
| `tcp-tuning`                          | Retirado                                                                             |
| `grpc-http2-service-mesh-performance` | Retirado                                                                             |
| `io-uring-and-zero-copy`              | Retirado                                                                             |
| `serialization-performance`           | Retirado                                                                             |
| `sidecar-pattern`                     | Retirado                                                                             |
| `adapter-sidecar-pattern`             | Retirado                                                                             |
| `ambassador-pattern`                  | Retirado                                                                             |

## distributed-systems

**Instale** [`architecture`](../skills/architecture/SKILL.md) e consulte o [guia do tópico](../skills/architecture/references/distributed.md).

| Pacote anterior                         | Protocolo para a decisão distribuída                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `distributed-systems`                   | [Diagnóstico inicial](../skills/architecture/references/distributed/failure-triage.md)                             |
| `failure-models`                        | [Modelos de falha](../skills/architecture/references/distributed/failure-triage.md)                                |
| `distributed-failure-catalogue`         | [Catálogo de falhas](../skills/architecture/references/distributed/failure-triage.md)                              |
| `distribution-boundaries`               | [Fronteiras de distribuição](../skills/architecture/references/distributed/failure-triage.md)                      |
| `microservices-architecture`            | [Falhas entre serviços](../skills/architecture/references/distributed/failure-triage.md)                           |
| `service-data-ownership`                | [Propriedade dos dados](../skills/architecture/references/distributed/delivery-idempotency.md)                     |
| `stateless-service-design`              | [Serviços sem estado](../skills/architecture/references/distributed/replication-consistency.md)                    |
| `session-state-strategies`              | [Estado de sessão](../skills/architecture/references/distributed/replication-consistency.md)                       |
| `gof-patterns-and-distribution`         | [Chamadas remotas ocultas por padrões locais](../skills/architecture/references/distributed/failure-triage.md)     |
| `rpc-and-api-contracts`                 | [Contratos de APIs e RPC](../skills/architecture/references/distributed/compatibility-rollout.md)                  |
| `api-gateway-and-bff`                   | [API Gateway e BFF](../skills/architecture/references/distributed/routing-discovery.md)                            |
| `service-discovery`                     | [Descoberta de serviços](../skills/architecture/references/distributed/routing-discovery.md)                       |
| `load-balancing-and-routing`            | [Balanceamento e roteamento](../skills/architecture/references/distributed/routing-discovery.md)                   |
| `service-identity-and-trust`            | [Identidade e confiança entre serviços](../skills/architecture/references/distributed/routing-discovery.md)        |
| `cross-service-query-design`            | [Consultas entre serviços](../skills/architecture/references/distributed/replication-consistency.md)               |
| `scatter-gather`                        | [Agregação de respostas paralelas](../skills/architecture/references/distributed/fanout-aggregation.md)            |
| `distributed-aggregation-and-barriers`  | [Agregação e barreiras](../skills/architecture/references/distributed/fanout-aggregation.md)                       |
| `progressive-service-delivery`          | [Implantação progressiva](../skills/architecture/references/distributed/compatibility-rollout.md)                  |
| `timeouts-and-deadlines`                | [Tempos limite e prazos](../skills/architecture/references/distributed/resilience-overload.md)                     |
| `retries-and-backoff`                   | [Retentativas e espera progressiva](../skills/architecture/references/distributed/resilience-overload.md)          |
| `idempotency`                           | [Idempotência](../skills/architecture/references/distributed/delivery-idempotency.md)                              |
| `circuit-breakers`                      | [Circuit breakers](../skills/architecture/references/distributed/resilience-overload.md)                           |
| `rate-limiting-and-load-shedding`       | [Limitação de taxa e descarte de carga](../skills/architecture/references/distributed/resilience-overload.md)      |
| `cascading-failures`                    | [Falhas em cascata](../skills/architecture/references/distributed/resilience-overload.md)                          |
| `distributed-systems-testing`           | [Testes de sistemas distribuídos](../skills/architecture/references/distributed/failure-injection.md)              |
| `consistency-models`                    | [Modelos de consistência](../skills/architecture/references/distributed/replication-consistency.md)                |
| `consensus-and-quorums`                 | [Consenso e quóruns](../skills/architecture/references/distributed/replication-consistency.md)                     |
| `leader-election`                       | [Eleição de líder](../skills/architecture/references/distributed/coordination-fencing.md)                          |
| `distributed-locks-and-leases`          | [Bloqueios e concessões](../skills/architecture/references/distributed/coordination-fencing.md)                    |
| `distributed-transactions-and-sagas`    | [Transações distribuídas e sagas](../skills/architecture/references/distributed/transactions-sagas.md)             |
| `sharding-and-partitioning`             | [Particionamento de dados](../skills/architecture/references/distributed/sharding-rebalance.md)                    |
| `consistent-hashing`                    | [Hashing consistente](../skills/architecture/references/distributed/sharding-rebalance.md)                         |
| `hot-partitions-and-rebalancing`        | [Partições sobrecarregadas e rebalanceamento](../skills/architecture/references/distributed/sharding-rebalance.md) |
| `caching-strategies`                    | [Estratégias de cache](../skills/architecture/references/distributed/replication-consistency.md)                   |
| `cache-sharding-and-replication`        | [Particionamento e replicação de cache](../skills/architecture/references/distributed/replication-consistency.md)  |
| `event-driven-architecture`             | [Arquitetura orientada a eventos](../skills/architecture/references/distributed/delivery-idempotency.md)           |
| `event-sourcing`                        | [Event sourcing](../skills/architecture/references/distributed/ordering-replay.md)                                 |
| `delivery-semantics`                    | [Semântica de entrega](../skills/architecture/references/distributed/delivery-idempotency.md)                      |
| `message-ordering-and-partitioning`     | [Ordenação e particionamento de mensagens](../skills/architecture/references/distributed/ordering-replay.md)       |
| `schema-evolution-and-compatibility`    | [Evolução e compatibilidade de esquemas](../skills/architecture/references/distributed/compatibility-rollout.md)   |
| `task-queues-and-competing-consumers`   | [Filas e consumidores concorrentes](../skills/architecture/references/distributed/consumers-streams.md)            |
| `poison-messages-and-dlq`               | [Mensagens problemáticas e DLQ](../skills/architecture/references/distributed/delivery-idempotency.md)             |
| `kafka-consumers-in-java`               | [Consumidores Kafka em Java](../skills/architecture/references/distributed/consumers-streams.md)                   |
| `streaming-pipeline-topologies`         | [Topologias de processamento de fluxos](../skills/architecture/references/distributed/consumers-streams.md)        |
| `stream-processing-runtime-performance` | [Desempenho do processamento de fluxos](../skills/architecture/references/distributed/consumers-streams.md)        |

## java-language

**Instale** [`java`](../skills/java/SKILL.md) e consulte o [guia do tópico](../skills/java/references/language.md).

| Former package                           | Local guide                                                                                                             |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `java-annotations`                       | [Java Annotations](../skills/java/references/language/annotations/guide.md)                                             |
| `java-api-design`                        | [Java API Design](../skills/java/references/language/api-design/guide.md)                                               |
| `java-application-security-basics`       | [Java Application Security Basics](../skills/java/references/language/application-security-basics/guide.md)             |
| `java-build-and-dependencies`            | [Java Build and Dependencies](../skills/java/references/language/build-and-dependencies/guide.md)                       |
| `java-clean-code`                        | [Java Clean Code](../skills/java/references/language/clean-code/guide.md)                                               |
| `java-code-smells`                       | [Java Code Smells](../skills/java/references/language/code-smells/guide.md)                                             |
| `java-cohesion-coupling`                 | [Java Cohesion and Coupling](../skills/java/references/language/cohesion-coupling/guide.md)                             |
| `java-composition-over-inheritance`      | [Composition over Inheritance](../skills/java/references/language/composition-over-inheritance/guide.md)                |
| `java-date-and-time`                     | [Java Date and Time](../skills/java/references/language/date-and-time/guide.md)                                         |
| `java-defensive-programming`             | [Java Defensive Programming](../skills/java/references/language/defensive-programming/guide.md)                         |
| `java-dependency-inversion`              | [Java Dependency Inversion](../skills/java/references/language/dependency-inversion/guide.md)                           |
| `java-design-by-contract`                | [Java Design by Contract](../skills/java/references/language/design-by-contract/guide.md)                               |
| `java-dry-kiss-yagni`                    | [DRY, KISS and YAGNI as Economic Decisions](../skills/java/references/language/dry-kiss-yagni/guide.md)                 |
| `java-enums`                             | [Java Enums](../skills/java/references/language/enums/guide.md)                                                         |
| `java-exception-design`                  | [Java Exception Design](../skills/java/references/language/exception-design/guide.md)                                   |
| `java-fluent-apis`                       | [Java Fluent APIs](../skills/java/references/language/fluent-apis/guide.md)                                             |
| `java-generics`                          | [Java Generics](../skills/java/references/language/generics/guide.md)                                                   |
| `java-immutability`                      | [Java Immutability](../skills/java/references/language/immutability/guide.md)                                           |
| `java-lambdas-and-functional-interfaces` | [Java Lambdas and Functional Interfaces](../skills/java/references/language/lambdas-and-functional-interfaces/guide.md) |
| `java-law-of-demeter`                    | [Java Law of Demeter](../skills/java/references/language/law-of-demeter/guide.md)                                       |
| `java-null-safety`                       | [Java Null Safety](../skills/java/references/language/null-safety/guide.md)                                             |
| `java-numeric-types`                     | [Java Numeric Types](../skills/java/references/language/numeric-types/guide.md)                                         |
| `java-object-construction`               | [Java Object Construction](../skills/java/references/language/object-construction/guide.md)                             |
| `java-object-contracts`                  | [Java Object Contracts](../skills/java/references/language/object-contracts/guide.md)                                   |
| `java-optional`                          | [Java Optional](../skills/java/references/language/optional/guide.md)                                                   |
| `java-refactoring`                       | [Java Refactoring](../skills/java/references/language/refactoring/guide.md)                                             |
| `java-resource-management`               | [Java Resource Management](../skills/java/references/language/resource-management/guide.md)                             |
| `java-serialization-hardening`           | [Java Serialization Hardening](../skills/java/references/language/serialization-hardening/guide.md)                     |
| `java-solid`                             | [Java SOLID Review](../skills/java/references/language/solid/guide.md)                                                  |
| `java-streams`                           | [Java Streams](../skills/java/references/language/streams/guide.md)                                                     |
| `java-strings-and-text`                  | [Java Strings and Text](../skills/java/references/language/strings-and-text/guide.md)                                   |
| `java-tell-dont-ask`                     | [Java Tell, Don't Ask](../skills/java/references/language/tell-dont-ask/guide.md)                                       |
| `refactoring-automation`                 | [Refactoring Automation](../skills/java/references/language/refactoring-automation/guide.md)                            |

## gof-design-patterns

**Instale** [`architecture`](../skills/architecture/SKILL.md) e consulte o [guia do tópico](../skills/architecture/references/patterns.md).

| Decisão                                                         | Guia                                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Construir, copiar ou controlar o ciclo de vida de objetos       | [Criação](../skills/architecture/references/patterns/creational.md)       |
| Traduzir contratos, compor objetos ou controlar acesso          | [Estrutura](../skills/architecture/references/patterns/structural.md)     |
| Selecionar políticas, validar transições ou coordenar callbacks | [Comportamento](../skills/architecture/references/patterns/behavioral.md) |

| Pacote anterior               | Destino na versão 2                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| `gof-pattern-thinking`        | [Raciocínio e alternativas simples](../skills/architecture/references/patterns.md)  |
| `gof-pattern-selection`       | [Seleção e composição](../skills/architecture/references/patterns.md)               |
| `gof-pattern-confusion`       | [Padrões com estruturas semelhantes](../skills/architecture/references/patterns.md) |
| `gof-pattern-antipatterns`    | [Antipadrões e simplificação](../skills/architecture/references/patterns.md)        |
| `gof-patterns-in-modern-java` | [Alternativas em Java moderno](../skills/architecture/references/patterns.md)       |
| `gof-abstract-factory`        | [Abstract Factory](../skills/architecture/references/patterns/creational.md)        |
| `gof-builder`                 | [Builder](../skills/architecture/references/patterns/creational.md)                 |
| `gof-factory-method`          | [Factory Method](../skills/architecture/references/patterns/creational.md)          |
| `gof-prototype`               | [Prototype](../skills/architecture/references/patterns/creational.md)               |
| `gof-singleton`               | [Singleton](../skills/architecture/references/patterns/creational.md)               |
| `gof-adapter`                 | [Adapter](../skills/architecture/references/patterns/structural.md)                 |
| `gof-bridge`                  | [Bridge](../skills/architecture/references/patterns/structural.md)                  |
| `gof-composite`               | [Composite](../skills/architecture/references/patterns/structural.md)               |
| `gof-decorator`               | [Decorator](../skills/architecture/references/patterns/structural.md)               |
| `gof-facade`                  | [Facade](../skills/architecture/references/patterns/structural.md)                  |
| `gof-flyweight`               | [Flyweight](../skills/architecture/references/patterns/structural.md)               |
| `gof-proxy`                   | [Proxy](../skills/architecture/references/patterns/structural.md)                   |
| `gof-chain-of-responsibility` | [Chain of Responsibility](../skills/architecture/references/patterns/behavioral.md) |
| `gof-command`                 | [Command](../skills/architecture/references/patterns/behavioral.md)                 |
| `gof-interpreter`             | [Interpreter](../skills/architecture/references/patterns/behavioral.md)             |
| `gof-iterator`                | [Iterator](../skills/architecture/references/patterns/behavioral.md)                |
| `gof-mediator`                | [Mediator](../skills/architecture/references/patterns/behavioral.md)                |
| `gof-memento`                 | [Memento](../skills/architecture/references/patterns/behavioral.md)                 |
| `gof-observer`                | [Observer](../skills/architecture/references/patterns/behavioral.md)                |
| `gof-state`                   | [State](../skills/architecture/references/patterns/behavioral.md)                   |
| `gof-strategy`                | [Strategy](../skills/architecture/references/patterns/behavioral.md)                |
| `gof-template-method`         | [Template Method](../skills/architecture/references/patterns/behavioral.md)         |
| `gof-visitor`                 | [Visitor](../skills/architecture/references/patterns/behavioral.md)                 |

## enterprise-application-architecture

**Instale** [`architecture`](../skills/architecture/SKILL.md) e consulte o [guia do tópico](../skills/architecture/references/application.md).

| Nome anterior                         | Guia local na versão 3                                                                                  | Próximo passo                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `enterprise-application-architecture` | [Decisão e verificação](../skills/architecture/references/application/decisions-and-verification.md)    | Definir restrições e registrar a escolha          |
| `layering-and-boundaries`             | [Fronteiras](../skills/architecture/references/application/boundaries-and-ownership.md)                 | Definir quem pode alterar cada dado               |
| `domain-logic-organization`           | [Invariantes](../skills/architecture/references/application/boundaries-and-ownership.md)                | Modelagem em `java-ddd`                           |
| `service-layer-design`                | [Operações](../skills/architecture/references/application/boundaries-and-ownership.md)                  | Casos de uso e arquivos de apoio em `java-ddd`    |
| `humble-objects-and-functional-core`  | [Efeitos](../skills/architecture/references/application/messaging-and-consistency.md)                   | Separar decisão, persistência e entrega           |
| `enterprise-base-patterns`            | [Isolamento](../skills/architecture/references/application/resilience-and-isolation.md)                 | Limitar dependências externas                     |
| `data-source-patterns`                | [Acesso a dados](../skills/architecture/references/application/boundaries-and-ownership.md)             | Integração com JPA em `spring-boot`               |
| `repository-pattern`                  | [Autoridade de escrita](../skills/architecture/references/application/boundaries-and-ownership.md)      | Repositórios de domínio em `java-ddd`             |
| `query-objects-and-specifications`    | [Custo de leitura](../skills/architecture/references/application/scalability-and-capacity.md)           | Planos e índices em `database-performance`        |
| `orm-structural-mapping`              | [Migração de dados](../skills/architecture/references/application/contract-evolution.md)                | Mapeamentos em `spring-boot`                      |
| `orm-behavioral-patterns`             | [Limites de recursos](../skills/architecture/references/application/scalability-and-capacity.md)        | Custo de consultas em `database-performance`      |
| `inheritance-mapping-strategies`      | [Evolução do esquema](../skills/architecture/references/application/contract-evolution.md)              | Verificar leitores antigos e novos                |
| `metadata-mapping`                    | [Compatibilidade](../skills/architecture/references/application/contract-evolution.md)                  | Validar o esquema implantado                      |
| `enterprise-transactions`             | [Atomicidade e recuperação](../skills/architecture/references/application/messaging-and-consistency.md) | Intercepção transacional em `spring-boot`         |
| `offline-concurrency-control`         | [Conflitos de escrita](../skills/architecture/references/application/boundaries-and-ownership.md)       | Rejeitar alterações baseadas em versões obsoletas |
| `mvc-and-request-handling`            | [Limites de chamadas](../skills/architecture/references/application/resilience-and-isolation.md)        | Configuração HTTP em `spring-boot`                |
| `view-and-representation-patterns`    | [Representações](../skills/architecture/references/application/contract-evolution.md)                   | Preservar o contrato externo                      |
| `remote-facade-and-dto`               | [Contratos de API](../skills/architecture/references/application/contract-evolution.md)                 | Verificar consumidores e versões                  |
| `pattern-selection-and-composition`   | [Alternativas](../skills/architecture/references/application/decisions-and-verification.md)             | Justificar o custo da distribuição                |
| `patterns-and-modern-frameworks`      | [Contenção de falhas](../skills/architecture/references/application/resilience-and-isolation.md)        | Configuração em `spring-boot`                     |
| `enterprise-architecture-smells`      | [Revisão](../skills/architecture/references/application/decisions-and-verification.md)                  | Demonstrar dano e verificar a correção            |

## architecture-governance

**Instale** [`architecture`](../skills/architecture/SKILL.md) e consulte o [guia do tópico](../skills/architecture/references/governance.md).

| Pacote anterior                       | Guia local                                                                                                                 |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `architecture-characteristics`        | [Padrões e severidade](../skills/architecture/references/governance/characteristics/guide.md)                              |
| `architecture-trade-off-analysis`     | [Rejeição de alternativas](../skills/architecture/references/governance/trade-off-analysis/guide.md)                       |
| `architecture-decision-making`        | [Decisões arquiteturais e ADRs](../skills/architecture/references/governance/decision-making/guide.md)                     |
| `technical-debt-decisions`            | [Dívida e exceções com prazo](../skills/architecture/references/governance/technical-debt-decisions/guide.md)              |
| `architecture-coupling-and-quanta`    | [Impacto nas dependências](../skills/architecture/references/governance/coupling-and-quanta/guide.md)                      |
| `component-and-release-boundaries`    | [Ciclos, dependências e licenças](../skills/architecture/references/governance/component-and-release-boundaries/guide.md)  |
| `framework-coupling-and-independence` | [Restrições de frameworks](../skills/architecture/references/governance/framework-coupling-and-independence/guide.md)      |
| `architecture-fitness-functions`      | [Critérios verificáveis e governança](../skills/architecture/references/governance/fitness-functions/guide.md)             |
| `architecture-testing`                | [Verificação de contratos e controles](../skills/architecture/references/governance/testing/guide.md)                      |
| `architecture-refactoring-paths`      | [Correção de desvios](../skills/architecture/references/governance/refactoring-paths/guide.md)                             |
| `legacy-enterprise-modernization`     | [Critérios de transição e retirada](../skills/architecture/references/governance/legacy-enterprise-modernization/guide.md) |

## java-testing-strategy

**Instale** [`java`](../skills/java/SKILL.md) e consulte o [guia do tópico](../skills/java/references/testing.md).

O [exemplo de código legado](../skills/java/scripts/renewal-service/verify.sh)
requer uma cópia descartável, shell POSIX e JDK 21 ou superior.

| Condição                                         | Guia                                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| SQL, migração, transação ou bloqueio             | [Persistência e Testcontainers](../skills/java/references/testing/persistence-testcontainers.md) |
| Cliente, endpoint ou contrato HTTP               | [Contratos HTTP](../skills/java/references/testing/http-contracts.md)                            |
| Serialização de eventos, entrega ou confirmação  | [Mensageria e Testcontainers](../skills/java/references/testing/messaging-testcontainers.md)     |
| Relógio, concorrência ou teste intermitente      | [Determinismo e sincronização](../skills/java/references/testing/async-determinism.md)           |
| Escopo, configuração ou reutilização de contexto | [Contextos Spring](../skills/java/references/testing/spring-context.md)                          |

| Pacote anterior            | Guia local                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| `java-testing-strategy`    | [Estratégia e níveis de teste](../skills/java/references/testing/strategy/guide.md)                |
| `java-test-design`         | [Desenho e determinismo dos testes](../skills/java/references/testing/test-design/guide.md)        |
| `java-test-doubles`        | [Dublês de teste e Mockito](../skills/java/references/testing/test-doubles/guide.md)               |
| `tdd`                      | [Desenvolvimento orientado a testes](../skills/java/references/testing/tdd/guide.md)               |
| `java-legacy-code-testing` | [Testes de caracterização e código legado](../skills/java/references/testing/legacy-code/guide.md) |
| `quality-gates`            | [Execução e evidências dos testes](../skills/java/references/testing/quality-gates/guide.md)       |

## development

**Instale** [`development`](../skills/development/SKILL.md).

Substitua `engineering-workflow` e `skill-engineering` por uma única instalação
de `development`. Os nomes antigos continuam disponíveis na busca. Para obter o
novo pacote, use `install development` e siga os [passos de migração](../SKILLS.md#migração).

| Nome anterior                       | Destino atual                                                                                                  |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `engineering-workflow`              | [Desenvolvimento e entrega de software](../skills/development/SKILL.md#development)                            |
| `clean-delivery-workflow`           | [Entrega de uma alteração](../skills/development/SKILL.md#execution)                                           |
| `coding-agent-discipline`           | [Disciplina do agente de programação](../skills/development/references/verification.md#agent-discipline)       |
| `debugging`                         | [Diagnóstico e correção de defeitos](../skills/development/references/debugging/guide.md#isolate-the-failure)  |
| `collaborative-feature-definition`  | [Definição colaborativa de funcionalidades](../skills/development/references/scoping.md#define-together)       |
| `feature-engineering`               | [Ciclo de vida de uma funcionalidade](../skills/development/SKILL.md#risk-classification)                      |
| `requirements-and-acceptance`       | [Requisitos e critérios de aceitação](../skills/development/references/scoping.md#requirements-and-acceptance) |
| `feature-discovery`                 | [Descoberta do problema](../skills/development/references/scoping.md#discover-the-outcome)                     |
| `feature-context-analysis`          | [Contexto do projeto](../skills/development/references/scoping.md#trace-current-behavior)                      |
| `feature-requirement-clarification` | [Esclarecimento de requisitos](../skills/development/references/scoping.md#clarify-a-material-unknown)         |
| `feature-scope-analysis`            | [Delimitação do escopo](../skills/development/references/scoping.md#bound-the-change)                          |
| `feature-architecture-analysis`     | [Impacto arquitetural](../skills/development/references/risk-and-contracts.md#trace-impact)                    |
| `feature-risk-analysis`             | [Análise de riscos](../skills/development/references/risk-and-contracts.md#control-risk)                       |
| `feature-solution-analysis`         | [Comparação de soluções](../skills/development/references/decisions.md#compare-solutions)                      |
| `feature-feasibility-experiment`    | [Experimento de viabilidade](../skills/development/references/decisions.md#test-feasibility)                   |
| `feature-decision-analysis`         | [Decisão e justificativa](../skills/development/references/decisions.md#record-the-decision)                   |
| `feature-contract-definition`       | [Definição de contratos](../skills/development/references/risk-and-contracts.md#check-compatibility)           |
| `feature-decomposition`             | [Decomposição em incrementos](../skills/development/references/planning.md#slice-by-behavior)                  |
| `estimation-under-uncertainty`      | [Estimativas sob incerteza](../skills/development/references/planning.md#estimate-under-uncertainty)           |
| `feature-implementation-plan`       | [Plano de implementação](../skills/development/references/planning.md#implementation-plan)                     |
| `feature-readiness-review`          | [Prontidão e conclusão](../skills/development/references/verification.md#readiness)                            |
| `feature-execution`                 | [Execução do plano](../skills/development/references/verification.md#run-and-inspect)                          |
| `feature-progress-tracking`         | [Acompanhamento e retomada](../skills/development/references/handoff.md#reconcile-progress)                    |
| `code-review`                       | [Revisão de código](../skills/development/references/code-review/guide.md#return-a-verdict)                    |
| `engineering-communication`         | [Comunicação de engenharia](../skills/development/references/handoff.md#engineering-communication)             |
| `skill-engineering`                 | [Criação e revisão de skills](../skills/development/SKILL.md#skill-engineering)                                |

## database-performance

**Instale** [`database`](../skills/database/SKILL.md).

| Pacote anterior                           | Guia local                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `database-performance`                    | [Triagem de desempenho](../skills/database/references/triage/guide.md)                                                               |
| `sql-query-performance`                   | [Planos e desempenho de consultas SQL](../skills/database/references/sql-query-performance/guide.md)                                 |
| `database-index-design`                   | [Projeto de índices](../skills/database/references/database-index-design/guide.md)                                                   |
| `connection-pool-sizing`                  | [Dimensionamento de pools de conexões](../skills/database/references/connection-pool-sizing/guide.md)                                |
| `orm-fetch-and-batching-performance`      | [SQL gerado, N+1 e lotes](../skills/database/references/orm-fetch-and-batching-performance/guide.md)                                 |
| `postgresql-performance`                  | [PostgreSQL](../skills/database/references/postgresql-performance/guide.md)                                                          |
| `mysql-innodb-performance`                | [MySQL e InnoDB](../skills/database/references/mysql-innodb-performance/guide.md)                                                    |
| `sql-server-performance`                  | [SQL Server](../skills/database/references/sql-server-performance/guide.md)                                                          |
| `database-bulk-loading`                   | [Carga em massa](../skills/database/references/database-bulk-loading/guide.md)                                                       |
| `change-data-capture-operations`          | [Continuidade de CDC na origem](../skills/database/references/change-data-capture-operations/guide.md)                               |
| `online-database-schema-migrations`       | [Migrações de esquema com o sistema em operação](../skills/database/references/online-database-schema-migrations/guide.md)           |
| `database-engine-selection-and-migration` | [Comparação de carga e compatibilidade entre bancos](../skills/database/references/database-engine-selection-and-migration/guide.md) |

## spring-boot

**Instale** [`spring-boot`](../skills/spring-boot/SKILL.md).

| Pacote na série 1.x                  | Guia atual                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `spring-boot`                        | [Configuração, ciclo de vida e entrega de serviços](../skills/spring-boot/references/configuration/guide.md) |
| `spring-boot-clean-architecture`     | [Clean Architecture](../skills/spring-boot/references/clean-architecture/guide.md)                           |
| `spring-boot-hexagonal-architecture` | [Arquitetura hexagonal](../skills/spring-boot/references/hexagonal-architecture/guide.md)                    |
| `spring-boot-jpa`                    | [JPA, consultas e persistência](../skills/spring-boot/references/jpa/guide.md)                               |
| `spring-boot-observability`          | [Observabilidade e endpoints de gerenciamento](../skills/spring-boot/references/observability/guide.md)      |
| `spring-boot-testing`                | [Testes e integração](../skills/spring-boot/references/testing/guide.md)                                     |
| `spring-boot-web`                    | [Spring MVC, OpenAPI e Swagger UI](../skills/spring-boot/references/web/guide.md)                            |
| `spring-http-clients`                | [Clientes HTTP](../skills/spring-boot/references/http-clients/guide.md)                                      |
| `spring-security-for-apis`           | [Segurança de APIs](../skills/spring-boot/references/security-for-apis/guide.md)                             |
| `spring-transactions-and-events`     | [Transações e eventos](../skills/spring-boot/references/transactions-and-events/guide.md)                    |

## java-ddd

**Instale** [`architecture`](../skills/architecture/SKILL.md) e consulte o [guia do tópico](../skills/architecture/references/ddd.md).

| Pacote na série 1.x        | Guia na série 2.x                                                                                                 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `bounded-context-design`   | [Contextos delimitados e tradução entre modelos](../skills/architecture/references/ddd/bounded-contexts/guide.md) |
| `java-ddd`                 | [Modelo de domínio e contratos compartilhados](../skills/architecture/references/ddd/domain/guide.md)             |
| `java-ddd-aggregates`      | [Agregados, identidade e ciclo de vida](../skills/architecture/references/ddd/aggregates/guide.md)                |
| `java-ddd-domain-events`   | [Eventos de domínio e entrega](../skills/architecture/references/ddd/domain-events/guide.md)                      |
| `java-ddd-domain-services` | [Validação, serviços de domínio e fábricas](../skills/architecture/references/ddd/domain-services/guide.md)       |
| `java-ddd-repositories`    | [Gateways, busca e reconstrução](../skills/architecture/references/ddd/repositories/guide.md)                     |
| `java-ddd-testing`         | [Testes de domínio](../skills/architecture/references/ddd/testing/guide.md)                                       |
| `java-ddd-use-cases`       | [Casos de uso e testes de aplicação](../skills/architecture/references/ddd/use-cases/guide.md)                    |
| `java-ddd-value-objects`   | [Objetos de valor e identificadores](../skills/architecture/references/ddd/value-objects/guide.md)                |
