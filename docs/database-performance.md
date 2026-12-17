# Bancos de dados e performance

A skill [database-performance](../skills/database-performance/SKILL.md) reúne os 12 guias da família em um pacote na versão 2.0.0. Para usar um guia, indique a tarefa e o tópico desejado ao agente. Todos os guias acompanham a instalação básica. As sugestões externas são opcionais.

Comece pela triagem quando a origem da latência ainda for incerta. Para uma consulta específica, use o guia do mecanismo e compare planos, cardinalidade e tempos com a mesma carga. Para migrações, registre os limites operacionais, a verificação dos dados e o plano de recuperação.

## Mapa de migração

| Pacote anterior                           | Guia local                                                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `database-performance`                    | [Triagem de desempenho](../skills/database-performance/references/triage/guide.md)                                                     |
| `sql-query-performance`                   | [Planos e desempenho de consultas SQL](../skills/database-performance/references/sql-query-performance/guide.md)                       |
| `database-index-design`                   | [Projeto de índices](../skills/database-performance/references/database-index-design/guide.md)                                         |
| `connection-pool-sizing`                  | [Dimensionamento de pools de conexões](../skills/database-performance/references/connection-pool-sizing/guide.md)                      |
| `orm-fetch-and-batching-performance`      | [Carregamento e lotes no ORM](../skills/database-performance/references/orm-fetch-and-batching-performance/guide.md)                   |
| `postgresql-performance`                  | [PostgreSQL](../skills/database-performance/references/postgresql-performance/guide.md)                                                |
| `mysql-innodb-performance`                | [MySQL e InnoDB](../skills/database-performance/references/mysql-innodb-performance/guide.md)                                          |
| `sql-server-performance`                  | [SQL Server](../skills/database-performance/references/sql-server-performance/guide.md)                                                |
| `database-bulk-loading`                   | [Carga em massa](../skills/database-performance/references/database-bulk-loading/guide.md)                                             |
| `change-data-capture-operations`          | [Captura de alterações e recuperação de CDC](../skills/database-performance/references/change-data-capture-operations/guide.md)        |
| `online-database-schema-migrations`       | [Migrações de esquema com o sistema em operação](../skills/database-performance/references/online-database-schema-migrations/guide.md) |
| `database-engine-selection-and-migration` | [Seleção e migração de bancos](../skills/database-performance/references/database-engine-selection-and-migration/guide.md)             |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Guarde alterações locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma única entrada `database-performance`. Os nomes descontinuados continuam disponíveis na busca. Para instalar, use o nome atual.
3. Confira a prévia com `agent-skills install database-performance --project --agent codex --dry-run` ou troque o agente por `--agent claude`. Para aplicar, retire `--dry-run` e mantenha o escopo escolhido.
4. Atualize os consumidores, confira os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova os obsoletos somente após confirmar que ninguém mais depende deles.
