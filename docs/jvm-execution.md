# Execução e compilação da JVM

A versão 2.0.0 de [jvm-execution](../skills/jvm-execution/SKILL.md) exige evidência
da execução antes de atribuir ganhos ou regressões ao compilador. Informe o artefato,
a JVM e suas opções efetivas, o método com descritor, a fase da carga e os registros
disponíveis. Uma pergunta sobre bytecode pode ser resolvida com o arquivo de classe.
Para afirmar que uma otimização ocorreu, identifique a compilação que instalou o código.
Para atribuir custo, demonstre que o caminho foi executado na janela afetada.

## Escolha da investigação

| Decisão                                                    | Procedimento                                                                                             |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Faltam registros ou a gravação pode estar incompleta?      | [Captura e correlação](../skills/jvm-execution/references/capture.md)                                    |
| Qual instrução foi gerada no artefato implantado?          | [Bytecode e locais de chamada](../skills/jvm-execution/references/bytecode.md)                           |
| Qual compilador atuou e quando a aplicação aqueceu?        | [Níveis e aquecimento](../skills/jvm-execution/references/tiers-warmup.md)                               |
| A chamada foi incorporada ao código do chamador?           | [Inlining e despacho](../skills/jvm-execution/references/inlining-dispatch.md)                           |
| A alocação sobreviveu à otimização?                        | [Análise de escape e substituição escalar](../skills/jvm-execution/references/allocation-elimination.md) |
| A recompilação indica instabilidade ou troca de nível?     | [Desotimização e OSR](../skills/jvm-execution/references/deoptimization-osr.md)                          |
| Qual caminho atrasou a chegada ao safepoint?               | [Sincronização e pontos de verificação](../skills/jvm-execution/references/safepoints.md)                |
| O cache impediu novas compilações?                         | [Cache de código](../skills/jvm-execution/references/code-cache.md)                                      |
| O compilador emitiu instruções vetoriais ou um intrínseco? | [Código gerado](../skills/jvm-execution/references/generated-code.md)                                    |
| O uso de cache ou código nativo mudou a inicialização?     | [AOT e execução nativa](../skills/jvm-execution/references/aot-native.md)                                |

## Migração da versão 1

Os dez procedimentos substituem os 18 diretórios. Atualize também os links para
subarquivos. Quatorze nomes continuam pesquisáveis no escopo de execução. Os outros
quatro deixaram de selecionar esta skill. Para compatibilidade, JPMS, carregamento,
JNI, FFM e construção da imagem use `jvm-platform`. Para a semântica da linguagem use
`java-language`. Para alterações em um JDK experimental identifique primeiro o build
e a evidência específica do recurso.

| Nome anterior                        | Destino na versão 2                                                                      |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| `jvm-bytecode`                       | [Instruções e BCI](../skills/jvm-execution/references/bytecode.md)                       |
| `jvm-class-loading`                  | Retirado                                                                                 |
| `startup-cds-crac-leyden`            | [Efeito na execução](../skills/jvm-execution/references/aot-native.md)                   |
| `jdk-upgrade-impact`                 | Retirado                                                                                 |
| `java-reflection-and-method-handles` | [Custo de invocações dinâmicas](../skills/jvm-execution/references/inlining-dispatch.md) |
| `jit-compilation`                    | [Progressão entre níveis](../skills/jvm-execution/references/tiers-warmup.md)            |
| `compilation-and-inlining-logs`      | [Captura e identidade da compilação](../skills/jvm-execution/references/capture.md)      |
| `jit-inlining-and-escape-analysis`   | [Decisão por chamada](../skills/jvm-execution/references/inlining-dispatch.md)           |
| `escape-analysis-internals`          | [Eliminação da alocação](../skills/jvm-execution/references/allocation-elimination.md)   |
| `deoptimization`                     | [Invalidações e desotimização](../skills/jvm-execution/references/deoptimization-osr.md) |
| `code-cache-segments`                | [Pressão por segmento](../skills/jvm-execution/references/code-cache.md)                 |
| `c2-sea-of-nodes`                    | [Evidência de transformação](../skills/jvm-execution/references/generated-code.md)       |
| `reading-jit-assembly`               | [Código de máquina](../skills/jvm-execution/references/generated-code.md)                |
| `graalvm-jit`                        | [Identificação do compilador Graal](../skills/jvm-execution/references/tiers-warmup.md)  |
| `graalvm-native-image`               | [Execução do binário](../skills/jvm-execution/references/aot-native.md)                  |
| `jni-and-ffm`                        | Retirado                                                                                 |
| `simd-and-vector-api`                | [Verificação de vetorização](../skills/jvm-execution/references/generated-code.md)       |
| `project-valhalla`                   | Retirado                                                                                 |

## Instalações existentes

1. Confira escopo, agente e versões fixadas com `agent-skills list` e o lockfile.
   Preserve edições locais e a revisão do catálogo que reproduz a instalação anterior.
2. Substitua as dependências anteriores pelas skills correspondentes. Os comandos de
   atualização dentro da versão principal não selecionam a versão 2 automaticamente.
3. Confira `agent-skills install jvm-execution@2.0.0 --project --agent codex --dry-run`.
   Ajuste o agente e o escopo à instalação. Aplique sem `--dry-run` após migrar os links.
4. Verifique as dez referências e, para instalações de projeto, a versão em `skills.lock`.
   Remova pacotes anteriores apenas quando não houver mais consumidores.
