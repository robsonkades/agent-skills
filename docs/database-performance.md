# Bancos de dados e performance

A versão 3.0.0 de [database-performance](../skills/database-performance/SKILL.md) mantém os 12 caminhos de migração e dá acesso direto a 16 referências. A instalação básica inclui todas elas.

Identifique o banco, a versão, a operação e o intervalo afetado. Para recomendar um índice de desempenho ou reescrever SQL existente, examine o plano executado, os parâmetros, o esquema, a cardinalidade, a seletividade e as taxas de leitura e escrita. Sem esses dados, a skill indica como coletar a evidência que falta. Uma estimativa de custo não comprova ganho de latência. Em um projeto novo, trate o desenho como provisório até medi-lo com carga representativa.

Para bloqueios, identifique quem espera, quem detém o recurso e em qual transação. Para filas de conexão, investigue a duração do empréstimo e a capacidade do banco antes de alterar o limite. Compare resultados, latência, vazão, erros e custos de escrita sob a mesma carga. Registre o que foi medido e o que ainda exige teste.

## Mudanças na versão 3

Atualize links diretos para arquivos auxiliares removidos usando o guia correspondente na tabela. As quatro referências adicionais cobrem [bloqueios e filas](../skills/database-performance/references/locking-concurrency.md), [reescrita e paginação](../skills/database-performance/references/sql-query-performance/query-shapes.md), [execução de DDL](../skills/database-performance/references/online-database-schema-migrations/ddl-and-runner-control.md) e [ensaio de migração no PostgreSQL](../skills/database-performance/references/online-database-schema-migrations/postgresql-rehearsal.md).

O diagnóstico do ORM cobre o SQL emitido, as consultas repetidas e os lotes observados. Use `spring-boot` para configurar JPA e repositórios, `java-ddd` para limites de domínio, `distributed-systems` para replicação e entrega de eventos e `architecture-governance` para decisões de adoção. São sugestões opcionais. A análise de CDC cobre a origem e a retenção dos logs. A comparação de bancos cobre compatibilidade e testes de carga.

## Mapa de migração

| Pacote anterior                           | Guia local                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `database-performance`                    | [Triagem de desempenho](../skills/database-performance/references/triage/guide.md)                                                               |
| `sql-query-performance`                   | [Planos e desempenho de consultas SQL](../skills/database-performance/references/sql-query-performance/guide.md)                                 |
| `database-index-design`                   | [Projeto de índices](../skills/database-performance/references/database-index-design/guide.md)                                                   |
| `connection-pool-sizing`                  | [Dimensionamento de pools de conexões](../skills/database-performance/references/connection-pool-sizing/guide.md)                                |
| `orm-fetch-and-batching-performance`      | [SQL gerado, N+1 e lotes](../skills/database-performance/references/orm-fetch-and-batching-performance/guide.md)                                 |
| `postgresql-performance`                  | [PostgreSQL](../skills/database-performance/references/postgresql-performance/guide.md)                                                          |
| `mysql-innodb-performance`                | [MySQL e InnoDB](../skills/database-performance/references/mysql-innodb-performance/guide.md)                                                    |
| `sql-server-performance`                  | [SQL Server](../skills/database-performance/references/sql-server-performance/guide.md)                                                          |
| `database-bulk-loading`                   | [Carga em massa](../skills/database-performance/references/database-bulk-loading/guide.md)                                                       |
| `change-data-capture-operations`          | [Continuidade de CDC na origem](../skills/database-performance/references/change-data-capture-operations/guide.md)                               |
| `online-database-schema-migrations`       | [Migrações de esquema com o sistema em operação](../skills/database-performance/references/online-database-schema-migrations/guide.md)           |
| `database-engine-selection-and-migration` | [Comparação de carga e compatibilidade entre bancos](../skills/database-performance/references/database-engine-selection-and-migration/guide.md) |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Guarde alterações locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Para atualizar uma instalação 2.x, revise a prévia com `agent-skills update database-performance --major --dry-run` no escopo correto. Para migrar pacotes antigos, use uma única entrada `database-performance`. Os nomes descontinuados continuam disponíveis na busca.
3. Confira a prévia com `agent-skills install database-performance --project --agent codex --dry-run` ou troque o agente por `--agent claude`. Para aplicar, retire `--dry-run` e mantenha o escopo escolhido.
4. Atualize os consumidores, confira os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova os obsoletos somente após confirmar que ninguém mais depende deles.
