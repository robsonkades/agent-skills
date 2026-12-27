# Testes

A versão 3.0.0 de [java-testing-strategy](../skills/java-testing-strategy/SKILL.md) inclui 11 guias. Informe o comportamento esperado e a falha que o teste deve detectar. O agente identifica as ferramentas do projeto, seleciona o menor escopo que reproduz a falha e registra o comando executado, os resultados e as lacunas. As sugestões externas são opcionais.

## Guias por condição

Combine os guias aplicáveis. Um teste de transação com Spring que publica eventos pode exigir os guias de persistência, contexto, mensageria e sincronização.

| Condição                                         | Guia                                                                                                      |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| SQL, migração, transação ou bloqueio             | [Persistência e Testcontainers](../skills/java-testing-strategy/references/persistence-testcontainers.md) |
| Cliente, endpoint ou contrato HTTP               | [Contratos HTTP](../skills/java-testing-strategy/references/http-contracts.md)                            |
| Serialização de eventos, entrega ou confirmação  | [Mensageria e Testcontainers](../skills/java-testing-strategy/references/messaging-testcontainers.md)     |
| Relógio, concorrência ou teste intermitente      | [Determinismo e sincronização](../skills/java-testing-strategy/references/async-determinism.md)           |
| Escopo, configuração ou reutilização de contexto | [Contextos Spring](../skills/java-testing-strategy/references/spring-context.md)                          |

## Mapa de migração

Os seis caminhos abaixo continuam válidos. Substitua links para os antigos arquivos auxiliares pelo guia correspondente. Para `test-design/determinism.md`, use o guia de determinismo acima. O [exemplo executável de código legado](../skills/java-testing-strategy/scripts/renewal-service/verify.sh) requer uma cópia descartável, shell POSIX e JDK 21 ou superior. Encaminhe decisões gerais de CI e revisão de PRs para [engineering-workflow](engineering-workflow.md).

| Pacote anterior            | Guia local                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `java-testing-strategy`    | [Estratégia e níveis de teste](../skills/java-testing-strategy/references/strategy/guide.md)                |
| `java-test-design`         | [Desenho e determinismo dos testes](../skills/java-testing-strategy/references/test-design/guide.md)        |
| `java-test-doubles`        | [Dublês de teste e Mockito](../skills/java-testing-strategy/references/test-doubles/guide.md)               |
| `tdd`                      | [Desenvolvimento orientado a testes](../skills/java-testing-strategy/references/tdd/guide.md)               |
| `java-legacy-code-testing` | [Testes de caracterização e código legado](../skills/java-testing-strategy/references/legacy-code/guide.md) |
| `quality-gates`            | [Execução e evidências dos testes](../skills/java-testing-strategy/references/quality-gates/guide.md)       |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Guarde alterações locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma única entrada `java-testing-strategy`. Os nomes descontinuados continuam disponíveis na busca. Para instalar, use o nome atual.
3. Confira a prévia com `agent-skills install java-testing-strategy --project --agent codex --dry-run` ou troque o agente por `--agent claude`. Para aplicar, retire `--dry-run` e mantenha o escopo escolhido.
4. Atualize os consumidores, confira os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova os obsoletos somente após confirmar que ninguém mais depende deles.
