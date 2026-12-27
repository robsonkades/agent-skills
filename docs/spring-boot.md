# Spring Boot

[Spring Boot](../skills/spring-boot/SKILL.md) reúne os dez tópicos da família N.
Comece pela [versão efetiva do módulo](../skills/spring-boot/references/compatibility.md)
e siga todas as rotas aplicáveis. Um serviço novo sem restrições usa Java 25 e
Boot 4.2.1 por padrão. Preserve as versões de projetos existentes. Para um serviço novo,
consulte também o [roteiro de entrega](../skills/spring-boot/references/service-delivery.md).

| Pacote na série 1.x                  | Guia atual                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `spring-boot`                        | [Configuração, ciclo de vida e entrega de serviços](../skills/spring-boot/references/configuration/guide.md) |
| `spring-boot-clean-architecture`     | [Clean Architecture](../skills/spring-boot/references/clean-architecture/guide.md)                           |
| `spring-boot-hexagonal-architecture` | [Arquitetura hexagonal](../skills/spring-boot/references/hexagonal-architecture/guide.md)                    |
| `spring-boot-jpa`                    | [JPA, consultas e persistência](../skills/spring-boot/references/jpa/guide.md)                               |
| `spring-boot-observability`          | [Observabilidade e endpoints de gerenciamento](../skills/spring-boot/references/observability/guide.md)      |
| `spring-boot-testing`                | [Testes e integração](../skills/spring-boot/references/testing/guide.md)                                     |
| `spring-boot-web`                    | [Spring MVC, OpenAPI e Swagger UI](../skills/spring-boot/references/web/guide.md)                            |
| `spring-http-clients`                | [Clientes HTTP](../skills/spring-boot/references/http-clients/guide.md)                                      |
| `spring-security-for-apis`           | [Segurança de APIs](../skills/spring-boot/references/security-for-apis/guide.md)                             |
| `spring-transactions-and-events`     | [Transações e eventos](../skills/spring-boot/references/transactions-and-events/guide.md)                    |

## Documentação de APIs

O pedido “documente a API” já aciona o [guia de documentação completa](../skills/spring-boot/references/web/complete-api-documentation.md).
Para cada operação no escopo, a skill cobre parâmetros, campos obrigatórios e
opcionais, variantes, exemplos nomeados, respostas de sucesso e erros aplicáveis.
Por padrão, a skill cobre todas as operações públicas, confere o contrato gerado
por grupo e relata lacunas. Para restringir o escopo, indique um controller ou
endpoint. A profundidade permanece a mesma. Em revisão, o agente só relata os achados.
Personalizações do Swagger UI e testes de contrato exigem pedidos específicos.

O exemplo `springdocs-reference` mostra o contrato de cadastro, inclusive o uso de
`x-techmetrics` e de anotações de erro por operação. O exemplo `customer-reference`
complementa esse padrão com consultas, paginação, PATCH e respostas assíncronas.

Selecione um dos [sete exemplos Maven](../skills/spring-boot/references/fixture-routing.md)
conforme o comportamento a verificar. Para executar os testes, copie apenas
`pom.xml` e `src/` para um diretório temporário vazio. Confira o
JDK e as dependências do exemplo e do projeto de destino separadamente.

## Migração

Cada família tem uma instalação independente, sem dependências obrigatórias de
outras skills. O exemplo mostra uma prévia para quem usa [DDD](java-ddd-skills.md)
e Spring Boot no mesmo projeto. Para uma família, mantenha só o nome correspondente.

```sh
agent-skills install java-ddd spring-boot --project --agent codex --dry-run
```

1. Confira o agente, o escopo e os arquivos locais com `agent-skills list`.
   Guarde alterações manuais. Para Claude Code, use `--agent claude`.
2. Troque os nomes das tabelas pelos pacotes principais nas listas de instalação,
   integrações e instruções do projeto. As versões 2.0.0 mudam os caminhos dos
   guias internos e deixam de instalar as antigas dependências. Os nomes retirados
   continuam disponíveis como palavras de busca. Para reproduzir versões antigas,
   mantenha a revisão correspondente do catálogo.
3. Revise a prévia e instale no mesmo escopo sem `--dry-run`. Atualize consumidores
   que ainda exijam os pacotes antigos. Confira as versões e dependências em
   `skills.lock`. Evite `--with-suggests` quando quiser só as duas skills.
4. Confira os arquivos instalados. Remova os antigos pacotes individuais apenas
   quando nenhum consumidor ainda depender deles. Por exemplo, para uma instalação
   de projeto do Codex, use `agent-skills uninstall spring-boot-web --project --agent codex`.
   Confira novamente o lockfile. A atualização não remove automaticamente
   instalações individuais antigas.
