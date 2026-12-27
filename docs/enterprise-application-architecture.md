# Arquitetura de aplicações

A versão 3 de [enterprise-application-architecture](../skills/enterprise-application-architecture/SKILL.md)
avalia decisões de sistema e integração. Comece por uma operação e suas restrições.
Compare a solução atual e uma opção modular antes de distribuir. Aplique todos os guias
acionados pelo fluxo e registre os efeitos de falhas, a recuperação e os testes pendentes.

Os seis guias funcionam sem outras skills. Para protocolos específicos, consulte
[distributed-systems](distributed-systems.md). Para a política de decisões da organização,
consulte [architecture-governance](architecture-governance.md).

## Mapa de migração

Os 21 nomes anteriores continuam pesquisáveis. Atualize os links para os arquivos antigos.
A tabela identifica a decisão de arquitetura preservada e indica onde procurar a implementação
quando ela saiu do pacote.

| Nome anterior                         | Guia local na versão 3                                                                                             | Próximo passo                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `enterprise-application-architecture` | [Decisão e verificação](../skills/enterprise-application-architecture/references/decisions-and-verification.md)    | Definir restrições e registrar a escolha          |
| `layering-and-boundaries`             | [Fronteiras](../skills/enterprise-application-architecture/references/boundaries-and-ownership.md)                 | Definir quem pode alterar cada dado               |
| `domain-logic-organization`           | [Invariantes](../skills/enterprise-application-architecture/references/boundaries-and-ownership.md)                | Modelagem em `java-ddd`                           |
| `service-layer-design`                | [Operações](../skills/enterprise-application-architecture/references/boundaries-and-ownership.md)                  | Casos de uso e arquivos de apoio em `java-ddd`    |
| `humble-objects-and-functional-core`  | [Efeitos](../skills/enterprise-application-architecture/references/messaging-and-consistency.md)                   | Separar decisão, persistência e entrega           |
| `enterprise-base-patterns`            | [Isolamento](../skills/enterprise-application-architecture/references/resilience-and-isolation.md)                 | Limitar dependências externas                     |
| `data-source-patterns`                | [Acesso a dados](../skills/enterprise-application-architecture/references/boundaries-and-ownership.md)             | Integração com JPA em `spring-boot`               |
| `repository-pattern`                  | [Autoridade de escrita](../skills/enterprise-application-architecture/references/boundaries-and-ownership.md)      | Repositórios de domínio em `java-ddd`             |
| `query-objects-and-specifications`    | [Custo de leitura](../skills/enterprise-application-architecture/references/scalability-and-capacity.md)           | Planos e índices em `database-performance`        |
| `orm-structural-mapping`              | [Migração de dados](../skills/enterprise-application-architecture/references/contract-evolution.md)                | Mapeamentos em `spring-boot`                      |
| `orm-behavioral-patterns`             | [Limites de recursos](../skills/enterprise-application-architecture/references/scalability-and-capacity.md)        | Custo de consultas em `database-performance`      |
| `inheritance-mapping-strategies`      | [Evolução do esquema](../skills/enterprise-application-architecture/references/contract-evolution.md)              | Verificar leitores antigos e novos                |
| `metadata-mapping`                    | [Compatibilidade](../skills/enterprise-application-architecture/references/contract-evolution.md)                  | Validar o esquema implantado                      |
| `enterprise-transactions`             | [Atomicidade e recuperação](../skills/enterprise-application-architecture/references/messaging-and-consistency.md) | Intercepção transacional em `spring-boot`         |
| `offline-concurrency-control`         | [Conflitos de escrita](../skills/enterprise-application-architecture/references/boundaries-and-ownership.md)       | Rejeitar alterações baseadas em versões obsoletas |
| `mvc-and-request-handling`            | [Limites de chamadas](../skills/enterprise-application-architecture/references/resilience-and-isolation.md)        | Configuração HTTP em `spring-boot`                |
| `view-and-representation-patterns`    | [Representações](../skills/enterprise-application-architecture/references/contract-evolution.md)                   | Preservar o contrato externo                      |
| `remote-facade-and-dto`               | [Contratos de API](../skills/enterprise-application-architecture/references/contract-evolution.md)                 | Verificar consumidores e versões                  |
| `pattern-selection-and-composition`   | [Alternativas](../skills/enterprise-application-architecture/references/decisions-and-verification.md)             | Justificar o custo da distribuição                |
| `patterns-and-modern-frameworks`      | [Contenção de falhas](../skills/enterprise-application-architecture/references/resilience-and-isolation.md)        | Configuração em `spring-boot`                     |
| `enterprise-architecture-smells`      | [Revisão](../skills/enterprise-application-architecture/references/decisions-and-verification.md)                  | Demonstrar dano e verificar a correção            |

## Instalações existentes

A versão 3 remove os exemplos Java, os guias de implementação e os caminhos da versão 2.
Os quatro arquivos de apoio de `ddd-example/application` permanecem em
[java-ddd](java-ddd-skills.md). Compile uma única cópia
de cada classe. Use [spring-boot](spring-boot.md) para a configuração do framework e
[database-performance](database-performance.md) para consultas e índices.

Confira o agente, o escopo e as edições locais com `agent-skills list`. Para uma instalação
de projeto já existente no Codex, visualize a atualização de versão principal antes de aplicá-la.

```sh
agent-skills update enterprise-application-architecture --major --project --agent codex --dry-run
```

Para Claude Code, use `--agent claude`. Para uma instalação nova, use `install` sem
`--major`. Revise o plano, as dependências e os caminhos internos antes de retirar
`--dry-run`. Confira o resultado e o `skills.lock`. Para reproduzir uma instalação anterior,
mantenha o lockfile e a revisão correspondente do catálogo.
