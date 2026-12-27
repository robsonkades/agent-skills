# Runtime e plataforma JVM

A versão 2.0.0 de [jvm-platform](../skills/jvm-platform/SKILL.md) verifica se o artefato
consegue iniciar, carregar dependências, executar e encerrar no ambiente de destino.
Informe a versão e a distribuição da JVM implantada quando disponíveis. Para incidentes,
inclua o identificador do processo ou contêiner, o intervalo e a primeira falha registrada.
Remova segredos antes de compartilhar logs.

## Escolha do roteiro

| Decisão                                                                     | Roteiro                                                                                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Compatibilidade da versão, opções de inicialização e recursos experimentais | [Compatibilidade](../skills/jvm-platform/references/runtime-compatibility.md)               |
| Identidade de classes, JPMS, reflexão e descoberta de serviços              | [Classes e módulos](../skills/jvm-platform/references/classloading-jpms.md)                 |
| Bytecode, estado do compilador, cache de código e instrumentação            | [Bytecode e agentes](../skills/jvm-platform/references/bytecode-jit-agents.md)              |
| ABI, permissões e ciclo de vida de recursos JNI e FFM                       | [Integração nativa](../skills/jvm-platform/references/native-interop.md)                    |
| Limites efetivos, memória, CPU, sinais e encerramento                       | [Contêineres e SO](../skills/jvm-platform/references/containers-os.md)                      |
| Falhas fatais, OOME, Metaspace e encerramentos 137/143                      | [Diagnóstico](../skills/jvm-platform/references/runtime-diagnostics.md)                     |
| Imagem personalizada e presença de módulos e provedores                     | [Empacotamento com jlink](../skills/jvm-platform/references/packaging-jlink.md)             |
| Treinamento, uso de caches e metadados de alcance                           | [AppCDS, AOT e Native Image](../skills/jvm-platform/references/startup-aot-native-image.md) |

Combine os roteiros aplicáveis. Para a saída 137 de um pod, correlacione o diagnóstico
com os limites e o encerramento do contêiner. Se um provedor desaparecer após o `jlink`,
confira o grafo de módulos e execute a descoberta do serviço na imagem gerada.

Encaminhe medições e ajuste de GC a `java-performance`, análise interna do compilador a
`jvm-execution` e retenção de objetos a `jvm-memory-gc`. As sugestões são opcionais.

## Migração dos 12 tópicos da versão 1

Substitua links `references/<tópico>/guide.md` pelos destinos abaixo. Os três nomes
mantidos permitem pesquisar o escopo indicado. A versão 2 retira os demais tópicos da
instalação e das palavras-chave. Ela mantém apenas as restrições de execução relevantes,
como a afinidade efetiva de CPU e a liberação de memória nativa.

| Tópico anterior                       | Destino                                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| `linux-for-jvm`                       | [Diagnóstico do processo](../skills/jvm-platform/references/runtime-diagnostics.md) |
| `container-awareness`                 | [Limites e recursos](../skills/jvm-platform/references/containers-os.md)            |
| `kubernetes-service-lifecycle`        | [Sinais e encerramento](../skills/jvm-platform/references/containers-os.md)         |
| `cpu-cache-and-numa`                  | Retirado                                                                            |
| `numa-and-cpu-affinity`               | Retirado                                                                            |
| `tcp-tuning`                          | Retirado                                                                            |
| `grpc-http2-service-mesh-performance` | Retirado                                                                            |
| `io-uring-and-zero-copy`              | Retirado                                                                            |
| `serialization-performance`           | Retirado                                                                            |
| `sidecar-pattern`                     | Retirado                                                                            |
| `adapter-sidecar-pattern`             | Retirado                                                                            |
| `ambassador-pattern`                  | Retirado                                                                            |

Revise separadamente os consumidores de guias de rede, serialização e sidecars.
Não presuma que outra skill reproduz esses guias.

## Atualização

1. Confira `agent-skills list`, o escopo e o lockfile. Preserve edições locais e a revisão
   do catálogo necessária para reproduzir a instalação anterior.
2. Atualize versões fixadas e caminhos antigos. Confira a prévia com
   `agent-skills install jvm-platform@2.0.0 --project --agent codex --dry-run`.
   Use `--agent claude` para Claude Code. Se o projeto usa ambos, informe
   `--agent codex claude` na mesma chamada para registrar os dois no lockfile.
   Mantenha o escopo da instalação existente.
3. Aplique a versão explícita sem `--dry-run` quando os consumidores estiverem prontos.
   Verifique os oito roteiros instalados e, no projeto, a versão em `skills.lock`.
   Pacotes individuais antigos exigem remoção separada após a migração dos consumidores.
