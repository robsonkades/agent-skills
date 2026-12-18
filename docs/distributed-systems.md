# Sistemas distribuídos e mensageria

A skill [distributed-systems](../skills/distributed-systems/SKILL.md) reúne os 45
tópicos da família F. Use a triagem quando ainda houver várias explicações para o
sintoma. Para uma decisão específica, vá direto ao guia correspondente.

O [exemplo de descoberta de serviços](../skills/distributed-systems/references/service-discovery/java-snapshot-resolver.md)
verifica a expiração dos destinos e o limite de registros quando a lista muda
durante a captura, inclusive quando há duplicatas. Compile com `--release 21` em
um diretório temporário fora da instalação e execute com Java 21 ou superior.
O exemplo funciona sem rede. Valide os contratos do provedor no sistema em uso.

A versão 2 mantém o nome do pacote principal. Os caminhos dos guias internos mudaram.
As antigas dependências externas de filas, limites de concorrência, persistência,
Kubernetes e estatística de latência ficam disponíveis como sugestões.

## Mapa de migração

| Pacote anterior                         | Guia local                                                                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `distributed-systems`                   | [Diagnóstico inicial](../skills/distributed-systems/references/triage/guide.md)                                                  |
| `failure-models`                        | [Modelos de falha](../skills/distributed-systems/references/failure-models/guide.md)                                             |
| `distributed-failure-catalogue`         | [Catálogo de falhas](../skills/distributed-systems/references/distributed-failure-catalogue/guide.md)                            |
| `distribution-boundaries`               | [Fronteiras de distribuição](../skills/distributed-systems/references/distribution-boundaries/guide.md)                          |
| `microservices-architecture`            | [Arquitetura de microsserviços](../skills/distributed-systems/references/microservices-architecture/guide.md)                    |
| `service-data-ownership`                | [Propriedade dos dados](../skills/distributed-systems/references/service-data-ownership/guide.md)                                |
| `stateless-service-design`              | [Serviços sem estado](../skills/distributed-systems/references/stateless-service-design/guide.md)                                |
| `session-state-strategies`              | [Estado de sessão](../skills/distributed-systems/references/session-state-strategies/guide.md)                                   |
| `gof-patterns-and-distribution`         | [Padrões GoF em sistemas distribuídos](../skills/distributed-systems/references/gof-patterns-and-distribution/guide.md)          |
| `rpc-and-api-contracts`                 | [Contratos de APIs e RPC](../skills/distributed-systems/references/rpc-and-api-contracts/guide.md)                               |
| `api-gateway-and-bff`                   | [API Gateway e BFF](../skills/distributed-systems/references/api-gateway-and-bff/guide.md)                                       |
| `service-discovery`                     | [Descoberta de serviços](../skills/distributed-systems/references/service-discovery/guide.md)                                    |
| `load-balancing-and-routing`            | [Balanceamento e roteamento](../skills/distributed-systems/references/load-balancing-and-routing/guide.md)                       |
| `service-identity-and-trust`            | [Identidade e confiança entre serviços](../skills/distributed-systems/references/service-identity-and-trust/guide.md)            |
| `cross-service-query-design`            | [Consultas entre serviços](../skills/distributed-systems/references/cross-service-query-design/guide.md)                         |
| `scatter-gather`                        | [Agregação de respostas paralelas](../skills/distributed-systems/references/scatter-gather/guide.md)                             |
| `distributed-aggregation-and-barriers`  | [Agregação e barreiras](../skills/distributed-systems/references/distributed-aggregation-and-barriers/guide.md)                  |
| `progressive-service-delivery`          | [Implantação progressiva](../skills/distributed-systems/references/progressive-service-delivery/guide.md)                        |
| `timeouts-and-deadlines`                | [Tempos limite e prazos](../skills/distributed-systems/references/timeouts-and-deadlines/guide.md)                               |
| `retries-and-backoff`                   | [Retentativas e espera progressiva](../skills/distributed-systems/references/retries-and-backoff/guide.md)                       |
| `idempotency`                           | [Idempotência](../skills/distributed-systems/references/idempotency/guide.md)                                                    |
| `circuit-breakers`                      | [Circuit breakers](../skills/distributed-systems/references/circuit-breakers/guide.md)                                           |
| `rate-limiting-and-load-shedding`       | [Limitação de taxa e descarte de carga](../skills/distributed-systems/references/rate-limiting-and-load-shedding/guide.md)       |
| `cascading-failures`                    | [Falhas em cascata](../skills/distributed-systems/references/cascading-failures/guide.md)                                        |
| `distributed-systems-testing`           | [Testes de sistemas distribuídos](../skills/distributed-systems/references/distributed-systems-testing/guide.md)                 |
| `consistency-models`                    | [Modelos de consistência](../skills/distributed-systems/references/consistency-models/guide.md)                                  |
| `consensus-and-quorums`                 | [Consenso e quóruns](../skills/distributed-systems/references/consensus-and-quorums/guide.md)                                    |
| `leader-election`                       | [Eleição de líder](../skills/distributed-systems/references/leader-election/guide.md)                                            |
| `distributed-locks-and-leases`          | [Bloqueios e concessões](../skills/distributed-systems/references/distributed-locks-and-leases/guide.md)                         |
| `distributed-transactions-and-sagas`    | [Transações distribuídas e sagas](../skills/distributed-systems/references/distributed-transactions-and-sagas/guide.md)          |
| `sharding-and-partitioning`             | [Particionamento de dados](../skills/distributed-systems/references/sharding-and-partitioning/guide.md)                          |
| `consistent-hashing`                    | [Hashing consistente](../skills/distributed-systems/references/consistent-hashing/guide.md)                                      |
| `hot-partitions-and-rebalancing`        | [Partições sobrecarregadas e rebalanceamento](../skills/distributed-systems/references/hot-partitions-and-rebalancing/guide.md)  |
| `caching-strategies`                    | [Estratégias de cache](../skills/distributed-systems/references/caching-strategies/guide.md)                                     |
| `cache-sharding-and-replication`        | [Particionamento e replicação de cache](../skills/distributed-systems/references/cache-sharding-and-replication/guide.md)        |
| `event-driven-architecture`             | [Arquitetura orientada a eventos](../skills/distributed-systems/references/event-driven-architecture/guide.md)                   |
| `event-sourcing`                        | [Event sourcing](../skills/distributed-systems/references/event-sourcing/guide.md)                                               |
| `delivery-semantics`                    | [Semântica de entrega](../skills/distributed-systems/references/delivery-semantics/guide.md)                                     |
| `message-ordering-and-partitioning`     | [Ordenação e particionamento de mensagens](../skills/distributed-systems/references/message-ordering-and-partitioning/guide.md)  |
| `schema-evolution-and-compatibility`    | [Evolução e compatibilidade de esquemas](../skills/distributed-systems/references/schema-evolution-and-compatibility/guide.md)   |
| `task-queues-and-competing-consumers`   | [Filas e consumidores concorrentes](../skills/distributed-systems/references/task-queues-and-competing-consumers/guide.md)       |
| `poison-messages-and-dlq`               | [Mensagens problemáticas e DLQ](../skills/distributed-systems/references/poison-messages-and-dlq/guide.md)                       |
| `kafka-consumers-in-java`               | [Consumidores Kafka em Java](../skills/distributed-systems/references/kafka-consumers-in-java/guide.md)                          |
| `streaming-pipeline-topologies`         | [Topologias de processamento de fluxos](../skills/distributed-systems/references/streaming-pipeline-topologies/guide.md)         |
| `stream-processing-runtime-performance` | [Desempenho do processamento de fluxos](../skills/distributed-systems/references/stream-processing-runtime-performance/guide.md) |

## Instalações existentes

Use `distributed-systems` uma única vez nas listas de instalação. O pacote inclui todos os
guias sem exigir outras skills. Os nomes descontinuados continuam pesquisáveis
e deixam de ser alvos de instalação no catálogo atual.

1. Confira o agente e o escopo com `agent-skills list`. Preserve edições locais e
   a revisão do catálogo necessária para reproduzir um lockfile antigo.
2. Atualize as listas de pacotes, scripts e instruções do projeto. Para conferir
   a instalação no Codex, use
   `agent-skills install distributed-systems --project --agent codex --dry-run`.
   Para Claude Code, use `--agent claude`.
3. Após a prévia, instale no mesmo escopo sem `--dry-run`. Atualize os consumidores
   dos nomes antigos e verifique os guias usados e as dependências em `skills.lock`.
4. Remova apenas os pacotes individuais obsoletos que já não tenham consumidores.
   A instalação da skill consolidada não exclui os pacotes anteriores.
