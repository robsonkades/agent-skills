# Execução e compilação da JVM

A skill [jvm-execution](../skills/jvm-execution/SKILL.md) reúne os 18 guias da família na versão 1.0.0. A instalação básica inclui todos os guias e seus recursos. Indique a tarefa e o tópico desejado para que o agente leia apenas o material pertinente.

Para uma regressão após atualizar o JDK, registre o build, a arquitetura e as opções. Compare separadamente a inicialização, o aquecimento e a execução estável. Use o guia de logs para relacionar o método observado à compilação correta.

## Mapa de migração

| Pacote anterior                      | Guia local                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `jvm-bytecode`                       | [Bytecode da JVM](../skills/jvm-execution/references/jvm-bytecode/guide.md)                                        |
| `jvm-class-loading`                  | [Carregamento de classes](../skills/jvm-execution/references/jvm-class-loading/guide.md)                           |
| `startup-cds-crac-leyden`            | [Inicialização, CDS, CRaC e Leyden](../skills/jvm-execution/references/startup-cds-crac-leyden/guide.md)           |
| `jdk-upgrade-impact`                 | [Impacto da atualização do JDK](../skills/jvm-execution/references/jdk-upgrade-impact/guide.md)                    |
| `java-reflection-and-method-handles` | [Reflexão e method handles](../skills/jvm-execution/references/java-reflection-and-method-handles/guide.md)        |
| `jit-compilation`                    | [Compilação JIT](../skills/jvm-execution/references/jit-compilation/guide.md)                                      |
| `compilation-and-inlining-logs`      | [Logs de compilação e inlining](../skills/jvm-execution/references/compilation-and-inlining-logs/guide.md)         |
| `jit-inlining-and-escape-analysis`   | [Inlining e eliminação de alocações](../skills/jvm-execution/references/jit-inlining-and-escape-analysis/guide.md) |
| `escape-analysis-internals`          | [Análise de escape](../skills/jvm-execution/references/escape-analysis-internals/guide.md)                         |
| `deoptimization`                     | [Desotimização](../skills/jvm-execution/references/deoptimization/guide.md)                                        |
| `code-cache-segments`                | [Segmentos do cache de código](../skills/jvm-execution/references/code-cache-segments/guide.md)                    |
| `c2-sea-of-nodes`                    | [Grafo de otimização do C2](../skills/jvm-execution/references/c2-sea-of-nodes/guide.md)                           |
| `reading-jit-assembly`               | [Leitura de assembly do JIT](../skills/jvm-execution/references/reading-jit-assembly/guide.md)                     |
| `graalvm-jit`                        | [Compilação JIT com GraalVM](../skills/jvm-execution/references/graalvm-jit/guide.md)                              |
| `graalvm-native-image`               | [GraalVM Native Image](../skills/jvm-execution/references/graalvm-native-image/guide.md)                           |
| `jni-and-ffm`                        | [JNI e FFM](../skills/jvm-execution/references/jni-and-ffm/guide.md)                                               |
| `simd-and-vector-api`                | [SIMD e Vector API](../skills/jvm-execution/references/simd-and-vector-api/guide.md)                               |
| `project-valhalla`                   | [Projeto Valhalla](../skills/jvm-execution/references/project-valhalla/guide.md)                                   |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Preserve edições locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma entrada `jvm-execution`. Os nomes descontinuados continuam pesquisáveis. Atualize as versões fixadas nos consumidores e nos scripts.
3. Confira a prévia com `agent-skills install jvm-execution@1.0.0 --project --agent codex --dry-run`. Para Claude Code use `--agent claude`. Para aplicar, mantenha o escopo escolhido e retire `--dry-run`.
4. Verifique os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova apenas os obsoletos que já não tenham consumidores.
