# Plataforma, SO e hardware

A skill [jvm-platform](../skills/jvm-platform/SKILL.md) reúne os 12 guias da família na versão 1.0.0. A instalação básica inclui todos os guias e seus recursos. Indique a tarefa e o tópico desejado para que o agente leia apenas o material pertinente.

Para uma instância degradada, compare os limites do contêiner com os recursos do nó e os valores percebidos pela JVM. Para falhas durante uma implantação, correlacione os eventos de prontidão, drenagem e encerramento.

## Mapa de migração

| Pacote anterior                       | Guia local                                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `linux-for-jvm`                       | [Diagnóstico de Linux para JVM](../skills/jvm-platform/references/linux-for-jvm/guide.md)                          |
| `container-awareness`                 | [Limites de contêineres](../skills/jvm-platform/references/container-awareness/guide.md)                           |
| `cpu-cache-and-numa`                  | [Caches de CPU e NUMA](../skills/jvm-platform/references/cpu-cache-and-numa/guide.md)                              |
| `numa-and-cpu-affinity`               | [NUMA e afinidade de CPU](../skills/jvm-platform/references/numa-and-cpu-affinity/guide.md)                        |
| `tcp-tuning`                          | [Ajustes de TCP](../skills/jvm-platform/references/tcp-tuning/guide.md)                                            |
| `grpc-http2-service-mesh-performance` | [gRPC, HTTP/2 e malha de serviços](../skills/jvm-platform/references/grpc-http2-service-mesh-performance/guide.md) |
| `io-uring-and-zero-copy`              | [io_uring e zero-copy](../skills/jvm-platform/references/io-uring-and-zero-copy/guide.md)                          |
| `serialization-performance`           | [Desempenho da serialização](../skills/jvm-platform/references/serialization-performance/guide.md)                 |
| `kubernetes-service-lifecycle`        | [Ciclo de vida no Kubernetes](../skills/jvm-platform/references/kubernetes-service-lifecycle/guide.md)             |
| `sidecar-pattern`                     | [Padrão Sidecar](../skills/jvm-platform/references/sidecar-pattern/guide.md)                                       |
| `adapter-sidecar-pattern`             | [Sidecar adaptador](../skills/jvm-platform/references/adapter-sidecar-pattern/guide.md)                            |
| `ambassador-pattern`                  | [Padrão Ambassador](../skills/jvm-platform/references/ambassador-pattern/guide.md)                                 |

## Instalações existentes

1. Confira o agente e o escopo com `agent-skills list`. Preserve edições locais e a revisão do catálogo que permite reproduzir o lockfile anterior.
2. Substitua os pacotes da tabela por uma entrada `jvm-platform`. Os nomes descontinuados continuam pesquisáveis. Atualize as versões fixadas nos consumidores e nos scripts.
3. Confira a prévia com `agent-skills install jvm-platform@1.0.0 --project --agent codex --dry-run`. Para Claude Code use `--agent claude`. Para aplicar, mantenha o escopo escolhido e retire `--dry-run`.
4. Verifique os guias instalados e as versões em `skills.lock`. A instalação preserva os pacotes individuais anteriores. Remova apenas os obsoletos que já não tenham consumidores.
