# Concorrência e paralelismo

A skill [java-concurrency](../skills/java-concurrency/SKILL.md) reúne 23 guias e cinco referências complementares na versão 2.2.0. O agente verifica a necessidade de concorrência, identifica a versão do JDK, mapeia o estado compartilhado e combina todos os guias exigidos pela tarefa. A instalação básica inclui esses materiais.

Para cada alteração, registre os limites de admissão, a política de sobrecarga, o prazo, o cancelamento, a observação das falhas e o encerramento dos recursos. Diferencie o retorno ao chamador do término efetivo das tarefas. A análise de configuração Spring fica com `spring-boot`. A coordenação entre processos fica com `distributed-systems`. Esses pacotes são opcionais.

Os exemplos de APIs finais incluem um lote com threads virtuais em Java 21 e contexto com `ScopedValue` em Java 25. O exemplo com `StructuredTaskScope` requer Java 25 com preview autorizado. Para validar os exemplos no repositório, use um JDK 25 e execute `node scripts/check-java-concurrency-examples.mjs`. Essa verificação local é independente de `npm run verify`.

## Mapa de migração

| Pacote anterior                            | Guia local                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `java-concurrency`                         | [Triagem de concorrência](../skills/java-concurrency/references/triage/guide.md)                                          |
| `java-thread-safety-contracts`             | [Contratos de segurança entre threads](../skills/java-concurrency/references/java-thread-safety-contracts/guide.md)       |
| `java-memory-model`                        | [Modelo de memória Java](../skills/java-concurrency/references/java-memory-model/guide.md)                                |
| `concurrent-collections-and-synchronizers` | [Coleções e sincronizadores](../skills/java-concurrency/references/concurrent-collections-and-synchronizers/guide.md)     |
| `varhandles-and-memory-ordering`           | [VarHandle e ordenação de memória](../skills/java-concurrency/references/varhandles-and-memory-ordering/guide.md)         |
| `lock-free-patterns`                       | [Algoritmos sem bloqueio](../skills/java-concurrency/references/lock-free-patterns/guide.md)                              |
| `lock-inflation`                           | [Inflação de monitores](../skills/java-concurrency/references/lock-inflation/guide.md)                                    |
| `false-sharing-and-contended`              | [Falso compartilhamento e Contended](../skills/java-concurrency/references/false-sharing-and-contended/guide.md)          |
| `concurrency-diagnostics`                  | [Diagnóstico de concorrência](../skills/java-concurrency/references/concurrency-diagnostics/guide.md)                     |
| `concurrency-testing`                      | [Testes de concorrência](../skills/java-concurrency/references/concurrency-testing/guide.md)                              |
| `executors-and-task-lifecycle`             | [Executores e ciclo de vida das tarefas](../skills/java-concurrency/references/executors-and-task-lifecycle/guide.md)     |
| `forkjoinpool-and-work-stealing`           | [ForkJoinPool e roubo de trabalho](../skills/java-concurrency/references/forkjoinpool-and-work-stealing/guide.md)         |
| `completablefuture-composition`            | [Composição com CompletableFuture](../skills/java-concurrency/references/completablefuture-composition/guide.md)          |
| `cancellation-and-interruption`            | [Cancelamento e interrupção](../skills/java-concurrency/references/cancellation-and-interruption/guide.md)                |
| `structured-concurrency`                   | [Concorrência estruturada](../skills/java-concurrency/references/structured-concurrency/guide.md)                         |
| `concurrency-limiting-and-bulkheads`       | [Limites de concorrência e isolamento](../skills/java-concurrency/references/concurrency-limiting-and-bulkheads/guide.md) |
| `thread-sizing-and-virtual-threads`        | [Dimensionamento de threads](../skills/java-concurrency/references/thread-sizing-and-virtual-threads/guide.md)            |
| `blocking-and-nonblocking-io`              | [I/O bloqueante e não bloqueante](../skills/java-concurrency/references/blocking-and-nonblocking-io/guide.md)             |
| `reactive-and-virtual-thread-selection`    | [Reativo ou threads virtuais](../skills/java-concurrency/references/reactive-and-virtual-thread-selection/guide.md)       |
| `reactive-backpressure`                    | [Controle de fluxo reativo](../skills/java-concurrency/references/reactive-backpressure/guide.md)                         |
| `virtual-thread-migration`                 | [Migração para threads virtuais](../skills/java-concurrency/references/virtual-thread-migration/guide.md)                 |
| `virtual-threads-internals`                | [Funcionamento das threads virtuais](../skills/java-concurrency/references/virtual-threads-internals/guide.md)            |
| `scoped-values`                            | [Valores com escopo](../skills/java-concurrency/references/scoped-values/guide.md)                                        |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Preserve edições locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma entrada `java-concurrency`. Os nomes descontinuados continuam pesquisáveis. Atualize as versões fixadas nos consumidores e nos scripts.
3. Confira a prévia com `agent-skills install java-concurrency@2.2.0 --project --agent codex --dry-run`. Para Claude Code use `--agent claude`. Para aplicar, mantenha o escopo escolhido e retire `--dry-run`.
4. Verifique os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova apenas os obsoletos que já não tenham consumidores.
