# DDD com Java

A skill [java-ddd](../skills/java-ddd/SKILL.md) usa Java 25 em projetos novos
e respeita a versão configurada em cada módulo existente. Antes de introduzir
um agregado, use o [guia de decisões](../skills/java-ddd/references/domain/modeling-decisions.md)
para identificar a regra que exige uma decisão de domínio. Para consultas e
operações CRUD simples, prefira uma projeção ou uma operação de aplicação.

| Pacote na série 1.x        | Guia na série 2.x                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| `bounded-context-design`   | [Contextos delimitados e tradução entre modelos](../skills/java-ddd/references/bounded-contexts/guide.md) |
| `java-ddd`                 | [Modelo de domínio e contratos compartilhados](../skills/java-ddd/references/domain/guide.md)             |
| `java-ddd-aggregates`      | [Agregados, identidade e ciclo de vida](../skills/java-ddd/references/aggregates/guide.md)                |
| `java-ddd-domain-events`   | [Eventos de domínio e entrega](../skills/java-ddd/references/domain-events/guide.md)                      |
| `java-ddd-domain-services` | [Validação, serviços de domínio e fábricas](../skills/java-ddd/references/domain-services/guide.md)       |
| `java-ddd-repositories`    | [Gateways, busca e reconstrução](../skills/java-ddd/references/repositories/guide.md)                     |
| `java-ddd-testing`         | [Testes de domínio](../skills/java-ddd/references/testing/guide.md)                                       |
| `java-ddd-use-cases`       | [Casos de uso e testes de aplicação](../skills/java-ddd/references/use-cases/guide.md)                    |
| `java-ddd-value-objects`   | [Objetos de valor e identificadores](../skills/java-ddd/references/value-objects/guide.md)                |

O [exemplo de reserva de assentos](../skills/java-ddd/assets/examples/Screening.java)
mostra como validar a capacidade antes de alterar o estado. O
[guia de testes](../skills/java-ddd/references/testing/guide.md) explica como
executar as seis verificações com o JDK 25, sem bibliotecas externas.
O conflito de gravação é simulado. Para verificar o isolamento, execute o
cenário de concorrência com o adaptador e o banco reais em ambiente de teste.
Para a composição com Spring, consulte [Spring Boot](spring-boot.md).

## Migração

Use `java-ddd` uma vez na lista de instalação. Se já usava o pacote principal,
atualize para a versão 2. Os oito nomes descontinuados servem para pesquisa.
Confira as [etapas para instalações e lockfiles existentes](spring-boot.md#migração).

## Compatibilidade com ddd-example

Consulte o [índice de domínio](../skills/java-ddd/references/domain/source-index.md)
e o [índice de casos de uso](../skills/java-ddd/references/use-cases/action-contracts.md)
somente para reprodução ou comparação explícita com `ddd-example`. Esses exemplos
preservam limitações históricas, como a alteração do estado antes da rejeição.
Os testes de caracterização documentam esse comportamento. Para código novo,
proteja as invariantes antes de alterar o estado ou registrar eventos.

Os quatro arquivos de apoio de aplicação permanecem em `java-ddd`. A versão 3 de
[Arquitetura de aplicações](enterprise-application-architecture.md) removeu a cópia desses arquivos.
Compile cada classe uma única vez com as dependências indicadas nos índices.
