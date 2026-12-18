# Processo de engenharia e entrega

A skill [engineering-workflow](../skills/engineering-workflow/SKILL.md) reúne os 25 guias da família em um pacote na versão 1.1.0. Para usar um guia, indique a tarefa e o tópico desejado ao agente. Todos os guias acompanham a instalação básica. As sugestões externas são opcionais.

Para uma funcionalidade, comece pelo [ciclo de entrega](feature-engineering.md) ou siga diretamente para a fase que resolve a questão atual. Para revisar skills, use o [método de revisão](../skills/engineering-workflow/references/skill-engineering/review-and-modernization.md). O guia de testes e os critérios de aprovação em CI ficam em [java-testing-strategy](java-testing-strategy.md).

Para consultar o andamento, confronte o registro existente com a definição, os contratos e as evidências atuais. Informe o que mudou e quais verificações continuam válidas. Atualize os registros ou retome a implementação somente quando o pedido ou a autorização vigente incluir essas ações.

## Mapa de migração

| Pacote anterior                     | Guia local                                                                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `clean-delivery-workflow`           | [Entrega de uma alteração](../skills/engineering-workflow/references/clean-delivery-workflow/guide.md)                           |
| `coding-agent-discipline`           | [Disciplina do agente de programação](../skills/engineering-workflow/references/coding-agent-discipline/guide.md)                |
| `debugging`                         | [Diagnóstico e correção de defeitos](../skills/engineering-workflow/references/debugging/guide.md)                               |
| `collaborative-feature-definition`  | [Definição colaborativa de funcionalidades](../skills/engineering-workflow/references/collaborative-feature-definition/guide.md) |
| `feature-engineering`               | [Ciclo de vida de uma funcionalidade](../skills/engineering-workflow/references/feature-lifecycle/guide.md)                      |
| `requirements-and-acceptance`       | [Requisitos e critérios de aceitação](../skills/engineering-workflow/references/requirements-and-acceptance/guide.md)            |
| `feature-discovery`                 | [Descoberta do problema](../skills/engineering-workflow/references/feature-discovery/guide.md)                                   |
| `feature-context-analysis`          | [Contexto do projeto](../skills/engineering-workflow/references/feature-context-analysis/guide.md)                               |
| `feature-requirement-clarification` | [Esclarecimento de requisitos](../skills/engineering-workflow/references/feature-requirement-clarification/guide.md)             |
| `feature-scope-analysis`            | [Delimitação do escopo](../skills/engineering-workflow/references/feature-scope-analysis/guide.md)                               |
| `feature-architecture-analysis`     | [Impacto arquitetural](../skills/engineering-workflow/references/feature-architecture-analysis/guide.md)                         |
| `feature-risk-analysis`             | [Análise de riscos](../skills/engineering-workflow/references/feature-risk-analysis/guide.md)                                    |
| `feature-solution-analysis`         | [Comparação de soluções](../skills/engineering-workflow/references/feature-solution-analysis/guide.md)                           |
| `feature-feasibility-experiment`    | [Experimento de viabilidade](../skills/engineering-workflow/references/feature-feasibility-experiment/guide.md)                  |
| `feature-decision-analysis`         | [Decisão e justificativa](../skills/engineering-workflow/references/feature-decision-analysis/guide.md)                          |
| `feature-contract-definition`       | [Definição de contratos](../skills/engineering-workflow/references/feature-contract-definition/guide.md)                         |
| `feature-decomposition`             | [Decomposição em incrementos](../skills/engineering-workflow/references/feature-decomposition/guide.md)                          |
| `estimation-under-uncertainty`      | [Estimativas sob incerteza](../skills/engineering-workflow/references/estimation-under-uncertainty/guide.md)                     |
| `feature-implementation-plan`       | [Plano de implementação](../skills/engineering-workflow/references/feature-implementation-plan/guide.md)                         |
| `feature-readiness-review`          | [Prontidão e conclusão](../skills/engineering-workflow/references/feature-readiness-review/guide.md)                             |
| `feature-execution`                 | [Execução do plano](../skills/engineering-workflow/references/feature-execution/guide.md)                                        |
| `feature-progress-tracking`         | [Acompanhamento e retomada](../skills/engineering-workflow/references/feature-progress-tracking/guide.md)                        |
| `code-review`                       | [Revisão de código](../skills/engineering-workflow/references/code-review/guide.md)                                              |
| `engineering-communication`         | [Comunicação de engenharia](../skills/engineering-workflow/references/engineering-communication/guide.md)                        |
| `skill-engineering`                 | [Criação e revisão de skills](../skills/engineering-workflow/references/skill-engineering/guide.md)                              |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Guarde alterações locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma única entrada `engineering-workflow`. Os nomes descontinuados continuam disponíveis na busca. Para instalar, use o nome atual.
3. Confira a prévia com `agent-skills install engineering-workflow --project --agent codex --dry-run` ou troque o agente por `--agent claude`. Para aplicar, retire `--dry-run` e mantenha o escopo escolhido.
4. Atualize os consumidores, confira os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova os obsoletos somente após confirmar que ninguém mais depende deles.
