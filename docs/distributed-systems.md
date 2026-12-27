# Sistemas distribuídos e mensageria

A versão 3.0.0 de [distributed-systems](../skills/distributed-systems/SKILL.md) reúne
45 tópicos em 13 protocolos. Os caminhos da versão 2 mudaram. Use o mapa para atualizar
links, scripts e instruções. Os nomes anteriores continuam disponíveis para pesquisa.

Comece pela operação, pelo efeito que deve ser protegido e pelas condições necessárias
para retomar o serviço. Combine todos os protocolos aplicáveis. Por exemplo, um consumidor
que grava um pagamento e confirma um offset precisa verificar a identidade da operação,
o progresso do consumidor, as tentativas e as falhas entre a gravação e a confirmação.

Para decidir fronteiras da aplicação e contratos de integração, use
[enterprise-application-architecture](enterprise-application-architecture.md).
A skill de sistemas distribuídos funciona sem instalar as sugestões. A versão 3 mantém
como sugestões as especialidades usadas nos encaminhamentos do guia principal.

## Mapa de migração

| Pacote anterior                         | Protocolo para a decisão distribuída                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `distributed-systems`                   | [Diagnóstico inicial](../skills/distributed-systems/references/failure-triage.md)                             |
| `failure-models`                        | [Modelos de falha](../skills/distributed-systems/references/failure-triage.md)                                |
| `distributed-failure-catalogue`         | [Catálogo de falhas](../skills/distributed-systems/references/failure-triage.md)                              |
| `distribution-boundaries`               | [Fronteiras de distribuição](../skills/distributed-systems/references/failure-triage.md)                      |
| `microservices-architecture`            | [Falhas entre serviços](../skills/distributed-systems/references/failure-triage.md)                           |
| `service-data-ownership`                | [Propriedade dos dados](../skills/distributed-systems/references/delivery-idempotency.md)                     |
| `stateless-service-design`              | [Serviços sem estado](../skills/distributed-systems/references/replication-consistency.md)                    |
| `session-state-strategies`              | [Estado de sessão](../skills/distributed-systems/references/replication-consistency.md)                       |
| `gof-patterns-and-distribution`         | [Chamadas remotas ocultas por padrões locais](../skills/distributed-systems/references/failure-triage.md)     |
| `rpc-and-api-contracts`                 | [Contratos de APIs e RPC](../skills/distributed-systems/references/compatibility-rollout.md)                  |
| `api-gateway-and-bff`                   | [API Gateway e BFF](../skills/distributed-systems/references/routing-discovery.md)                            |
| `service-discovery`                     | [Descoberta de serviços](../skills/distributed-systems/references/routing-discovery.md)                       |
| `load-balancing-and-routing`            | [Balanceamento e roteamento](../skills/distributed-systems/references/routing-discovery.md)                   |
| `service-identity-and-trust`            | [Identidade e confiança entre serviços](../skills/distributed-systems/references/routing-discovery.md)        |
| `cross-service-query-design`            | [Consultas entre serviços](../skills/distributed-systems/references/replication-consistency.md)               |
| `scatter-gather`                        | [Agregação de respostas paralelas](../skills/distributed-systems/references/fanout-aggregation.md)            |
| `distributed-aggregation-and-barriers`  | [Agregação e barreiras](../skills/distributed-systems/references/fanout-aggregation.md)                       |
| `progressive-service-delivery`          | [Implantação progressiva](../skills/distributed-systems/references/compatibility-rollout.md)                  |
| `timeouts-and-deadlines`                | [Tempos limite e prazos](../skills/distributed-systems/references/resilience-overload.md)                     |
| `retries-and-backoff`                   | [Retentativas e espera progressiva](../skills/distributed-systems/references/resilience-overload.md)          |
| `idempotency`                           | [Idempotência](../skills/distributed-systems/references/delivery-idempotency.md)                              |
| `circuit-breakers`                      | [Circuit breakers](../skills/distributed-systems/references/resilience-overload.md)                           |
| `rate-limiting-and-load-shedding`       | [Limitação de taxa e descarte de carga](../skills/distributed-systems/references/resilience-overload.md)      |
| `cascading-failures`                    | [Falhas em cascata](../skills/distributed-systems/references/resilience-overload.md)                          |
| `distributed-systems-testing`           | [Testes de sistemas distribuídos](../skills/distributed-systems/references/failure-injection.md)              |
| `consistency-models`                    | [Modelos de consistência](../skills/distributed-systems/references/replication-consistency.md)                |
| `consensus-and-quorums`                 | [Consenso e quóruns](../skills/distributed-systems/references/replication-consistency.md)                     |
| `leader-election`                       | [Eleição de líder](../skills/distributed-systems/references/coordination-fencing.md)                          |
| `distributed-locks-and-leases`          | [Bloqueios e concessões](../skills/distributed-systems/references/coordination-fencing.md)                    |
| `distributed-transactions-and-sagas`    | [Transações distribuídas e sagas](../skills/distributed-systems/references/transactions-sagas.md)             |
| `sharding-and-partitioning`             | [Particionamento de dados](../skills/distributed-systems/references/sharding-rebalance.md)                    |
| `consistent-hashing`                    | [Hashing consistente](../skills/distributed-systems/references/sharding-rebalance.md)                         |
| `hot-partitions-and-rebalancing`        | [Partições sobrecarregadas e rebalanceamento](../skills/distributed-systems/references/sharding-rebalance.md) |
| `caching-strategies`                    | [Estratégias de cache](../skills/distributed-systems/references/replication-consistency.md)                   |
| `cache-sharding-and-replication`        | [Particionamento e replicação de cache](../skills/distributed-systems/references/replication-consistency.md)  |
| `event-driven-architecture`             | [Arquitetura orientada a eventos](../skills/distributed-systems/references/delivery-idempotency.md)           |
| `event-sourcing`                        | [Event sourcing](../skills/distributed-systems/references/ordering-replay.md)                                 |
| `delivery-semantics`                    | [Semântica de entrega](../skills/distributed-systems/references/delivery-idempotency.md)                      |
| `message-ordering-and-partitioning`     | [Ordenação e particionamento de mensagens](../skills/distributed-systems/references/ordering-replay.md)       |
| `schema-evolution-and-compatibility`    | [Evolução e compatibilidade de esquemas](../skills/distributed-systems/references/compatibility-rollout.md)   |
| `task-queues-and-competing-consumers`   | [Filas e consumidores concorrentes](../skills/distributed-systems/references/consumers-streams.md)            |
| `poison-messages-and-dlq`               | [Mensagens problemáticas e DLQ](../skills/distributed-systems/references/delivery-idempotency.md)             |
| `kafka-consumers-in-java`               | [Consumidores Kafka em Java](../skills/distributed-systems/references/consumers-streams.md)                   |
| `streaming-pipeline-topologies`         | [Topologias de processamento de fluxos](../skills/distributed-systems/references/consumers-streams.md)        |
| `stream-processing-runtime-performance` | [Desempenho do processamento de fluxos](../skills/distributed-systems/references/consumers-streams.md)        |

## Verificação local

Os [testes de falha](../skills/distributed-systems/references/failure-injection.md)
explicam como compilar cada exemplo com `javac --release 21` e executá-lo em uma pasta
temporária fora da instalação. Os quatro programas usam apenas a biblioteca padrão.
No repositório, execute `node scripts/check-distributed-systems-examples.mjs` com um JDK
compatível com Java 21. Esse teste é independente de `npm run verify`.

| Programa                                                                                     | O que verificar                                                                    |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [FencingProtocolChecks](../skills/distributed-systems/assets/FencingProtocolChecks.java)     | Escrita de um titular antigo antes e depois da troca de autoridade                 |
| [DeliveryRecoveryChecks](../skills/distributed-systems/assets/DeliveryRecoveryChecks.java)   | Falhas no envio e na confirmação, duplicatas concorrentes e isolamento por cliente |
| [RetryBudgetChecks](../skills/distributed-systems/assets/RetryBudgetChecks.java)             | Prazo restante, atraso mínimo, dispersão e orçamento de tentativas                 |
| [SnapshotResolverExample](../skills/distributed-systems/assets/SnapshotResolverExample.java) | Expiração, remoção, ordem das revisões e limite de registros antes da deduplicação |

Os resultados cobrem os modelos locais. Verifique o comportamento do banco, do broker,
dos clientes e da rede em ambiente isolado antes de afirmar uma garantia da implantação.

## Instalações existentes

1. Confira agente, escopo e versão com `agent-skills list`. Preserve alterações locais e a
   revisão necessária para reproduzir o lockfile anterior.
2. Para migrar a instalação consolidada da versão 2, confira a prévia abaixo. Para os
   antigos pacotes individuais, use o segundo comando. Ajuste o agente e o escopo ao destino.

```bash
agent-skills update distributed-systems --major --project --agent codex --dry-run
agent-skills install distributed-systems --project --agent codex --dry-run
```

3. Revise a versão, as sugestões opcionais e os caminhos. Execute apenas o comando
   escolhido sem `--dry-run`. Confira `skills.lock` no escopo de projeto.
4. Remova somente os pacotes individuais que já não tenham consumidores. A atualização
   não remove automaticamente as sugestões instaladas antes.
