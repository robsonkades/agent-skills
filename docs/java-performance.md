# Diagnóstico de desempenho da JVM

A versão 4.0.0 de [java-performance](../skills/java-performance/SKILL.md) concentra a investigação
em evidências da JVM. Registre o ambiente, a carga e o objetivo. Sem uma medição de referência
e evidência do mecanismo, entregue o próximo teste seguro e suspenda a recomendação de ajuste.

Para investigar um processo encerrado por falta de memória, combine
[limites do contêiner](../skills/java-performance/references/runtime-container.md) e
[GC e memória](../skills/java-performance/references/gc-memory.md). Um aumento de RSS
com ocupação estável após o GC exige examinar também páginas residentes e memória nativa.
Para escrever um benchmark, use [JMH](../skills/java-performance/references/jmh-benchmarking.md).
Uma melhora local precisa de validação no serviço antes de justificar uma mudança em produção.

## Migração da versão 3

Os 33 nomes anteriores aparecem abaixo uma única vez. Cada link indica a parte do trabalho
ainda atendida. As seis referências são instaladas com a skill. Os nomes marcados como
**Retirado** saíram do pacote e da busca por aliases. Preserve a revisão do catálogo e o
lockfile da versão 3 se precisar reproduzir um fluxo antigo, inclusive o teste de contrato
do OpenTelemetry. Não há substituição automática para cálculo de réplicas ou desenho de alertas.

| Nome anterior                     | Escopo da versão 4                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `java-performance`                | [Escolher a primeira medição](../skills/java-performance/references/profiling.md)                             |
| `performance-incident-response`   | [Coletar sem atrasar a recuperação](../skills/java-performance/references/profiling.md)                       |
| `incident-evidence-capture`       | [Preservar dados do processo afetado](../skills/java-performance/references/profiling.md)                     |
| `performance-methodology`         | [Definir a comparação e a decisão](../skills/java-performance/references/verification.md)                     |
| `jvm-performance-review`          | [Verificar flags, coletor e limites do contêiner](../skills/java-performance/references/runtime-container.md) |
| `architecture-and-performance`    | Retirado                                                                                                      |
| `jfr-and-async-profiler`          | [Escolher evento e janela](../skills/java-performance/references/profiling.md)                                |
| `jfr-advanced`                    | [Conferir cobertura e limites de eventos](../skills/java-performance/references/profiling.md)                 |
| `async-profiler-advanced`         | [Verificar mecanismo, prazo e encerramento](../skills/java-performance/references/profiling.md)               |
| `flame-graph-analysis`            | [Interpretar pesos e pilhas](../skills/java-performance/references/profiling.md)                              |
| `ebpf-for-jvm`                    | [Identificar a lacuna que exige análise do kernel](../skills/java-performance/references/profiling.md)        |
| `continuous-profiling`            | [Reaproveitar gravações existentes](../skills/java-performance/references/profiling.md)                       |
| `unified-logging`                 | [Coletar e interpretar logs de GC e safepoints](../skills/java-performance/references/gc-memory.md)           |
| `structured-logging`              | Retirado                                                                                                      |
| `metrics-and-cardinality`         | Retirado                                                                                                      |
| `distributed-tracing-design`      | Retirado                                                                                                      |
| `opentelemetry-performance`       | Retirado                                                                                                      |
| `jmh-microbenchmarks`             | [Construir o experimento](../skills/java-performance/references/jmh-benchmarking.md)                          |
| `jmh-advanced`                    | [Validar estado, forks, resultados e perfis](../skills/java-performance/references/jmh-benchmarking.md)       |
| `load-testing`                    | [Reproduzir a carga da JVM](../skills/java-performance/references/verification.md)                            |
| `load-testing-advanced`           | [Controlar carga oferecida e interferência](../skills/java-performance/references/verification.md)            |
| `coordinated-omission`            | [Detectar viés de chegada](../skills/java-performance/references/verification.md)                             |
| `performance-regression-ci`       | [Validar os resultados antes da promoção](../skills/java-performance/references/verification.md)              |
| `jvm-ml-inference`                | Retirado                                                                                                      |
| `capacity-planning`               | Retirado                                                                                                      |
| `latency-statistics`              | [Comparar distribuições e incerteza](../skills/java-performance/references/verification.md)                   |
| `tail-latency-analysis`           | [Atribuir a latência da coorte lenta](../skills/java-performance/references/verification.md)                  |
| `littles-law-and-queueing`        | Retirado                                                                                                      |
| `queueing-models`                 | Retirado                                                                                                      |
| `universal-scalability-law`       | Retirado                                                                                                      |
| `low-latency-jvm`                 | [Correlacionar variações de latência com compilação](../skills/java-performance/references/hot-path-jit.md)   |
| `slo-and-alerting`                | Retirado                                                                                                      |
| `performance-engineering-program` | Retirado                                                                                                      |

Encaminhe SQL e pools JDBC a `database-performance`, concorrência a `java-concurrency`,
uso da linguagem a `java-language` e configuração web a `spring-boot`. Para análises
mais profundas, consulte `jvm-memory-gc`, `jvm-execution` ou `jvm-platform` conforme a evidência.
Essas sugestões são opcionais.

## Atualização

1. Confira agente, escopo, versão fixada e edições locais com `agent-skills list` e o lockfile.
2. Revise a prévia com `agent-skills install java-performance@4.0.0 --project --agent codex --dry-run`.
   Para Claude Code use `--agent claude`. Preserve o escopo da instalação anterior.
3. Aplique a versão explícita sem `--dry-run` quando os consumidores estiverem preparados.
   Confira as seis referências e a versão em `skills.lock` nas instalações de projeto.
