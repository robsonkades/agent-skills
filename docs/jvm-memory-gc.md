# Memória e GC da JVM

A versão 2.0.0 de [jvm-memory-gc](../skills/jvm-memory-gc/SKILL.md) exige evidência
do problema antes de recomendar ajustes. Informe o processo, a versão exata do JDK,
o coletor, os limites e a janela de carga. Se faltar um dado decisivo, a resposta
indica a menor verificação segura e mantém a recomendação em aberto.

## Escolha da investigação

| Decisão                                       | Procedimento                                                                                             |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Falta evidência ou é preciso coletar dados    | [Custo, autorização e captura](../skills/jvm-memory-gc/references/evidence-capture.md)                   |
| O tempo de resposta coincide com as pausas?   | [Logs, safepoints e taxas do G1](../skills/jvm-memory-gc/references/gc-log-analysis.md)                  |
| O heap cabe em todos os limites?              | [RSS, NMT e orçamento por cgroup](../skills/jvm-memory-gc/references/native-memory-rss.md)               |
| O processo caiu ou foi encerrado?             | [OOM, encerramento e recuperação](../skills/jvm-memory-gc/references/oom-triage.md)                      |
| Quem alocou e com qual custo?                 | [Taxa, promoção e tamanho dos objetos](../skills/jvm-memory-gc/references/allocation-pressure.md)        |
| Quem mantém o objeto além do prazo?           | [Retenção e caminhos até as raízes](../skills/jvm-memory-gc/references/leak-forensics.md)                |
| Vale a pena trocar de coletor?                | [Critérios de comparação e opções por versão](../skills/jvm-memory-gc/references/collector-selection.md) |
| O G1 não consegue evacuar regiões?            | [G1](../skills/jvm-memory-gc/references/g1gc-tuning.md)                                                  |
| A alocação trava apesar de pausas curtas?     | [ZGC](../skills/jvm-memory-gc/references/zgc-diagnostics.md)                                             |
| Há atrasos de alocação ou ciclos degenerados? | [Shenandoah](../skills/jvm-memory-gc/references/shenandoah-diagnostics.md)                               |

## Migração da versão 1

Os 19 nomes continuam pesquisáveis. Substitua links antigos para diretórios e
subarquivos pelos destinos abaixo. A análise de memória cobre o custo observado
e o ciclo de vida dos recursos. Para benchmarks isolados, inclusive experimentos
com Epsilon, use `java-performance`. Para JPMS, AOT, bytecode e FFM use `jvm-platform`.
A análise de falhas fica restrita a artefatos existentes e decisões de captura segura.

| Nome anterior                      | Destino na versão 2                                                                                  |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `jvm-memory-regions`               | [Orçamento de memória](../skills/jvm-memory-gc/references/native-memory-rss.md)                      |
| `allocation-profiling`             | [Perfil de alocações](../skills/jvm-memory-gc/references/allocation-pressure.md)                     |
| `heap-dump-analysis`               | [Análise de heap dumps](../skills/jvm-memory-gc/references/leak-forensics.md)                        |
| `java-reference-types-and-leaks`   | [Retenção e vazamentos](../skills/jvm-memory-gc/references/leak-forensics.md)                        |
| `jhsdb-and-core-dumps`             | [Evidências de falha de memória](../skills/jvm-memory-gc/references/oom-triage.md)                   |
| `metaspace-internals`              | [Metaspace e uso de classes](../skills/jvm-memory-gc/references/native-memory-rss.md)                |
| `object-layout-and-footprint`      | [Tamanho de alocação e impacto observado](../skills/jvm-memory-gc/references/allocation-pressure.md) |
| `off-heap-memory`                  | [Memória nativa e buffers](../skills/jvm-memory-gc/references/native-memory-rss.md)                  |
| `gc-fundamentals`                  | [Interpretação das evidências](../skills/jvm-memory-gc/references/gc-log-analysis.md)                |
| `jvm-gc-tuning`                    | [Escolha do coletor](../skills/jvm-memory-gc/references/collector-selection.md)                      |
| `g1-internals`                     | [Evacuação e custo das fases](../skills/jvm-memory-gc/references/g1gc-tuning.md)                     |
| `g1-concurrent-marking`            | [Marcação e recuperação de espaço](../skills/jvm-memory-gc/references/g1gc-tuning.md)                |
| `g1-tuning-for-slo`                | [Ajustes do G1 por SLO](../skills/jvm-memory-gc/references/g1gc-tuning.md)                           |
| `zgc-and-shenandoah`               | [Comparação de coletores concorrentes](../skills/jvm-memory-gc/references/collector-selection.md)    |
| `zgc-generational-internals`       | [Ciclos e atrasos no ZGC](../skills/jvm-memory-gc/references/zgc-diagnostics.md)                     |
| `epsilon-and-shenandoah-internals` | [Diagnóstico do Shenandoah](../skills/jvm-memory-gc/references/shenandoah-diagnostics.md)            |
| `gc-log-analysis`                  | [Análise de logs de GC](../skills/jvm-memory-gc/references/gc-log-analysis.md)                       |
| `pause-attribution`                | [Atribuição de pausas](../skills/jvm-memory-gc/references/gc-log-analysis.md)                        |
| `safepoints`                       | [Safepoints e progresso da aplicação](../skills/jvm-memory-gc/references/gc-log-analysis.md)         |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Preserve edições locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma entrada `jvm-memory-gc`. Os nomes descontinuados continuam pesquisáveis. Atualize as versões fixadas nos consumidores e nos scripts.
3. Confira a prévia com `agent-skills install jvm-memory-gc@2.0.0 --project --agent codex --dry-run`. Para Claude Code use `--agent claude`. Para aplicar, mantenha o escopo escolhido e retire `--dry-run`.
4. Verifique os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova apenas os obsoletos que já não tenham consumidores.
