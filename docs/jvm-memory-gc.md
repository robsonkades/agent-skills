# Memória e GC da JVM

A skill [jvm-memory-gc](../skills/jvm-memory-gc/SKILL.md) reúne os 19 guias da família na versão 1.0.1. A instalação básica inclui todos os guias e seus recursos. Indique a tarefa e o tópico desejado para que o agente leia apenas o material pertinente.

Para investigar uma pausa, compare os horários dos sintomas com os eventos de GC e de safepoint. Para crescimento de memória, separe heap e memória nativa antes de escolher um artefato. O guia de logs inclui [exemplos e testes do cálculo de taxas do G1](../skills/jvm-memory-gc/references/gc-log-analysis/rates-from-the-log.md).

## Mapa de migração

| Pacote anterior                    | Guia local                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `jvm-memory-regions`               | [Regiões de memória da JVM](../skills/jvm-memory-gc/references/jvm-memory-regions/guide.md)            |
| `allocation-profiling`             | [Perfil de alocações](../skills/jvm-memory-gc/references/allocation-profiling/guide.md)                |
| `heap-dump-analysis`               | [Análise de heap dumps](../skills/jvm-memory-gc/references/heap-dump-analysis/guide.md)                |
| `java-reference-types-and-leaks`   | [Referências e vazamentos](../skills/jvm-memory-gc/references/java-reference-types-and-leaks/guide.md) |
| `jhsdb-and-core-dumps`             | [JHSDB e arquivos de núcleo](../skills/jvm-memory-gc/references/jhsdb-and-core-dumps/guide.md)         |
| `metaspace-internals`              | [Metaspace](../skills/jvm-memory-gc/references/metaspace-internals/guide.md)                           |
| `object-layout-and-footprint`      | [Layout e tamanho de objetos](../skills/jvm-memory-gc/references/object-layout-and-footprint/guide.md) |
| `off-heap-memory`                  | [Memória fora do heap](../skills/jvm-memory-gc/references/off-heap-memory/guide.md)                    |
| `gc-fundamentals`                  | [Fundamentos de GC](../skills/jvm-memory-gc/references/gc-fundamentals/guide.md)                       |
| `jvm-gc-tuning`                    | [Escolha do coletor e tamanho do heap](../skills/jvm-memory-gc/references/jvm-gc-tuning/guide.md)      |
| `g1-internals`                     | [Funcionamento do G1](../skills/jvm-memory-gc/references/g1-internals/guide.md)                        |
| `g1-concurrent-marking`            | [Marcação concorrente no G1](../skills/jvm-memory-gc/references/g1-concurrent-marking/guide.md)        |
| `g1-tuning-for-slo`                | [Ajustes do G1 por SLO](../skills/jvm-memory-gc/references/g1-tuning-for-slo/guide.md)                 |
| `zgc-and-shenandoah`               | [ZGC e Shenandoah](../skills/jvm-memory-gc/references/zgc-and-shenandoah/guide.md)                     |
| `zgc-generational-internals`       | [ZGC geracional](../skills/jvm-memory-gc/references/zgc-generational-internals/guide.md)               |
| `epsilon-and-shenandoah-internals` | [Epsilon e Shenandoah](../skills/jvm-memory-gc/references/epsilon-and-shenandoah-internals/guide.md)   |
| `gc-log-analysis`                  | [Análise de logs de GC](../skills/jvm-memory-gc/references/gc-log-analysis/guide.md)                   |
| `pause-attribution`                | [Atribuição de pausas](../skills/jvm-memory-gc/references/pause-attribution/guide.md)                  |
| `safepoints`                       | [Safepoints](../skills/jvm-memory-gc/references/safepoints/guide.md)                                   |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Preserve edições locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma entrada `jvm-memory-gc`. Os nomes descontinuados continuam pesquisáveis. Atualize as versões fixadas nos consumidores e nos scripts.
3. Confira a prévia com `agent-skills install jvm-memory-gc@1.0.1 --project --agent codex --dry-run`. Para Claude Code use `--agent claude`. Para aplicar, mantenha o escopo escolhido e retire `--dry-run`.
4. Verifique os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova apenas os obsoletos que já não tenham consumidores.
