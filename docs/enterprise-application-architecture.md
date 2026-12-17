# Arquitetura de aplicações

A skill [enterprise-application-architecture](../skills/enterprise-application-architecture/SKILL.md)
reúne 21 guias. Para investigar uma aplicação, siga uma operação até a mudança de
estado observável. Escolha os guias pelas decisões que o fluxo exige.

A versão 2 inclui os quatro arquivos Java da antiga camada de aplicação. Os mesmos
arquivos acompanham [java-ddd](java-ddd-skills.md). Compile uma única cópia de cada
tipo. Para fachadas remotas, distribuição e contratos RPC são sugestões opcionais.
Os [padrões GoF](gof-design-patterns.md) e a governança arquitetural continuam separados.

## Mapa de migração

| Pacote anterior                       | Guia local                                                                                                                                 |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `enterprise-application-architecture` | [Visão geral da aplicação](../skills/enterprise-application-architecture/references/overview/guide.md)                                     |
| `layering-and-boundaries`             | [Camadas e fronteiras](../skills/enterprise-application-architecture/references/layering-and-boundaries/guide.md)                          |
| `domain-logic-organization`           | [Organização da lógica de negócio](../skills/enterprise-application-architecture/references/domain-logic-organization/guide.md)            |
| `service-layer-design`                | [Camada de aplicação e casos de uso](../skills/enterprise-application-architecture/references/service-layer-design/guide.md)               |
| `humble-objects-and-functional-core`  | [Separação entre decisões e efeitos](../skills/enterprise-application-architecture/references/humble-objects-and-functional-core/guide.md) |
| `enterprise-base-patterns`            | [Padrões básicos de aplicação](../skills/enterprise-application-architecture/references/enterprise-base-patterns/guide.md)                 |
| `data-source-patterns`                | [Padrões de acesso a dados](../skills/enterprise-application-architecture/references/data-source-patterns/guide.md)                        |
| `repository-pattern`                  | [Repositórios](../skills/enterprise-application-architecture/references/repository-pattern/guide.md)                                       |
| `query-objects-and-specifications`    | [Objetos de consulta e especificações](../skills/enterprise-application-architecture/references/query-objects-and-specifications/guide.md) |
| `orm-structural-mapping`              | [Mapeamento estrutural de ORM](../skills/enterprise-application-architecture/references/orm-structural-mapping/guide.md)                   |
| `orm-behavioral-patterns`             | [Comportamento de ORM](../skills/enterprise-application-architecture/references/orm-behavioral-patterns/guide.md)                          |
| `inheritance-mapping-strategies`      | [Mapeamento de herança](../skills/enterprise-application-architecture/references/inheritance-mapping-strategies/guide.md)                  |
| `metadata-mapping`                    | [Metadados de mapeamento](../skills/enterprise-application-architecture/references/metadata-mapping/guide.md)                              |
| `enterprise-transactions`             | [Transações e atomicidade](../skills/enterprise-application-architecture/references/enterprise-transactions/guide.md)                      |
| `offline-concurrency-control`         | [Concorrência entre transações](../skills/enterprise-application-architecture/references/offline-concurrency-control/guide.md)             |
| `mvc-and-request-handling`            | [MVC e processamento de requisições](../skills/enterprise-application-architecture/references/mvc-and-request-handling/guide.md)           |
| `view-and-representation-patterns`    | [Visões e representações](../skills/enterprise-application-architecture/references/view-and-representation-patterns/guide.md)              |
| `remote-facade-and-dto`               | [Fachadas remotas e DTOs](../skills/enterprise-application-architecture/references/remote-facade-and-dto/guide.md)                         |
| `pattern-selection-and-composition`   | [Seleção e composição de padrões](../skills/enterprise-application-architecture/references/pattern-selection-and-composition/guide.md)     |
| `patterns-and-modern-frameworks`      | [Padrões em frameworks modernos](../skills/enterprise-application-architecture/references/patterns-and-modern-frameworks/guide.md)         |
| `enterprise-architecture-smells`      | [Diagnóstico de problemas arquiteturais](../skills/enterprise-application-architecture/references/enterprise-architecture-smells/guide.md) |

## Instalações existentes

Substitua os nomes da tabela por `enterprise-application-architecture` uma vez nas listas de instalação e
nos scripts. O pacote inclui todos os guias sem exigir outras skills. Os nomes
retirados continuam pesquisáveis. Para reproduzir um lockfile antigo, mantenha a
revisão correspondente do catálogo.

Confira o agente e o escopo com `agent-skills list` e preserve edições locais.
Para uma instalação de projeto no Codex, faça uma prévia com o comando abaixo.
Para Claude Code, use `--agent claude`.

```sh
agent-skills install enterprise-application-architecture --project --agent codex --dry-run
```

Depois de conferir a prévia, instale sem `--dry-run`, atualize os pacotes que
ainda dependam dos nomes antigos e confira `skills.lock`. Verifique os guias usados
pelo projeto antes de desinstalar os pacotes individuais obsoletos no mesmo escopo.
Mantenha o pacote principal e atualize-o para a versão 2. Os caminhos das referências internas mudaram.
