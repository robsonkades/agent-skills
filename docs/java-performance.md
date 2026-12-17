# Performance, profiling e observabilidade

A skill [java-performance](../skills/java-performance/SKILL.md) reúne os 33 guias da família na versão 3.0.0. A instalação básica inclui todos os guias e seus recursos. Indique a tarefa e o tópico desejado para que o agente leia apenas o material pertinente.

Comece pela triagem se a causa for incerta. Para incidentes, priorize a mitigação e as evidências que podem se perder. Os casos de avaliação de capacidade passam a usar esta skill. A instrumentação inclui [testes de contrato do OpenTelemetry](../skills/java-performance/references/opentelemetry-performance/contract-checks.md).

## Mapa de migração

| Pacote anterior                   | Guia local                                                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `java-performance`                | [Triagem de desempenho](../skills/java-performance/references/triage/guide.md)                                         |
| `performance-incident-response`   | [Resposta a incidentes de desempenho](../skills/java-performance/references/performance-incident-response/guide.md)    |
| `incident-evidence-capture`       | [Coleta de evidências em incidentes](../skills/java-performance/references/incident-evidence-capture/guide.md)         |
| `performance-methodology`         | [Método de investigação](../skills/java-performance/references/performance-methodology/guide.md)                       |
| `jvm-performance-review`          | [Revisão de desempenho da JVM](../skills/java-performance/references/jvm-performance-review/guide.md)                  |
| `architecture-and-performance`    | [Arquitetura e desempenho](../skills/java-performance/references/architecture-and-performance/guide.md)                |
| `jfr-and-async-profiler`          | [JFR e async-profiler](../skills/java-performance/references/jfr-and-async-profiler/guide.md)                          |
| `jfr-advanced`                    | [Análise avançada com JFR](../skills/java-performance/references/jfr-advanced/guide.md)                                |
| `async-profiler-advanced`         | [Análise avançada com async-profiler](../skills/java-performance/references/async-profiler-advanced/guide.md)          |
| `flame-graph-analysis`            | [Leitura de flame graphs](../skills/java-performance/references/flame-graph-analysis/guide.md)                         |
| `ebpf-for-jvm`                    | [eBPF para JVM](../skills/java-performance/references/ebpf-for-jvm/guide.md)                                           |
| `continuous-profiling`            | [Profiling contínuo](../skills/java-performance/references/continuous-profiling/guide.md)                              |
| `unified-logging`                 | [Logging unificado da JVM](../skills/java-performance/references/unified-logging/guide.md)                             |
| `structured-logging`              | [Logs estruturados](../skills/java-performance/references/structured-logging/guide.md)                                 |
| `metrics-and-cardinality`         | [Métricas e cardinalidade](../skills/java-performance/references/metrics-and-cardinality/guide.md)                     |
| `distributed-tracing-design`      | [Rastreamento distribuído](../skills/java-performance/references/distributed-tracing-design/guide.md)                  |
| `opentelemetry-performance`       | [Desempenho do OpenTelemetry](../skills/java-performance/references/opentelemetry-performance/guide.md)                |
| `jmh-microbenchmarks`             | [Microbenchmarks com JMH](../skills/java-performance/references/jmh-microbenchmarks/guide.md)                          |
| `jmh-advanced`                    | [Experimentos avançados com JMH](../skills/java-performance/references/jmh-advanced/guide.md)                          |
| `load-testing`                    | [Testes de carga](../skills/java-performance/references/load-testing/guide.md)                                         |
| `load-testing-advanced`           | [Testes de carga avançados](../skills/java-performance/references/load-testing-advanced/guide.md)                      |
| `coordinated-omission`            | [Omissão coordenada](../skills/java-performance/references/coordinated-omission/guide.md)                              |
| `performance-regression-ci`       | [Regressões de desempenho em CI](../skills/java-performance/references/performance-regression-ci/guide.md)             |
| `jvm-ml-inference`                | [Inferência de modelos na JVM](../skills/java-performance/references/jvm-ml-inference/guide.md)                        |
| `capacity-planning`               | [Planejamento de capacidade](../skills/java-performance/references/capacity-planning/guide.md)                         |
| `latency-statistics`              | [Estatísticas de latência](../skills/java-performance/references/latency-statistics/guide.md)                          |
| `tail-latency-analysis`           | [Latência de cauda](../skills/java-performance/references/tail-latency-analysis/guide.md)                              |
| `littles-law-and-queueing`        | [Lei de Little e filas](../skills/java-performance/references/littles-law-and-queueing/guide.md)                       |
| `queueing-models`                 | [Modelos de filas](../skills/java-performance/references/queueing-models/guide.md)                                     |
| `universal-scalability-law`       | [Lei Universal de Escalabilidade](../skills/java-performance/references/universal-scalability-law/guide.md)            |
| `low-latency-jvm`                 | [Baixa latência na JVM](../skills/java-performance/references/low-latency-jvm/guide.md)                                |
| `slo-and-alerting`                | [SLOs e alertas](../skills/java-performance/references/slo-and-alerting/guide.md)                                      |
| `performance-engineering-program` | [Programa de engenharia de desempenho](../skills/java-performance/references/performance-engineering-program/guide.md) |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Preserve edições locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma entrada `java-performance`. Os nomes descontinuados continuam pesquisáveis. Atualize as versões fixadas nos consumidores e nos scripts.
3. Confira a prévia com `agent-skills install java-performance@3.0.0 --project --agent codex --dry-run`. Para Claude Code use `--agent claude`. Para aplicar, mantenha o escopo escolhido e retire `--dry-run`.
4. Verifique os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova apenas os obsoletos que já não tenham consumidores.
