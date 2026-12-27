# Processo de engenharia e entrega

A versão 2.0.0 de [engineering-workflow](../skills/engineering-workflow/SKILL.md) reúne dez
referências de entrega. O agente identifica o resultado pedido, avalia o risco e lê os guias
aplicáveis antes de agir. Veja [exemplos de execução](feature-engineering.md). Para escolher
testes em Java, consulte [java-testing-strategy](java-testing-strategy.md).

A criação e a revisão de skills passaram para o pacote independente
[skill-engineering](../skills/skill-engineering/SKILL.md). O pacote inclui o
[método de revisão](../skills/skill-engineering/references/review-and-modernization.md).
Os dois pacotes funcionam separadamente.

## Mapa de migração

| Nome anterior                       | Destino atual                                                                                                           |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `clean-delivery-workflow`           | [Entrega de uma alteração](../skills/engineering-workflow/SKILL.md#execution)                                           |
| `coding-agent-discipline`           | [Disciplina do agente de programação](../skills/engineering-workflow/references/verification.md#agent-discipline)       |
| `debugging`                         | [Diagnóstico e correção de defeitos](../skills/engineering-workflow/references/debugging/guide.md#isolate-the-failure)  |
| `collaborative-feature-definition`  | [Definição colaborativa de funcionalidades](../skills/engineering-workflow/references/scoping.md#define-together)       |
| `feature-engineering`               | [Ciclo de vida de uma funcionalidade](../skills/engineering-workflow/SKILL.md#risk-classification)                      |
| `requirements-and-acceptance`       | [Requisitos e critérios de aceitação](../skills/engineering-workflow/references/scoping.md#requirements-and-acceptance) |
| `feature-discovery`                 | [Descoberta do problema](../skills/engineering-workflow/references/scoping.md#discover-the-outcome)                     |
| `feature-context-analysis`          | [Contexto do projeto](../skills/engineering-workflow/references/scoping.md#trace-current-behavior)                      |
| `feature-requirement-clarification` | [Esclarecimento de requisitos](../skills/engineering-workflow/references/scoping.md#clarify-a-material-unknown)         |
| `feature-scope-analysis`            | [Delimitação do escopo](../skills/engineering-workflow/references/scoping.md#bound-the-change)                          |
| `feature-architecture-analysis`     | [Impacto arquitetural](../skills/engineering-workflow/references/risk-and-contracts.md#trace-impact)                    |
| `feature-risk-analysis`             | [Análise de riscos](../skills/engineering-workflow/references/risk-and-contracts.md#control-risk)                       |
| `feature-solution-analysis`         | [Comparação de soluções](../skills/engineering-workflow/references/decisions.md#compare-solutions)                      |
| `feature-feasibility-experiment`    | [Experimento de viabilidade](../skills/engineering-workflow/references/decisions.md#test-feasibility)                   |
| `feature-decision-analysis`         | [Decisão e justificativa](../skills/engineering-workflow/references/decisions.md#record-the-decision)                   |
| `feature-contract-definition`       | [Definição de contratos](../skills/engineering-workflow/references/risk-and-contracts.md#check-compatibility)           |
| `feature-decomposition`             | [Decomposição em incrementos](../skills/engineering-workflow/references/planning.md#slice-by-behavior)                  |
| `estimation-under-uncertainty`      | [Estimativas sob incerteza](../skills/engineering-workflow/references/planning.md#estimate-under-uncertainty)           |
| `feature-implementation-plan`       | [Plano de implementação](../skills/engineering-workflow/references/planning.md#implementation-plan)                     |
| `feature-readiness-review`          | [Prontidão e conclusão](../skills/engineering-workflow/references/verification.md#readiness)                            |
| `feature-execution`                 | [Execução do plano](../skills/engineering-workflow/references/verification.md#run-and-inspect)                          |
| `feature-progress-tracking`         | [Acompanhamento e retomada](../skills/engineering-workflow/references/handoff.md#reconcile-progress)                    |
| `code-review`                       | [Revisão de código](../skills/engineering-workflow/references/code-review/guide.md#return-a-verdict)                    |
| `engineering-communication`         | [Comunicação de engenharia](../skills/engineering-workflow/references/handoff.md#engineering-communication)             |
| `skill-engineering`                 | [Criação e revisão de skills](../skills/skill-engineering/SKILL.md#skill-engineering)                                   |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Preserve alterações locais e a revisão do catálogo que reproduz o lockfile anterior.
2. Use `engineering-workflow` para entrega e `skill-engineering` para autoria e avaliação. Quem usava a revisão de skills da versão 1.x precisa incluir o segundo pacote. Os demais nomes da tabela continuam disponíveis na busca.
3. Confira a prévia com `agent-skills install engineering-workflow --project --agent codex --dry-run`. Para autoria, troque o nome por `skill-engineering`. Para Claude Code, use `--agent claude`. Mantenha o escopo escolhido ao retirar `--dry-run`.
4. Atualize links diretos para os destinos acima. Confira as versões em `skills.lock` e os arquivos instalados antes de remover pacotes obsoletos.
