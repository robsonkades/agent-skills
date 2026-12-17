# Inventário para o roadmap de evolução das skills

Atualização de 16/12/2026. As famílias [Java](java-language.md), [DDD](java-ddd-skills.md),
[Spring Boot](spring-boot.md), [GoF](gof-design-patterns.md), [Arquitetura de aplicações](enterprise-application-architecture.md),
[Governança e evolução arquitetural](architecture-governance.md), [Sistemas distribuídos e mensageria](distributed-systems.md),
[Bancos de dados e performance](database-performance.md), [Testes](java-testing-strategy.md) e
[Processo de engenharia e entrega](engineering-workflow.md) passaram de 200 pacotes para dez.
Com [Memória e GC](jvm-memory-gc.md), [Execução e compilação](jvm-execution.md),
[Performance e observabilidade](java-performance.md), [Concorrência](java-concurrency.md) e
[Plataforma](jvm-platform.md), o catálogo passou de 305 para 15 skills, uma por família. A tabela
registra os nomes e versões deste levantamento. O [índice](../registry/skills.yaml)
contém as versões vigentes. Os registros de ondas anteriores são históricos.

Os relatórios e as capturas das avaliações concluídas permanecem no histórico do Git,
no commit `c769bd8663c3318e71017c21d0409a052807316b`. Os links dos registros abaixo
apontam para essa revisão; o roadmap e este inventário continuam na árvore de trabalho.

**Estado no snapshot: revisão individual neste programa ainda não iniciada.** A presença
na tabela não significa que a skill é deficiente ou que nunca foi revisada. Reutilizar
a evidência existente antes de criar novos casos; atualizar o estado com um registro
de revisão e validação quando a onda for executada.

Execução posterior: a cobertura de revisão individual alcançou os 305 nomes:
onda 1 (29), onda 2 (138), onda 3 (63), onda 4 (68) e onda 5 (7 nomes de Base/Piloto).
Estados, versões, evidências e limites estão nos registros das
[ondas 1](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave1-quality-2026-10-16/README.md),
[2](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave2-2026-10-16/README.md),
[3](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave3-2026-10-16/README.md),
[4](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave4-2026-10-16/README.md) e
[5](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave5-2026-10-16/README.md).
O [registro anterior da onda 1](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave1-2026-10-15.md) também permanece.
Essa cobertura não conclui o piloto experimental nem demonstra ganho geral de eficácia;
os relatórios distinguem revisão, controles técnicos e avaliações de agentes.
As versões da tabela abaixo preservam o snapshot de planejamento.

A [onda 6](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave6-2026-10-16/README.md) avaliou `java-memory-model`
em 36 tentativas: seis casos, três condições e duas repetições. Houve empate entre
ausência da skill, 1.3.5 e 1.3.6, sem ganho observado nesse conjunto. Uma qualificação
técnica posterior de DCL pertence à versão 1.3.7 e não foi medida nessa comparação.

A [onda 7](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave7-2026-10-16/README.md) avaliou
`spring-transactions-and-events` 1.1.0 em 16 tentativas: quatro casos, duas
condições e duas repetições, com compilação e reexecução independente dos reparos
e regressões. Houve empate de 8/8 com e sem carregar a skill, sem ganho observado
nesse recorte; o pacote permaneceu inalterado.

A [onda 8](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave8-2026-10-16/README.md) avaliou
`sql-query-performance` 1.2.3 em 16 tentativas: quatro casos, duas condições e
duas repetições. A reexecução semântica local e o julgamento textual independente
resultaram em empate de 8/8 com e sem a skill, sem ganho observado nesse conjunto.
As 12 regressões SQL detectaram variantes incorretas; a execução local usou
SQLite, sem validar planos ou desempenho do PostgreSQL. O pacote permaneceu
inalterado.

A [onda 9](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave9-2026-10-16/README.md) corrigiu o exemplo de
`retries-and-backoff` de 1.1.4 para 1.1.5: um efeito desconhecido agora conserva
o conselho de espera do servidor, inclusive quando o replay é permitido.
Em 24 sessões, houve empate de 8/8 entre dependências comuns, dependências com
a referência e dependências com a candidata, sem ganho marginal observado
nesses quatro casos autorais. As 18 regressões Java passaram nos reparos e
detectaram o original incorreto; os controles do trecho da skill passaram de
9/11 para 11/11. Compatibilidade de fonte/API foi verificada na VM 25, sem
demonstrar garantias de provedor, desempenho ou generalização.

A [onda 10](https://github.com/robsonkades/agent-skills/blob/c769bd8663c3318e71017c21d0409a052807316b/docs/skill-validation/wave10-2026-10-16/README.md) concluiu o sexto piloto,
`architecture-trade-off-analysis`, de 1.2.4 para 1.2.5. A correção distingue exemplos
distribuídos de critérios privados, execução de avaliação de isolamento imposto,
e evidência documental de ganho comportamental. Em 24 sessões novas, com quatro
famílias e duas rodadas sequenciais, houve empate de 8/8 sem carregar o corpo local,
com a referência e com a candidata. O julgamento independente concordou nos
192 critérios; eles não são 192 tentativas. Nenhum ganho foi observado nesse conjunto.
Os seis pilotos comparativos previstos estão executados, sem estabelecer melhoria
geral das 305 skills, descoberta automática, custo ou resultados em produção.

As fontes iniciais e os critérios de pesquisa de cada família estão na seção 4 do
roadmap. A revisão individual deverá acrescentar as fontes específicas das decisões
da skill. Este inventário garante cobertura de planejamento, não pesquisa técnica
completa de todos os arquivos.

## Ordem proposta

| Marcador | Trabalho                                                                   | Dependência                                      |
| -------- | -------------------------------------------------------------------------- | ------------------------------------------------ |
| Base     | Guia de engenharia de skills em `engineering-workflow`.                    | Baseline e critérios do programa.                |
| Piloto   | Seis skills para calibrar pesquisa, avaliação e custo.                     | Referência de revisão estável.                   |
| 1        | Processo e testes restantes.                                               | Método do piloto reproduzível.                   |
| 2        | Domínios com maior exposição a falhas operacionais e evidência executável. | Verificadores e fixtures apropriados ao lote.    |
| 3        | JVM, linguagem e plataforma restantes.                                     | Toolchains e documentação da versão disponíveis. |
| 4        | Padrões, arquitetura e domínio restantes.                                  | Rubricas e cenários de decisão calibrados.       |

Essa ordem é inicial. Um defeito demonstrado, uso frequente ou mudança de versão
pode antecipar qualquer skill. Não há dados de uso neste levantamento para afirmar
quais pacotes são mais utilizados. Dentro de um lote explicitamente selecionado,
aplicar a fila e a propriedade por skill do workflow paralelo existente.

## Cobertura por família

| Família                                        | Skills | Onda padrão |
| ---------------------------------------------- | -----: | ----------: |
| A — Memória e garbage collection               |      1 |           2 |
| B — Execução e compilação JVM                  |      1 |           3 |
| C — Medição, profiling e observabilidade       |      1 |           2 |
| D — Concorrência e paralelismo                 |      1 |           2 |
| E — Plataforma, sistema operacional e hardware |      1 |           3 |
| F — Sistemas distribuídos e mensageria         |      1 |           2 |
| G — Linguagem e contratos Java                 |      1 |           3 |
| H — Padrões de projeto GoF                     |      1 |           4 |
| I — Arquitetura de aplicações                  |      1 |           4 |
| J — Governança e evolução arquitetural         |      1 |           4 |
| K — Testes                                     |      1 |           1 |
| L — Processo de engenharia e entrega           |      1 |           1 |
| M — Dados e performance                        |      1 |           2 |
| N — Spring                                     |      1 |           2 |
| O — Domain-driven design                       |      1 |           4 |
| **Total**                                      | **15** |             |

## A — Memória e garbage collection

| Skill                                             | Versão no levantamento | Onda |
| ------------------------------------------------- | ---------------------- | ---- |
| [jvm-memory-gc](../skills/jvm-memory-gc/SKILL.md) | 1.0.0                  | 2    |

## B — Execução e compilação JVM

| Skill                                             | Versão no levantamento | Onda |
| ------------------------------------------------- | ---------------------- | ---- |
| [jvm-execution](../skills/jvm-execution/SKILL.md) | 1.0.0                  | 3    |

## C — Medição, profiling e observabilidade

| Skill                                                   | Versão no levantamento | Onda |
| ------------------------------------------------------- | ---------------------- | ---- |
| [java-performance](../skills/java-performance/SKILL.md) | 3.0.0                  | 2    |

## D — Concorrência e paralelismo

| Skill                                                   | Versão no levantamento | Onda |
| ------------------------------------------------------- | ---------------------- | ---- |
| [java-concurrency](../skills/java-concurrency/SKILL.md) | 2.0.0                  | 2    |

## E — Plataforma, sistema operacional e hardware

| Skill                                           | Versão no levantamento | Onda |
| ----------------------------------------------- | ---------------------- | ---- |
| [jvm-platform](../skills/jvm-platform/SKILL.md) | 1.0.0                  | 3    |

## F — Sistemas distribuídos e mensageria

| Skill                                                         | Versão no levantamento | Onda |
| ------------------------------------------------------------- | ---------------------- | ---- |
| [distributed-systems](../skills/distributed-systems/SKILL.md) | 2.0.2                  | 2    |

## G — Linguagem e contratos Java

| Skill                                             | Versão no levantamento | Onda |
| ------------------------------------------------- | ---------------------- | ---- |
| [java-language](../skills/java-language/SKILL.md) | 1.0.5                  | 3    |

## H — Padrões de projeto GoF

| Skill                                                         | Versão no levantamento | Onda |
| ------------------------------------------------------------- | ---------------------- | ---- |
| [gof-design-patterns](../skills/gof-design-patterns/SKILL.md) | 1.0.3                  | 4    |

## I — Arquitetura de aplicações

| Skill                                                                                         | Versão no levantamento | Onda |
| --------------------------------------------------------------------------------------------- | ---------------------- | ---- |
| [enterprise-application-architecture](../skills/enterprise-application-architecture/SKILL.md) | 2.0.3                  | 4    |

## J — Governança e evolução arquitetural

| Skill                                                                 | Versão no levantamento | Onda |
| --------------------------------------------------------------------- | ---------------------- | ---- |
| [architecture-governance](../skills/architecture-governance/SKILL.md) | 1.0.2                  | 4    |

## K — Testes

| Skill                                                             | Versão no levantamento | Onda |
| ----------------------------------------------------------------- | ---------------------- | ---- |
| [java-testing-strategy](../skills/java-testing-strategy/SKILL.md) | 2.0.1                  | 1    |

## L — Processo de engenharia e entrega

| Skill                                                           | Versão no levantamento | Onda |
| --------------------------------------------------------------- | ---------------------- | ---- |
| [engineering-workflow](../skills/engineering-workflow/SKILL.md) | 1.0.1                  | 1    |

## M — Dados e performance

| Skill                                                           | Versão no levantamento | Onda |
| --------------------------------------------------------------- | ---------------------- | ---- |
| [database-performance](../skills/database-performance/SKILL.md) | 2.0.1                  | 2    |

## N — Spring

| Skill                                         | Versão no levantamento | Onda |
| --------------------------------------------- | ---------------------- | ---- |
| [spring-boot](../skills/spring-boot/SKILL.md) | 2.0.4                  | 2    |

## O — Domain-driven design

| Skill                                   | Versão no levantamento | Onda |
| --------------------------------------- | ---------------------- | ---- |
| [java-ddd](../skills/java-ddd/SKILL.md) | 2.0.2                  | 4    |

## Atualização do inventário

Reenumerar `skills/*/skill.yaml` e os respectivos `SKILL.md` ao iniciar a execução.
Conferir nomes, versões, ausência de duplicatas e soma por família. Novas skills
recebem responsável e onda; remoções e renomeações preservam a ligação com a evidência
histórica. Uma revisão sem alterações também deve registrar a decisão e seus limites.
