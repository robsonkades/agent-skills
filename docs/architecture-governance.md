# Governança e evolução arquitetural

A skill [architecture-governance](../skills/architecture-governance/SKILL.md) reúne
os 11 tópicos da família J. Para uma decisão em aberto, compare as alternativas e
registre as consequências. Para uma decisão já tomada, confira a implementação,
os testes e a resposta prevista para violações.

O [verificador do registro de governança](../skills/architecture-governance/scripts/check-governance-register.mjs)
usa Node.js. Ele verifica os metadados declarados. Para avaliar o controle em si,
execute também uma verificação com um caso válido e outro que viole a regra.

Os guias de padrões de aplicação, Java e carga são sugestões opcionais.

## Mapa de migração

| Pacote anterior                       | Guia local                                                                                                                  |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `architecture-characteristics`        | [Atributos de qualidade](../skills/architecture-governance/references/characteristics/guide.md)                             |
| `architecture-trade-off-analysis`     | [Comparação de alternativas](../skills/architecture-governance/references/trade-off-analysis/guide.md)                      |
| `architecture-decision-making`        | [Decisões arquiteturais e ADRs](../skills/architecture-governance/references/decision-making/guide.md)                      |
| `technical-debt-decisions`            | [Dívida técnica](../skills/architecture-governance/references/technical-debt-decisions/guide.md)                            |
| `architecture-coupling-and-quanta`    | [Acoplamento e quanta arquiteturais](../skills/architecture-governance/references/coupling-and-quanta/guide.md)             |
| `component-and-release-boundaries`    | [Componentes e unidades de entrega](../skills/architecture-governance/references/component-and-release-boundaries/guide.md) |
| `framework-coupling-and-independence` | [Dependência de frameworks](../skills/architecture-governance/references/framework-coupling-and-independence/guide.md)      |
| `architecture-fitness-functions`      | [Critérios verificáveis e governança](../skills/architecture-governance/references/fitness-functions/guide.md)              |
| `architecture-testing`                | [Testes de arquitetura](../skills/architecture-governance/references/testing/guide.md)                                      |
| `architecture-refactoring-paths`      | [Refatoração arquitetural](../skills/architecture-governance/references/refactoring-paths/guide.md)                         |
| `legacy-enterprise-modernization`     | [Modernização de sistemas legados](../skills/architecture-governance/references/legacy-enterprise-modernization/guide.md)   |

## Instalações existentes

Use `architecture-governance` uma única vez nas listas de instalação. O pacote inclui todos os
guias sem exigir outras skills. Os nomes descontinuados continuam pesquisáveis
e deixam de ser alvos de instalação no catálogo atual.

1. Confira o agente e o escopo com `agent-skills list`. Preserve edições locais e
   a revisão do catálogo necessária para reproduzir um lockfile antigo.
2. Atualize as listas de pacotes, scripts e instruções do projeto. Para conferir
   a instalação no Codex, use
   `agent-skills install architecture-governance --project --agent codex --dry-run`.
   Para Claude Code, use `--agent claude`.
3. Após a prévia, instale no mesmo escopo sem `--dry-run`. Atualize os consumidores
   dos nomes antigos e verifique os guias usados e as dependências em `skills.lock`.
4. Remova apenas os pacotes individuais obsoletos que já não tenham consumidores.
   A instalação da skill consolidada não exclui os pacotes anteriores.
