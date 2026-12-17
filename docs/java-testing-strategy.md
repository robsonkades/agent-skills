# Testes

A skill [java-testing-strategy](../skills/java-testing-strategy/SKILL.md) reúne os 6 guias da família em um pacote na versão 2.0.0. Para usar um guia, indique a tarefa e o tópico desejado ao agente. Todos os guias acompanham a instalação básica. As sugestões externas são opcionais.

Escolha o nível do teste a partir do risco e do comportamento observável. Para alterar código legado, consulte o guia de caracterização e o [exemplo executável](../skills/java-testing-strategy/scripts/renewal-service/verify.sh). Para definir critérios de aprovação em CI, use o guia de qualidade.

## Mapa de migração

| Pacote anterior            | Guia local                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `java-testing-strategy`    | [Estratégia e níveis de teste](../skills/java-testing-strategy/references/strategy/guide.md)                |
| `java-test-design`         | [Desenho e determinismo dos testes](../skills/java-testing-strategy/references/test-design/guide.md)        |
| `java-test-doubles`        | [Dublês de teste e Mockito](../skills/java-testing-strategy/references/test-doubles/guide.md)               |
| `tdd`                      | [Desenvolvimento orientado a testes](../skills/java-testing-strategy/references/tdd/guide.md)               |
| `java-legacy-code-testing` | [Testes de caracterização e código legado](../skills/java-testing-strategy/references/legacy-code/guide.md) |
| `quality-gates`            | [Critérios de qualidade e liberação](../skills/java-testing-strategy/references/quality-gates/guide.md)     |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Guarde alterações locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma única entrada `java-testing-strategy`. Os nomes descontinuados continuam disponíveis na busca. Para instalar, use o nome atual.
3. Confira a prévia com `agent-skills install java-testing-strategy --project --agent codex --dry-run` ou troque o agente por `--agent claude`. Para aplicar, retire `--dry-run` e mantenha o escopo escolhido.
4. Atualize os consumidores, confira os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova os obsoletos somente após confirmar que ninguém mais depende deles.
