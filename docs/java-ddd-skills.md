# DDD com Java

A skill [java-ddd](../skills/java-ddd/SKILL.md) reúne os nove tópicos da família O.
Para mapear contextos, comece pela linguagem e pelas responsabilidades dos times.
Para uma alteração em Java, escolha o guia da decisão e confira os tipos concretos
no [índice de fontes](../skills/java-ddd/references/domain/source-index.md).

| Pacote na série 1.x        | Guia na versão 2.0.0                                                                                      |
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

Os exemplos incluem os quatro arquivos de apoio do guia de camada de aplicação
de [Arquitetura de aplicações](enterprise-application-architecture.md).
Para a composição com Spring, consulte [Spring Boot](spring-boot.md). Os testes
Java ainda exigem o JDK e as bibliotecas indicadas em cada guia.

## Migração

Use `java-ddd` uma vez na lista de instalação. Se já usava o pacote principal,
atualize para a versão 2. Os oito nomes descontinuados servem para pesquisa.
Confira as [etapas para instalações e lockfiles existentes](spring-boot.md#migração).

## Decisões de conteúdo

Os oito pilares já empregados no catálogo são aplicados a cada guia: escopo
preciso, discovery, profundidade técnica, critérios de decisão, qualidade da solução,
execução, validação e limites de conhecimento.

As fontes primárias consultadas incluem Evans, Fowler, Vernon, Millett, Tune e Khononov;
o [guia de decisões](../skills/java-ddd/references/domain/modeling-decisions.md) liga cada fonte
ao tipo de decisão que fundamenta. A família não atribui aos autores aprovação deste
catálogo nem depende de conteúdo de livros não consultado.

Ao aplicar a skill, preserve as convenções do projeto e verifique os contratos:

- `ValueObject` vazio e `record` não garantem igualdade correta ou imutabilidade profunda.
- Validação após mutação exige caracterização; não comprova que rejeições preservam estado.
- Publicar no Rabbit dentro do método transacional JPA não torna os dois commits atômicos.
- Ausência de `@Version` e teste com H2 não demonstram segurança contra atualizações concorrentes.
- Usar fake em memória é uma escolha de contrato, com seus próprios riscos de
  aliasing e de semântica divergente.

Em projetos Spring, use cases independentes continuam plain Java, registrados por
configuração externa.
