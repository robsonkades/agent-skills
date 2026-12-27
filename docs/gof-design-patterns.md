# Padrões de projeto GoF

A versão 2.0.0 de [gof-design-patterns](../skills/gof-design-patterns/SKILL.md) começa
pelo código que chama a operação e pela versão efetiva do Java. Antes de introduzir
uma abstração, identifique duas variações atuais de comportamento ou uma fronteira
concreta e demonstre por que a solução direta falha. Se o construtor de um record já
garante as regras, descarte o Builder proposto para opções futuras.

## Escolha do guia

| Decisão                                                         | Guia                                                                    |
| --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Construir, copiar ou controlar o ciclo de vida de objetos       | [Criação](../skills/gof-design-patterns/references/creational.md)       |
| Traduzir contratos, compor objetos ou controlar acesso          | [Estrutura](../skills/gof-design-patterns/references/structural.md)     |
| Selecionar políticas, validar transições ou coordenar callbacks | [Comportamento](../skills/gof-design-patterns/references/behavioral.md) |

Quando um padrão encobrir chamadas remotas, verifique os
[limites e falhas entre processos](../skills/distributed-systems/references/failure-triage.md)
com a skill [distributed-systems](distributed-systems.md).
O [guia de arquitetura de aplicações](enterprise-application-architecture.md)
trata das fronteiras de serviço, da autoridade sobre os dados e da recuperação de falhas.
Use [java-ddd](java-ddd-skills.md) para agregados e repositórios e
[spring-boot](spring-boot.md) para configurar beans, proxies e interceptação.

Somente para verificar os exemplos empacotados de
[Iterator](../skills/gof-design-patterns/references/iterator/worked-example.md) e
[Interpreter](../skills/gof-design-patterns/references/interpreter/worked-example.md),
use Node.js 22.18+ e um JDK que aceite, respectivamente, `--release 17` e `--release 21`.
Execute os comandos a partir da raiz da skill, com saída temporária fora do projeto
e da configuração do agente. Verifique o código da aplicação separadamente.

## Mapa de migração

Substitua links para os antigos diretórios e subarquivos pelos destinos abaixo.
As cinco decisões transversais ficam na entrada da skill. Os 23 padrões agora
compartilham três guias. Os 28 nomes anteriores continuam pesquisáveis.

| Pacote anterior               | Destino na versão 2                                                               |
| ----------------------------- | --------------------------------------------------------------------------------- |
| `gof-pattern-thinking`        | [Raciocínio e alternativas simples](../skills/gof-design-patterns/SKILL.md)       |
| `gof-pattern-selection`       | [Seleção e composição](../skills/gof-design-patterns/SKILL.md)                    |
| `gof-pattern-confusion`       | [Padrões com estruturas semelhantes](../skills/gof-design-patterns/SKILL.md)      |
| `gof-pattern-antipatterns`    | [Antipadrões e simplificação](../skills/gof-design-patterns/SKILL.md)             |
| `gof-patterns-in-modern-java` | [Alternativas em Java moderno](../skills/gof-design-patterns/SKILL.md)            |
| `gof-abstract-factory`        | [Abstract Factory](../skills/gof-design-patterns/references/creational.md)        |
| `gof-builder`                 | [Builder](../skills/gof-design-patterns/references/creational.md)                 |
| `gof-factory-method`          | [Factory Method](../skills/gof-design-patterns/references/creational.md)          |
| `gof-prototype`               | [Prototype](../skills/gof-design-patterns/references/creational.md)               |
| `gof-singleton`               | [Singleton](../skills/gof-design-patterns/references/creational.md)               |
| `gof-adapter`                 | [Adapter](../skills/gof-design-patterns/references/structural.md)                 |
| `gof-bridge`                  | [Bridge](../skills/gof-design-patterns/references/structural.md)                  |
| `gof-composite`               | [Composite](../skills/gof-design-patterns/references/structural.md)               |
| `gof-decorator`               | [Decorator](../skills/gof-design-patterns/references/structural.md)               |
| `gof-facade`                  | [Facade](../skills/gof-design-patterns/references/structural.md)                  |
| `gof-flyweight`               | [Flyweight](../skills/gof-design-patterns/references/structural.md)               |
| `gof-proxy`                   | [Proxy](../skills/gof-design-patterns/references/structural.md)                   |
| `gof-chain-of-responsibility` | [Chain of Responsibility](../skills/gof-design-patterns/references/behavioral.md) |
| `gof-command`                 | [Command](../skills/gof-design-patterns/references/behavioral.md)                 |
| `gof-interpreter`             | [Interpreter](../skills/gof-design-patterns/references/behavioral.md)             |
| `gof-iterator`                | [Iterator](../skills/gof-design-patterns/references/behavioral.md)                |
| `gof-mediator`                | [Mediator](../skills/gof-design-patterns/references/behavioral.md)                |
| `gof-memento`                 | [Memento](../skills/gof-design-patterns/references/behavioral.md)                 |
| `gof-observer`                | [Observer](../skills/gof-design-patterns/references/behavioral.md)                |
| `gof-state`                   | [State](../skills/gof-design-patterns/references/behavioral.md)                   |
| `gof-strategy`                | [Strategy](../skills/gof-design-patterns/references/behavioral.md)                |
| `gof-template-method`         | [Template Method](../skills/gof-design-patterns/references/behavioral.md)         |
| `gof-visitor`                 | [Visitor](../skills/gof-design-patterns/references/behavioral.md)                 |

## Instalações existentes

Confira o agente, o escopo e as versões fixadas com `agent-skills list` e o lockfile.
Preserve edições locais e a revisão do catálogo que reproduz a instalação anterior.
Substitua os nomes antigos por `gof-design-patterns` uma única vez nas listas de
instalação. A atualização compatível da versão 1 não seleciona a versão 2.

Para uma instalação de projeto no Codex, confira a prévia abaixo. Para Claude Code,
use `--agent claude`. Ajuste o escopo à instalação existente.

```sh
agent-skills install gof-design-patterns@2.0.0 --project --agent codex --dry-run
```

Depois de migrar os links e as dependências, instale sem `--dry-run`. Verifique a
versão em `skills.lock` e os três guias antes de remover pacotes antigos sem consumidores.
