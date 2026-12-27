# Governança arquitetural

Use [architecture-governance](../skills/architecture-governance/SKILL.md) para definir
padrões verificáveis, escrever ou revisar ADRs, [auditar desvios](../skills/architecture-governance/references/compliance-audit.md)
e automatizar controles. Para cada regra, informe a revisão avaliada, a evidência, o
resultado, o impacto e a correção. Um controle obrigatório sem evidência suficiente
impede a liberação. Uma exceção válida mantém a falha visível.

## Verificadores locais

Execute na raiz da skill instalada com Node.js 22.18.0 ou posterior. Use caminhos
absolutos para entradas em outro diretório. Os dois comandos usam apenas módulos nativos.

- [Registro de controles](../skills/architecture-governance/references/fitness-functions/ungoverned.md).
  O [verificador de metadados](../skills/architecture-governance/scripts/check-governance-register.mjs)
  valida campos, prazos e a unicidade dos identificadores fornecidos. A saída 0 permite
  riscos sem controle e não comprova execução nem autoriza exceções.
- [Exceções temporárias](../skills/architecture-governance/references/technical-debt-decisions/guide.md).
  O [verificador de exceções](../skills/architecture-governance/scripts/check-waivers.mjs)
  verifica vigência, escopo exato e autoridade declarada. Agende a validação diária da
  política e compare alterações com a versão aprovada. Para liberar uma revisão, forneça
  também o relatório sem supressões e a identificação da revisão avaliada.

```sh
node scripts/check-governance-register.mjs registro.json
node scripts/check-waivers.mjs politica.json
node scripts/check-waivers.mjs politica.json --previous=anterior.json
node scripts/check-waivers.mjs politica.json relatorio.json --revision=candidate-7
```

Saída 0 confirma apenas as verificações executadas sobre as entradas fornecidas. Saída 1
indica falha de validação ou bloqueio. Saída 2 indica erro de uso, leitura, codificação,
sintaxe ou estrutura. Propague os dois códigos de erro no CI. Reserve `--today` para testes.

Proteja a política e a coleta contra alterações da própria revisão avaliada. Confirme
separadamente a autenticidade da aprovação, a cobertura e o resultado dos controles
compensatórios. Teste um caso permitido, uma violação e uma execução com dados ausentes.

## Mapa de migração

| Pacote anterior                       | Guia local                                                                                                                 |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `architecture-characteristics`        | [Padrões e severidade](../skills/architecture-governance/references/characteristics/guide.md)                              |
| `architecture-trade-off-analysis`     | [Rejeição de alternativas](../skills/architecture-governance/references/trade-off-analysis/guide.md)                       |
| `architecture-decision-making`        | [Decisões arquiteturais e ADRs](../skills/architecture-governance/references/decision-making/guide.md)                     |
| `technical-debt-decisions`            | [Dívida e exceções com prazo](../skills/architecture-governance/references/technical-debt-decisions/guide.md)              |
| `architecture-coupling-and-quanta`    | [Impacto nas dependências](../skills/architecture-governance/references/coupling-and-quanta/guide.md)                      |
| `component-and-release-boundaries`    | [Ciclos, dependências e licenças](../skills/architecture-governance/references/component-and-release-boundaries/guide.md)  |
| `framework-coupling-and-independence` | [Restrições de frameworks](../skills/architecture-governance/references/framework-coupling-and-independence/guide.md)      |
| `architecture-fitness-functions`      | [Critérios verificáveis e governança](../skills/architecture-governance/references/fitness-functions/guide.md)             |
| `architecture-testing`                | [Verificação de contratos e controles](../skills/architecture-governance/references/testing/guide.md)                      |
| `architecture-refactoring-paths`      | [Correção de desvios](../skills/architecture-governance/references/refactoring-paths/guide.md)                             |
| `legacy-enterprise-modernization`     | [Critérios de transição e retirada](../skills/architecture-governance/references/legacy-enterprise-modernization/guide.md) |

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
