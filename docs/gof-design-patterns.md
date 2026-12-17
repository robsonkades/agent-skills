# Padrões de projeto GoF

A skill [gof-design-patterns](../skills/gof-design-patterns/SKILL.md) reúne os
23 padrões do Gang of Four e cinco guias de decisão. Para comparar alternativas,
comece pela seleção de padrões. Para avaliar um padrão já aplicado, use o guia
correspondente e examine o contrato do código que depende dele.

O [guia de GoF em sistemas distribuídos](../skills/distributed-systems/references/gof-patterns-and-distribution/guide.md)
integra a skill [distributed-systems](distributed-systems.md).
O [guia de arquitetura de aplicações](enterprise-application-architecture.md)
trata da organização de camadas, persistência e transações.

Os exemplos de Iterator e Interpreter precisam de Node.js e de um JDK compatível.
Execute os comandos indicados nos guias a partir da raiz da skill, com saída em
diretórios temporários.

## Mapa de migração

| Pacote anterior               | Guia local                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| `gof-pattern-thinking`        | [Raciocínio e alternativas simples](../skills/gof-design-patterns/references/pattern-thinking/guide.md)   |
| `gof-pattern-selection`       | [Seleção e composição](../skills/gof-design-patterns/references/pattern-selection/guide.md)               |
| `gof-pattern-confusion`       | [Padrões com estruturas semelhantes](../skills/gof-design-patterns/references/pattern-confusion/guide.md) |
| `gof-pattern-antipatterns`    | [Antipadrões e simplificação](../skills/gof-design-patterns/references/pattern-antipatterns/guide.md)     |
| `gof-patterns-in-modern-java` | [Alternativas em Java moderno](../skills/gof-design-patterns/references/patterns-in-modern-java/guide.md) |
| `gof-abstract-factory`        | [Abstract Factory](../skills/gof-design-patterns/references/abstract-factory/guide.md)                    |
| `gof-builder`                 | [Builder](../skills/gof-design-patterns/references/builder/guide.md)                                      |
| `gof-factory-method`          | [Factory Method](../skills/gof-design-patterns/references/factory-method/guide.md)                        |
| `gof-prototype`               | [Prototype](../skills/gof-design-patterns/references/prototype/guide.md)                                  |
| `gof-singleton`               | [Singleton](../skills/gof-design-patterns/references/singleton/guide.md)                                  |
| `gof-adapter`                 | [Adapter](../skills/gof-design-patterns/references/adapter/guide.md)                                      |
| `gof-bridge`                  | [Bridge](../skills/gof-design-patterns/references/bridge/guide.md)                                        |
| `gof-composite`               | [Composite](../skills/gof-design-patterns/references/composite/guide.md)                                  |
| `gof-decorator`               | [Decorator](../skills/gof-design-patterns/references/decorator/guide.md)                                  |
| `gof-facade`                  | [Facade](../skills/gof-design-patterns/references/facade/guide.md)                                        |
| `gof-flyweight`               | [Flyweight](../skills/gof-design-patterns/references/flyweight/guide.md)                                  |
| `gof-proxy`                   | [Proxy](../skills/gof-design-patterns/references/proxy/guide.md)                                          |
| `gof-chain-of-responsibility` | [Chain of Responsibility](../skills/gof-design-patterns/references/chain-of-responsibility/guide.md)      |
| `gof-command`                 | [Command](../skills/gof-design-patterns/references/command/guide.md)                                      |
| `gof-interpreter`             | [Interpreter](../skills/gof-design-patterns/references/interpreter/guide.md)                              |
| `gof-iterator`                | [Iterator](../skills/gof-design-patterns/references/iterator/guide.md)                                    |
| `gof-mediator`                | [Mediator](../skills/gof-design-patterns/references/mediator/guide.md)                                    |
| `gof-memento`                 | [Memento](../skills/gof-design-patterns/references/memento/guide.md)                                      |
| `gof-observer`                | [Observer](../skills/gof-design-patterns/references/observer/guide.md)                                    |
| `gof-state`                   | [State](../skills/gof-design-patterns/references/state/guide.md)                                          |
| `gof-strategy`                | [Strategy](../skills/gof-design-patterns/references/strategy/guide.md)                                    |
| `gof-template-method`         | [Template Method](../skills/gof-design-patterns/references/template-method/guide.md)                      |
| `gof-visitor`                 | [Visitor](../skills/gof-design-patterns/references/visitor/guide.md)                                      |

## Instalações existentes

Substitua os nomes da tabela por `gof-design-patterns` uma vez nas listas de instalação e
nos scripts. O pacote inclui todos os guias sem exigir outras skills. Os nomes
retirados continuam pesquisáveis. Para reproduzir um lockfile antigo, mantenha a
revisão correspondente do catálogo.

Confira o agente e o escopo com `agent-skills list` e preserve edições locais.
Para uma instalação de projeto no Codex, faça uma prévia com o comando abaixo.
Para Claude Code, use `--agent claude`.

```sh
agent-skills install gof-design-patterns --project --agent codex --dry-run
```

Depois de conferir a prévia, instale sem `--dry-run`, atualize os pacotes que
ainda dependam dos nomes antigos e confira `skills.lock`. Verifique os guias usados
pelo projeto antes de desinstalar os pacotes individuais obsoletos no mesmo escopo.
