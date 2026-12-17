# Contexto de continuidade — modernização de Agent Skills

Registro original de **2026-11-21**, atualizado em **2026-12-16**, no repositório
`C:\git\agent-skills`.
HEAD observado: `082d2f461c536014331a85182157c68f6d4b68e9`.
Ambiente da última verificação: Windows/PowerShell, Node v25.6.1 e npm 11.9.0.

**Consolidação das famílias A a E em 16/12/2026.** Os últimos 105 pacotes foram reunidos em
[jvm-memory-gc](jvm-memory-gc.md), [jvm-execution](jvm-execution.md),
[java-performance](java-performance.md), [java-concurrency](java-concurrency.md)
e [jvm-platform](jvm-platform.md). O [inventário](skills-evolution-inventory.md) registra as 15 skills
atuais e os mapas permitem localizar os 305 tópicos originais. As avaliações de capacidade
usam o guia de planejamento de capacidade em `java-performance`.

**Consolidação das famílias M, K e L em 16/12/2026.** Os 43 pacotes passaram a formar
[database-performance](database-performance.md), [java-testing-strategy](java-testing-strategy.md)
e [engineering-workflow](engineering-workflow.md). O catálogo passou de 155 para 115 skills.
Os casos do revisor mantêm seus identificadores e usam o guia de engenharia de skills no pacote de entrega.

**Consolidação das famílias J e F em 16/12/2026.** Os 56 pacotes de governança e
sistemas distribuídos passaram a formar [architecture-governance](architecture-governance.md) e
[distributed-systems](distributed-systems.md). Nessa etapa o catálogo passou a ter 155 skills. Os mapas de
migração preservam a ligação com os nomes usados nas revisões.

**Consolidação de GoF e Arquitetura de aplicações em 16/12/2026.** As famílias H e I
passaram de 49 pacotes para dois. Consulte os mapas de [GoF](gof-design-patterns.md)
e [Arquitetura de aplicações](enterprise-application-architecture.md) para localizar
os guias e relacioná-los às revisões anteriores. O catálogo passou a ter 209 skills nessa etapa.

**Consolidação de DDD e Spring Boot em 16/12/2026.** Os 19 pacotes das famílias O e N
agora são [java-ddd](java-ddd-skills.md) e [spring-boot](spring-boot.md). O inventário
passou a reunir 256 pacotes nessa etapa. Use as tabelas de migração para localizar os guias e comparar
as evidências históricas.

**Consolidação Java em 16/12/2026.** Após a etapa Spring, os 33 pacotes da família G
passaram a formar [uma skill com guias locais](java-language.md). O [inventário](skills-evolution-inventory.md)
passou a ter 273 pacotes nessa etapa. Os relatórios de revisão abaixo registram os nomes e versões anteriores.
Para retomar a rodada, conciliar o inventário com o mapa de migração antes de gerar
novos pareceres. Os diretórios originais, incluindo evidências locais, estão preservados
em `.tmp/java-family-1216/prior/skills/`.

**Etapa Spring em 16/12/2026.** A pedido do usuário, a revisão com implementação ficou
restrita à família Spring Boot. O recorte inclui as sete skills `spring-boot*`,
as dependências de segurança e transações e a especialista em clientes HTTP.
O [acompanhamento](skill-review-implementation-2026-11-30.md) distingue a revisão
anterior de `spring-boot` das nove retomadas nesta etapa. As demais revisões ficam
pausadas. O [escopo de novembro](skill-review-authorization-2026-11-30.md)
documenta a autorização para as correções e as restrições de publicação.

### Pré-requisito concluído: método de revisão

`skill-engineering` foi atualizada de **1.0.5 para 1.1.0**, com referência dedicada
à revisão nas dez dimensões, pesquisa de implementações, padrões classificados,
prioridades e critérios de aceitação. O prompt, a definição de `skill-reviewer`,
o fluxo de coordenação e `AGENTS.md` foram alinhados. O fluxo e a definição do
revisor deixaram de ser ignorados pelo Git; `.codex/config.toml` permanece local
e inalterado. A revisão independente corrigiu a cobertura de pacotes sem
entrypoint e a separação entre entradas do executor e critérios do avaliador.

Validação desta etapa: `npm run registry:build` e **`npm run verify` passaram**,
com 305 pacotes sem erros/avisos e 584 testes aprovados, sem falhas ou skips.
Também passaram análise sintática TOML, 60 links locais e cinco referências
roteadas. Foram preservados os 1.607 arquivos das outras skills. O índice integra
esta mudança e as 17 alterações de skills preexistentes, sem atribuí-las a esta etapa.
Evidências locais: `.tmp/framework-alignment-2026-11-30/`.

O ajuste solicitado está concluído. A rodada de revisão com implementação está
em andamento: 305 pacotes, baseline de 1.614 arquivos distribuídos e 18 skills
com mudanças anteriores preservadas. O estado inicial, atribuições, evidências
por skill e consolidação estão em `.tmp/catalog-implementation-2026-11-30/`.
O método 1.1.0 permanece congelado durante a rodada e será avaliado por último.
O coordenador só regenera o índice e executa `npm run verify` após todos os
escritores pararem. Nenhuma avaliação comportamental nova foi executada até este
registro; os pareceres históricos abaixo conservam suas limitações.

Os dez documentos foram o entregável da pesquisa. A revisão inicial registrou 305 avaliações
e 305 planos no HEAD `082d2f46`; preservá-los com proveniência e atualizar os casos
afetados por mudanças anteriores, sem inventar uma nova revisão ou execução para
arquivos apenas inventariados. A retomada preserva 1.613 arquivos de skills,
incluindo alterações preexistentes em 17 pacotes. Dois ajustes pontuais de
referências iniciados nesta retomada foram desfeitos após o esclarecimento; todos
os hashes voltaram ao baseline. O [acompanhamento](skill-review-pilot-2026-11-30.md)
separa avaliação, proposta e implementação histórica. Os checkpoints seguintes
são históricos e não autorizam novas alterações.

### Fechamento desta retomada de pesquisa

Os dez documentos foram consolidados: 305 avaliações e planos, 20 referências
externas e 20 padrões. Há 33 reavaliações atuais, incluindo as 17 skills com
alterações preexistentes; 272 pareceres originais conservam o baseline de fontes
inalteradas. Os 81 arquivos externos citados por commit foram recuperados sem
execução. Evidência local: `.tmp/review-resume-2026-11-30/` e handoffs ignorados
das skills; as conclusões úteis estão publicadas nos documentos 04 e 08.

`npm run verify` passou por build, boundaries, lint, formatação e validação de
305 pacotes sem problemas, mas **falhou na atualização do índice**, já defasado
pelas mudanças anteriores. O índice não foi regenerado. Executados separadamente:
`npm run check:versions` passou e `npm run test:only` aprovou **584 testes em
73 suites**, sem falhas, skips ou cancelamentos. Não confundir esses resultados
com sucesso do comando agregado. Hashes dos 1.613 arquivos preservados e links
dos documentos conferidos. Não houve novas avaliações comportamentais.

Esse fechamento descreve a etapa de pesquisa. A instrução posterior autoriza edição
e integração das mudanças no método; não autoriza por si só evolução adicional F05,
commit, publicação ou execução de avaliações pagas.

## Pedido e limites

O pedido original foi pesquisar o ecossistema, auditar todas as skills e produzir dez
documentos com padrões, lacunas, arquitetura, planos individuais e avaliação mensurável.
O usuário determinou preservar as skills existentes e não começar uma refatoração durante
a investigação. A conversa posteriormente registrou a conclusão das mudanças de
infraestrutura G04 e G01; as retomadas concluíram G02 e G03, conforme descrito abaixo.
Este arquivo registra o estado encontrado;
não amplia o escopo nem autoriza automaticamente as próximas implementações.

Na retomada, o usuário pediu **“continue a revisao”** e confirmou este arquivo como ponto
de continuidade. O trabalho avançou no próximo item registrado, G02/F02, sem iniciar
mudanças individuais nas skills. O pedido seguinte, **“continue”**, avançou em G03/F03,
agora concluído no escopo de diagnósticos, preservação dos campos já suportados e matriz
de capacidades. Novo pedido **“continue”** iniciou G05/F05: contratos, preparo de entradas
e avaliação offline de artefatos foram implementados. A continuação adicionou execução de
processos em contêiner, instalação temporária, sondagens de isolamento e registro de revisão
semântica. A retomada seguinte congelou também o fechamento das dependências obrigatórias.
Uma continuação adicionou interpretação explícita de journals do Codex 0.172.0, com
resultados de ferramentas e totais cumulativos de tokens, sem executar cliente/modelo.
A ponte stdio controlada pelo supervisor adicionou captura duplex
e interrupção no limiar de tokens reportado. Uma continuação resolveu o bloqueio de swap
na sessão ativa, completou a calibração sintética nos dois layouts e corrigiu a propriedade
do estado temporário do cliente. Codex 0.172.0 real iniciou em contêiner; a descoberta
isolada retornou zero ou nove skills conforme a condição. O turno sem provedor expirou,
sem resposta de modelo. Uma retomada reproduziu a falha de criação de namespace
do sandbox nativo e acrescentou qualificação obrigatória antes da tarefa, sem modelo ou
prompt. Naquele checkpoint, as duas condições reais pararam como `unavailable` / `not-executed`, com
limpeza confirmada. Uma continuação identificou o bloqueio suficiente no perfil
seccomp do daemon e descartou Landlock pela recusa explícita do cliente. O novo comando
`evals qualify` permite verificar o ambiente com `model: null`, sem iniciar tarefa nem
produzir observação de modelo. A retomada mais recente qualificou o comando nativo real
nas duas condições com o perfil explícito `nested-userns-v1`, mantendo a falha do perfil
padrão como controle. Esse perfil por contêiner amplia a exposição de syscalls do kernel;
as proteções de mounts, recursos e dados externos passaram nas sondagens adversariais.
**F05 permanece aberto** para execução completa com modelo,
política de provedor, limites restantes e calibração semântica. Não houve ensaio
comportamental completo nem chamada paga.

Não houve commit, publicação ou instalação nos agentes reais. Instalações de teste usaram
raízes temporárias. A sondagem nativa do Codex revelou uma limitação de isolamento de
leitura, registrada em G03 abaixo. A exclusão de `dir.json` já existia e deve ser preservada.
Até o checkpoint de infraestrutura descrito acima, nenhum arquivo de skill ou
entrada do registry havia sido alterado. A revisão de conteúdo autorizada depois
desse checkpoint tem seu acompanhamento separado.

## Entregáveis da investigação

Os dez documentos estão em [skill-modernization/](skill-modernization/):

1. [Metodologia](skill-modernization/01-research-methodology.md).
2. [Análise das referências externas](skill-modernization/02-reference-skills-analysis.md).
3. [Catálogo de padrões](skill-modernization/03-engineering-pattern-catalog.md).
4. [Auditoria completa do repositório](skill-modernization/04-current-repository-audit.md).
5. [Análise de lacunas](skill-modernization/05-gap-analysis.md).
6. [Arquitetura proposta](skill-modernization/06-target-architecture.md).
7. [Roadmap e checkpoints](skill-modernization/07-modernization-roadmap.md).
8. [Planos individuais](skill-modernization/08-skill-by-skill-plans.md).
9. [Framework de avaliação](skill-modernization/09-evaluation-framework.md).
10. [Resumo executivo](skill-modernization/10-executive-summary.md).

Cobertura conferida: **305 skills**, 305 avaliações, 305 planos individuais,
**20 referências externas**, 20 padrões e 13 lacunas transversais. A árvore física
original continha 1.609 arquivos versionados/distribuídos e 7.255 artefatos ignorados.
As revisões foram delegadas e consolidadas; não há revisão ou escrita de agente pendente
na conclusão registrada.

Os documentos distinguem evidência estática, resultados históricos e experimentos propostos.
Não foram executados novos benchmarks comportamentais de agentes nem medições de economia
de tokens. Os registros históricos de 40 execuções em dez skills, com 17 pares pontuáveis,
têm limitações explicitadas no framework; não provam ganhos das mudanças atuais.

## G04 concluído — relatórios de auditoria

[build-audit-reports.mjs](../scripts/build-audit-reports.mjs) deixou de gerar pontuações
sintéticas de qualidade, ganhos inferidos e conclusões técnicas sem avaliação executada.
Agora apresenta observações de código e estado comportamental não medido.

- Mantém `SKILL-SCORES.md` para substituir relatórios antigos quando regenerado.
- Usa o HEAD resolvido e inclui diferenças staged e unstaged.
- Distingue mudanças binárias, arquivos não rastreados e linhas de texto rastreadas.
- Exclui artefatos ignorados e identifica skills sem categoria, sem inventar taxonomia.
- Quatro novos testes de integração passaram; a mesma suíte falhou pelos motivos esperados
  contra o gerador anterior, em repositórios temporários isolados.
- Uma execução isolada produziu relatórios para 305 skills, 1.609 arquivos de código e
  47 skills sem categoria. Não gerou esses relatórios no diretório de trabalho.

O checkpoint G04 passou `npm run verify` com **397 testes**. Este número é histórico;
G01 passou com 413 e o resultado mais recente, após G02, é 433.

## G01 concluído — validação completa do catálogo

Novo comando: `npm run catalog:check`, após `npm run build`. Para uma fixture isolada:
`npm run catalog:check -- <diretorio-do-catalogo>`.

- [catalog-validation.mjs](../scripts/catalog-validation.mjs) compõe o loader estrito,
  o validador completo existente e os adapters registrados; preserva todos os diagnósticos.
- [validate-catalog.mjs](../scripts/validate-catalog.mjs) expõe o comando sem gerar índice.
- [container.ts](../packages/cli/src/container.ts) oferece `createValidationContext()`
  apenas com filesystem e catálogo de adapters. Não carrega configuração do usuário nem
  detecta agentes instalados.
- `validateDirectory` passou a aceitar `Pick<ApplicationContext, 'fs' | 'agents'>`,
  preservando os callers existentes e sem criar novos ports.
- [build-registry-index.mjs](../scripts/build-registry-index.mjs) usa o mesmo gate antes
  de gerar ou verificar o índice. O CI já o alcança por `registry:check`; não foi criado
  um passo duplicado de validação.
- Cada diretório imediato é verificado, mesmo incompleto. Falhas individuais não ocultam
  os demais pacotes. Catálogo vazio e entradas de pacote que são links são rejeitados.
- Avisos continuam não fatais. Falhas agregadas priorizam segurança (5), infraestrutura
  (1) e validação (3); invocação inválida retorna 2. Restrições adicionais do registry,
  incluindo divergência de descrição, continuam valendo.

Dezesseis novos testes em [validate-catalog.test.mjs](../scripts/validate-catalog.test.mjs)
e os dez testes anteriores do registry passaram. Cobrem os dois adapters, agregação,
warnings, travessia de caminhos, links/junctions, isolamento da configuração, não execução
de workflows e preservação do índice nos modos geração e `--check`.

Uma comparação isolada confirmou a regressão corrigida: o builder de HEAD aceitava uma
fixture com chave desconhecida no manifest e nome ausente no entrypoint, sobrescrevendo
um índice sentinela. O builder novo reportou os dois problemas, saiu com 3 e preservou
o índice. As dependências compiladas e a fixture eram as mesmas.

## Validações do checkpoint G01 — histórico

- `npm run verify`: build, boundaries dos sete pacotes, lint, formatação, validação completa
  do catálogo, registry, versões e **413 testes em 70 suítes**, zero falhas e zero skips.
- Catálogo real: **305 pacotes, zero erros e zero avisos**; registry atualizado sem alteração.
- Comparação SHA-256: os **1.609 arquivos originais das skills permanecem iguais**.
- Conferência documental: dez documentos, cobertura individual completa, IDs únicos e
  links locais/âncoras válidos. `git diff --check` passou.
- Após o verify, as alterações nos checkpoints foram apenas documentais e receberam
  checagem focada de formatação e links. Não se repetiu a suíte integral para esse texto.
- Outros sistemas operacionais, versões de Node e execuções comportamentais Claude/Codex
  não foram validados por esta execução.

## G02 concluído — baseline independente de versões

[check-version-bumps.mjs](../scripts/check-version-bumps.mjs) passou a aceitar
`--base-ref <ref>` ou `--base-registry <arquivo>`, identificando o commit resolvido ou o
hash do arquivo. O uso local padrão continua comparando com HEAD para alterações ainda
não commitadas. Baseline ausente, vazia, inválida, sem integridade ou com duplicidades
agora causa falha; o sucesso com “skipped” foi removido.

Com `GITHUB_ACTIONS=true`, o mesmo comando seleciona automaticamente:

- Em PRs, `pull_request.base.sha` do evento.
- Em pushes de branch, `before`, cobrindo todos os commits do push.
- Em pushes de tag e execuções manuais, a tag de release anterior encontrada a partir
  de `HEAD^`, seguindo somente o primeiro pai. Tags do próprio candidato e de branches
  laterais mescladas ficam fora dessa seleção.

[CI](../.github/workflows/ci.yml) passou a executar o check explicitamente;
[release](../.github/workflows/release.yml) o executa por `npm run verify`. Os dois
checkouts relevantes usam histórico e tags completos. A
[política documentada](../CONTRIBUTING.md#version-check-baselines) explica overrides,
clones rasos, referências indisponíveis, primeira branch/release e as limitações da
baseline. O comando não busca dados remotos nem carrega configuração dos agentes.

Evidências desta retomada:

- **20 testes novos** em
  [check-version-bumps.test.mjs](../scripts/check-version-bumps.test.mjs), executados em
  repositórios temporários com configuração Git e raízes de agentes isoladas. A fixture
  de alteração sem bump com índice regenerado e commitado passava no checker antigo e
  agora falha contra a base independente. Bumps válidos e novos pacotes passam.
- Cobertura de PRs, pushes com vários commits, tags anotadas/leves e aliases, branches
  laterais, workflows manuais, SHAs ausentes/zerados/autorreferentes, baselines explícitas,
  índices incompletos/malformados, clone raso real e junction no Windows. O caso de link
  devolveu 5; erro de validação do pacote devolveu 3.
- `npm run verify` passou com **433 testes em 70 suítes**, zero falhas e zero skips,
  incluindo build, boundaries, lint, formatação, catálogo, registry e versões.
- Catálogo: **305 pacotes, zero erros e zero avisos**. Comparação com HEAD: 305 pares de
  nome/versão conferidos. Comparação com `v1.13.0`: 172 pares conferidos e 133 ausentes
  daquela baseline, contados separadamente. A baseline é um snapshot, não um histórico
  completo de todas as versões já publicadas.
- Os YAMLs dos workflows foram analisados localmente. GitHub Actions hospedado,
  Linux/macOS, outras versões de Node e avaliações comportamentais não foram executados.
- Diff vazio em `skills/` e `registry/`, sem novos arquivos nesses diretórios. Os 1.609
  arquivos de skills rastreados foram preservados. Após o verify, somente os checkpoints
  documentais mudaram, com checagem focada de formatação e links.

## G03 concluído — diagnóstico de perda na projeção

Os adapters agora diagnosticam campos que a instalação descartaria. O contrato de
projeção existente foi preservado: nenhuma política nativa nova foi habilitada e
`agentOverrides` continua limitado à apresentação. A
[matriz de capacidades](agent-capability-matrix.md) registra campos, destinos, severidades,
versões observadas, fontes oficiais e limites de evidência.

- Claude: campos de execução ou desconhecidos fora do conjunto projetado geram erro;
  omissões de `metadata` e de texto descritivo `compatibility` geram aviso. Skills,
  comandos e workflows mantêm seus destinos e projeções anteriores.
- Codex: campos de frontmatter não projetados geram erro; o sidecar autoral passa por
  análise antes de ser regenerado. `policy`, `dependencies`, campos de interface fora
  do contrato, YAML inválido, chaves duplicadas, tags desconhecidas, expansão excessiva
  de aliases e grafias que colidem por capitalização são rejeitados. Apresentação autoral
  substituída gera aviso e orientação para usar o manifest.
- Os diagnósticos usam `AgentAdapter.validate` e `IssueCollector`. O erro público de
  instalação continua `ASK_INVALID_PACKAGE`, com saída 3. A validação considera todos
  os adapters compatíveis declarados; `--agent` não reduz essa declaração. `--force`
  não ignora esses erros.

Evidências desta retomada:

- **22 testes novos**: dez no adapter Codex, cinco no Claude e sete de instalação real
  pelo CLI em diretórios temporários. Inspecionam documentos finais, preservação de
  valores `false`, comandos, apresentação e ícones, avisos e erros, além da integridade
  dos arquivos e recibos de ambos os agentes após uma reinstalação recusada.
- Dois testes existentes do catálogo passaram a exigir também os novos diagnósticos;
  suas asserções anteriores continuam presentes. Fixtures adversariais exercitam YAML,
  metadados de política e colisão de nomes no Windows.
- `npm run verify` passou com **455 testes em 73 suítes**, zero falhas e zero skips,
  incluindo build, boundaries, lint, formatação, catálogo, registry e versões.
- O catálogo passou com **305 pacotes, zero erros e zero avisos**. Todos os entrypoints
  atuais têm apenas `name` e `description`; nenhum pacote distribui `agents/openai.yaml`.
  Não se alegou perda de uma política já existente no catálogo.
- Codex **0.172.0** reconheceu via app-server `skills/list` uma fixture instalada pelo
  CLI em `CODEX_HOME/skills` temporário, expondo resumo do frontmatter, nome de exibição,
  resumo e prompt da interface gerada. O schema do protocolo veio do mesmo binário.
  Claude Code **2.1.261** teve versão e help conferidos; não foi executada avaliação
  comportamental nem chamada de modelo em qualquer agente.
- **Limite da sondagem nativa:** o Codex também listou skills da `.agents/skills` real
  do usuário no Windows, apesar dos overrides de home/configuração. O processo foi
  encerrado após a listagem. A evidência confirma a leitura da fixture temporária, mas
  não demonstra descoberta hermética. Antes de executar atores, verificar isolamento
  do host além de variáveis de ambiente. Os testes do repositório não iniciam os agentes
  nativos e continuam usando o helper isolado do CLI.
- Diff vazio em `skills/` e `registry/`, sem arquivos novos nesses diretórios; **1.609
  arquivos de skills** preservados. Sem mudança de caminhos padrão, ports, schemas ou
  códigos públicos. Enforcement nativo, versões mínimas, outros sistemas operacionais
  e métricas de eficácia continuam sem validação por este checkpoint.

Após o verify, somente os checkpoints documentais foram atualizados, com checagem
focada de formatação e links. O trabalho fecha G03/F03 no escopo de diagnósticos;
suporte futuro a capacidades nativas exige uma decisão própria.

## F05 iniciado — casos e avaliação offline de artefatos

O [workflow de avaliação](../evals/README.md) documenta os novos comandos
`npm run evals:check` e `npm run evals -- check|prepare|assess ...`.
O código fica em [scripts/evaluation/](../scripts/evaluation/), fora dos sete pacotes
publicados. Reutiliza path safety do core e o contexto de validação sem configuração
dos agentes; não executa arquivos de fixtures nem inicia agentes nativos.

Entregue neste checkpoint:

- Schemas JSON v1 para casos, critérios, preparação, observações externas e resultados.
  Ajv **6.15.0**, já presente via ESLint, foi fixado como dependência direta de
  desenvolvimento, sem atualização de sua versão ou de pacotes runtime.
- Dois pedidos históricos de `capacity-planning`, IDs **201 e 202**, viraram casos de
  regressão: CPU Resource e ContainerResource no Kubernetes 1.30. Texto e hashes de
  origem foram preservados com normalização de quebras de linha; um contrato de saída
  foi adicionado separadamente. Respostas e notas anteriores não foram importadas.
- Os critérios foram conferidos contra documentação primária, fixada no commit
  `c28dcd8393562ddc6adf89b920ad3c396166a31b` de `kubernetes/website`, com hash do arquivo
  registrado nos critérios. São casos conhecidos, não holdouts.
- `prepare` cria diretório temporário novo por tentativa. Copia somente pedido, fixtures
  declaradas e, quando aplicável, arquivos declarados de uma skill validada. Critérios
  ficam fora de `actor/`. Registra condição, tentativa, versão, hashes de entradas e
  critérios, Node e fingerprint da implementação. Isso é um snapshot de fonte, não
  instalação nativa ou comprovação de descoberta.
- `assess` verifica que entradas e critérios não mudaram, avalia artefatos sem executar
  código e preserva bytes importados, hashes e cada nova avaliação em diretório próprio.
  Valores desconhecidos continuam nulos. Evidência importada é marcada
  `unverified-import`; `artifact-pass` não significa sucesso comportamental.
- Os dois casos possuem critérios semânticos obrigatórios. Números corretos não os
  aprovam automaticamente. Sem observação de execução, o estado é `not-executed`;
  contradições, falta de rastreamento independente e evidência de isolamento insuficiente
  invalidam a observação. O CLI rejeita comandos de execução nativa.

Validação executada:

- **26 testes novos** passaram, incluindo alternativas válidas, troca indevida de escopo
  das métricas, falsas alegações de sucesso, campos ausentes, orçamento de tokens,
  snapshots alterados, arquivos não declarados, vazamento de critérios, traversal,
  colisões de nomes, junctions, hardlinks e arquivos grandes. Fixtures hostis permaneceram
  dados; testes CLI usaram home/configuração temporários e `PATH` sem agentes.
- `npm run verify` passou com **481 testes em 73 suítes**, zero falhas e zero skips,
  incluindo build, boundaries, lint, formatação, catálogo, registry e versões.
- Os dois casos passam por `evals:check`, também exercitado pela suíte raiz. O catálogo
  continua com **305 pacotes, zero erros e zero avisos**. Nenhuma skill ou entrada do
  registry foi alterada; os **1.609 arquivos de skills** continuam preservados.
- Um smoke pelo CLI real preparou condições `no-skill` e `current` com raízes isoladas.
  A primeira continha dois arquivos de ator e nenhuma skill; a segunda, nove arquivos,
  incluindo `capacity-planning` **1.3.6**. Avaliar artefatos vazios devolveu saída 1 e
  `not-executed` nos dois casos. Nenhuma dessas operações foi um ensaio de agente.

**Limites que mantêm F05/G05 e G11 abertos:** o Docker client **29.9.3-rd** foi encontrado,
mas `docker version` e a listagem de imagens falharam ao conectar ao pipe
`docker_engine`; nenhum daemon foi iniciado ou imagem baixada. Ainda falta implementar
o executor nativo e comprovar a inacessibilidade de critérios, outras condições e homes
reais. Separação de diretórios não resolve o problema de leitura observado em G03.
Também faltam captura independente de eventos/ativação/uso, supervisão de execução e
revisão semântica. A ferramenta entregue é preparadora e avaliadora offline, não um
benchmark completo ou um sandbox. F05 não está concluído apenas porque os testes passaram.

Após o verify, somente os checkpoints documentais foram atualizados, recebendo checagem
focada de formatação e links. O próximo trabalho permanece na parte restante de F05.

## F05 continuado — execução isolada bloqueada pelo limite de swap

Os comandos `execute RUN_DIR RUNTIME_FILE` e `review ASSESSMENT_DIR REVIEW_FILE` foram
adicionados ao [workflow](../evals/README.md), com schemas estritos de runtime e revisão.
O executor usa imagem Linux local fixada por ID, sem pull automático, credenciais ou
fallback no host. A configuração do Docker é inspecionada antes da partida; sondagens
conferem cgroups, UID/capabilities, seccomp, rede, mounts somente leitura e acesso negado.
O supervisor e o ator usam UIDs distintos. Prazo, saída e exportação são limitados; apenas
contêineres com identidade e ownership conferidos são removidos. `attempt.json` preserva
o nome antes da criação para recuperação após interrupção do host.

`createEvaluationContext()` no composition root fornece o `AtomicInstaller` sem carregar
configuração pessoal. A instalação ocorre apenas em diretório temporário. A localização
nativa vem do adapter. O snapshot atual contém somente a skill alvo: calibrações registram
dependências obrigatórias omitidas; `offline-client` rejeita essa instalação incompleta.
`capacity-planning` depende de `universal-scalability-law` e `queueing-models`, ainda não
congeladas no preparo. Não chamar a calibração de instalação nativa completa.

O registro semântico exige identidade declarada do revisor, hashes do resultado/artefatos/
critérios, justificativa e citações exatas. Cria avaliação nova e preserva a anterior.
Recalcula critérios objetivos e mantém estados `invalid` e `not-executed`. Correspondência
de citações não autentica o revisor nem comprova que seu julgamento é correto. Os imports
continuam `unverified-import`; aprovar artefatos não aprova um ensaio comportamental.

Evidência real desta continuação, em **2026-11-29**:

- O Rancher Desktop já instalado foi iniciado, sem alterar configurações. Docker client
  **29.9.3-rd** alcançou Engine Linux **29.9.2**. Kubernetes permaneceu desativado.
- A imagem oficial `node:22.21.1-bookworm-slim` foi baixada: ID local
  `sha256:8c3a0351e2535c75b4f15dcdd918612e419e829306291a93ddce97f4746581bd`, digest de
  repositório `sha256:25b3eb23a00590b7499f2a2ce939322727fcce1b15fdd69754fcd09536a3ae2c`.
- O probe final com alvo `capacity-planning` **1.3.6**, instalado via `AtomicInstaller`
  em raiz temporária, passou **28 de 29 verificações**, incluindo leitura do entrypoint
  e conferência do hash pelo UID do ator. Critérios, canárias externas e
  caminhos do home do Windows estavam inacessíveis; entradas e supervisor eram somente
  leitura. A única falha foi `cgroup:memory.swap.max`, cujo valor efetivo era `max`.
- O daemon relatou `No swap limit support`; o contêiner confirmou o limite ausente apesar
  de `--memory-swap=512m`. Nenhum ator foi iniciado. A limpeza retornou 0, e `assess`
  produziu `not-executed`. O runtime não foi flexibilizado para conseguir um resultado verde.
- A calibração explícita de seis cenários em `scripts/calibrate-evaluation.mjs` parou no
  primeiro cenário. Portanto **não passou** e não validou em contêiner os caminhos posteriores
  de execução, expiração, órfãos e exportação. Testes determinísticos exercitam o contrato,
  falhas do transporte, limites do capturador e integridade das revisões; não substituem isso.

`npm run verify` passou com **499 testes em 73 suítes**, zero falhas e zero skips, incluindo
build, boundaries, lint, formatação, catálogo, registry e versões. Foram adicionados
**18 testes determinísticos**. O catálogo continua com **305 pacotes, zero erros e zero
avisos**. Após o verify, somente checkpoints documentais foram ajustados, com checagens
focadas de formatação e links. Não interpretar esse resultado como aprovação da calibração
completa do contêiner ou de um ensaio nativo.

Nenhuma configuração real de agente, skill ou entrada do registry foi alterada. Não houve
commit, publicação, cliente nativo, chamada de modelo ou piloto. O Rancher iniciado e a
imagem baixada permanecem disponíveis; os contêineres criados pelos probes foram removidos.

## F05 continuado — dependências obrigatórias congeladas

O preparo agora captura o alvo e suas dependências obrigatórias transitivas, reutilizando
o `Resolver` de produção via `createEvaluationResolver()` no composition root. O novo módulo
[packages.mjs](../scripts/evaluation/packages.mjs) implementa captura e verificação; não
duplica resolução de versões ou path safety. O catálogo padrão é `skills/`; a opção
`--dependency-dir` aceita um catálogo local explícito. Cada diretório fornece uma versão.
Não há consulta a registries remotos, configuração pessoal ou catálogo alternativo.

O campo aditivo `packageClosure` em `run` v1 registra a política `required-only`, identidades,
versões, hashes e ordem de instalação. O alvo explícito prevalece sobre homônimos no catálogo.
Dependências opcionais e sugestões ficam fora do grafo por política declarada, com manifests
originais preservados. `no-skill` registra fechamento vazio e rejeita opções de origem.
Há limites de 64 pacotes, 512 arquivos de ator, 1 MiB por arquivo e 8 MiB no total.

O executor e o avaliador revalidam o grafo congelado: identidade, arquivos declarados,
hashes, faixas de versões, membros e ordem. Eles não reabrem o catálogo de origem. O executor
confere a compatibilidade de **todos** os pacotes antes de instalar e chama `AtomicInstaller`
em ordem de dependência. Registra todos os receipts e `requiredBy`. Casos legados sem
`packageClosure` continuam avaliáveis, mas precisam de novo preparo antes de executar;
a antiga exceção de calibração com dependências omitidas foi removida.

O novo smoke real capturou **nove pacotes, 42 arquivos de pacote e 44 arquivos de ator**:
`metrics-and-cardinality` 1.3.6, `latency-statistics` 1.4.7, `littles-law-and-queueing` 1.5.6,
`coordinated-omission` 1.3.6, `load-testing` 1.4.4, `load-testing-advanced` 1.3.4,
`universal-scalability-law` 1.2.5, `queueing-models` 1.3.5 e `capacity-planning` 1.3.6.
Os nove foram instalados em raiz temporária a partir dos snapshots. O probe passou
**36 de 37 verificações**, incluindo leitura/hash dos nove entrypoints. A falha continua
exclusivamente em `memory.swap.max=max`. Nenhum ator foi iniciado; limpeza retornou 0 e
o assessment ficou `not-executed`. O runtime não teve configurações modificadas.

Os testes focados incluem instalação após remover o catálogo vivo, dependências transitivas
compartilhadas, alteração de versão entre preparos, conflitos, ciclos, pacote ausente ou de
identidade/tipo incompatível, junctions/hardlinks, limites agregados, snapshots com hashes
recalculados mas grafo inválido, política de opcionais, compatibilidade de todos os pacotes,
legados e códigos de saída do CLI. `npm run verify` passou com **516 testes em 73 suites**,
sem falhas ou testes ignorados, incluindo 17 testes novos do fechamento de dependências.
Build, boundaries, lint, formatação, registry e versões passaram; o catálogo permanece
com 305 pacotes e zero erros/avisos. As edições finais deste checkpoint receberam
verificações focadas de formatação e links locais.

Nenhuma skill, entrada do registry ou configuração real de agente foi alterada. Não houve
commit, publicação, chamada de modelo ou ensaio comportamental. O fechamento requerido
está implementado; ele não conclui F05 nem qualifica sozinho a execução nativa.

## F05 continuado — interpretação de telemetria nativa

O adapter Codex agora possui [evaluation-trace.ts](../packages/adapter-codex/src/evaluation-trace.ts),
uma projeção pura do protocolo app-server v2 **0.172.0**. O composition root registra o par
adapter/formato/versão; o port de instalação não mudou. O módulo
[telemetry.mjs](../scripts/evaluation/telemetry.mjs) integra essa leitura ao executor, à
reavaliação de artefatos e ao comando offline `evals trace RUNTIME_FILE JOURNAL_FILE`.
Nenhum desses caminhos detecta ou inicia um cliente nativo no host.

A opção aditiva `runtime.telemetry.format = codex-app-server-v2-journal` exige cliente
`codex-cli 0.172.0`, adapter `codex`, propósito `offline-client` e modelo explícito. O journal
usa envelopes `direction`/`message`, preservando mensagens nos dois sentidos do protocolo.
**Não é stdout simples de app-server nem `codex exec --json`**. A ponte confiável que dirige
o cliente e produz esse journal ainda não foi implementada.

O parser correlaciona thread efêmera nova, modelo configurado, IDs de requisição/resposta,
turnos e itens. Retém status de comandos/MCP/alterações de arquivo e referência à linha
original; texto do ator e resultados embutidos não viram eventos. Um comando que falhou
continua com seu exit code mesmo quando a mensagem diz que passou. Tipos de execução
não suportados, incluindo delegação, impedem alegação de cobertura completa.

Uso cumulativo substitui totais anteriores; updates repetidos e cache não são somados
novamente. Contadores negativos, inseguros, inconsistentes ou regressivos são rejeitados.
Uso ausente fica `null`. O executor preserva captura/hash/resumo e não conserva status
`completed` se a interpretação falha. O avaliador relê o journal e reconfere hash, versão,
modelo e uso. Os limites de tokens são verificados **depois da captura**; não são limites
de consumo impostos durante a execução. `clientTurns` mede turnos da API, não pedidos
internos ao modelo, e não comprova cumprimento de `maxTurns`.

Descoberta/seleção/execução da skill continuam desconhecidas, assim como autenticação da
origem do journal. A evidência mantém `unverified-import`. Modelo configurado não é
atestado do provedor sobre o modelo que efetivamente respondeu.

As **11 mensagens** da fixture sintética foram validadas com Ajv 6.15.0 contra nove schemas
gerados pelo binário 0.172.0 durante G03. Os hashes dos schemas estão na
[proveniência da fixture](../packages/adapter-codex/test/fixtures/README.md). Ela não contém
respostas históricas nem saída de modelo real. Testes cobrem replay, mistura de sessões,
mudança de modelo, resultados contraditórios, ausência/regressão de uso, hashes alterados,
versões não suportadas, captura truncada, links e limites; incluem executor e CLI isolados.
`npm run verify` passou com **538 testes em 73 suites**, zero falhas, cancelamentos ou
testes ignorados, incluindo 22 testes novos de interpretação/integração. Build, boundaries,
lint, formatação, registry e versões passaram; o catálogo segue com 305 pacotes e zero
erros/avisos. As edições finais do checkpoint receberam checks focados de formatação e links.

Um smoke isolado do comando `trace`, com PATH vazio e homes/configurações temporários,
preservou a fixture, registrou 100 tokens de entrada, 20 de saída e 40 de cache, sem somar
cache novamente, e reteve o comando com exit code 2 apesar da mensagem contraditória.
São valores **sintéticos da fixture**, não consumo medido de modelo; o resultado manteve
`unverified-import`. O comando não tentou executar os caminhos `/not-run` do runtime.

O Docker Engine 29.9.2 segue com `SwapLimit=false`, no único contexto disponível. Não houve
mudança de configuração do runtime, novo ensaio de ator/modelo, instalação global, commit
ou alteração de skill/registry. F05/G05 e G11 permanecem abertos.

## F05 continuado — ponte nativa controlada pelo supervisor

A opção aditiva `nativeBridge: true` seleciona a ponte registrada para o mesmo adapter,
formato e versão 0.172.0 da interpretação. O novo
[evaluation-session.ts](../packages/adapter-codex/src/evaluation-session.ts) contém apenas
controle puro de protocolo e validação do comando; o composition root registra seu módulo
compilado autocontido, montado somente para leitura. O transporte genérico
[bridge.mjs](../scripts/evaluation/bridge.mjs) roda dentro do supervisor existente.
O port de instalação não mudou e não há fallback nativo no host.

O executor exige o mesmo executável para `--version` e `app-server --listen stdio://`, sem
flags extras ou wrappers. Depois dos probes de isolamento e versão, o supervisor inicia
o cliente sem privilégios, envia initialize/initialized, cria thread efêmera nova e envia
um único turno de API. Confere home Linux, versão, modelo, identidades e política reportada.
Solicita aprovação `never`, revisão pelo usuário, workspace write em `/work` e `/output`,
sem rede e tratamento explícito de OAuth. Qualquer pedido do servidor por aprovação,
credencial, ferramenta ou entrada humana interrompe a sessão, sem chamar ferramenta do host.

O supervisor produz o journal nos dois sentidos; texto da tarefa permanece string JSON.
Preserva também os bytes originais do servidor em `harness/native-server-stdout.bin`, mesmo
quando UTF-8/JSON são inválidos. Journal, bytes recebidos e stderr somam no máximo 256 KiB;
linhas de entrada têm limite de 128 KiB e há no máximo 4.096 registros. A captura fecha stdin
após conclusão, coleta mensagens finais e dá até um segundo para saída. Timeout, saída
não zero, EOF precoce, protocolo inválido e travamento no encerramento permanecem falhas.
Grupos de processos, processos remanescentes do UID do ator e o contêiner conservam os
caminhos de limpeza existentes. A captura protegida não autentica relatos do cliente.

`maxTokens` não nulo vira limiar de interrupção durante a captura: atingir ou exceder o
total cumulativo reportado encerra o processo, sem somar cache ou updates repetidos.
**Não é teto exato de gasto**: relatórios atrasados podem ultrapassar o limiar e ausência
de relatório deixa apenas o limite de tempo. Mesmo atingir o limiar na resposta final
preserva uma tentativa interrompida. Um turno da API não limita o loop interno de modelo/
ferramentas; `maxTurns` segue sem enforcement e isso fica explícito nos metadados.

Os testes focados passaram com **46 testes**, usando subprocessos Node sintéticos, sem
Codex/modelo. Cobrem política, replay, contadores, pedidos de credenciais/aprovação, bytes
fragmentados, UTF-8 inválido, limites, deadline, falha de spawn, EOF e shutdown travado,
além de staging e orçamento no executor. Um smoke completo gerou **14 mensagens**, todas
validadas contra **12 schemas** do binário 0.172.0 previamente inspecionado. A proveniência
da fixture conserva os hashes. `npm run verify` passou com **559 testes em 73 suites**,
zero falhas, cancelamentos ou testes ignorados, incluindo 21 testes novos da ponte.
Build, boundaries, lint, formatação, registry e versões passaram; o catálogo mantém
305 pacotes e zero erros/avisos. As edições finais do checkpoint receberam verificações
focadas de formatação e links locais.

O probe real do supervisor atualizado instalou nove pacotes congelados e passou novamente
**36/37 verificações**; a única falha foi `memory.swap.max=max`. Nem o comando de versão
do cliente nem o ator foram iniciados. O contêiner foi removido com sucesso e a avaliação
ficou `not-executed`. O runtime de probe usou um caminho de cliente deliberadamente
inexistente para que uma eventual mudança do ambiente também não lançasse um modelo.
Nenhuma configuração global, skill ou entrada do registry mudou; não houve commit.

A ponte está implementada e verificada com pares sintéticos. Ainda faltam runtime
qualificado, imagem com cliente/modelo fixados e política explícita de provedor/ferramentas,
exercício da ponte com o cliente real, limites restantes, evidência de ativação e calibração
semântica. F05/G05 e G11 continuam abertos; não iniciar F06 nem declarar eficácia medida.

## F05 continuado — runtime calibrado e inicialização nativa isolada

Em **2026-11-30**, o usuário pediu **“continue o trabalho”**. A investigação retomou o
bloqueio registrado, sem iniciar revisões individuais. O diagnóstico e a receita da imagem
ficaram em [runtime-qualification.md](../evals/runtime-qualification.md).

O Rancher estava parado e foi iniciado com as configurações existentes. A primeira
calibração reproduziu a falha de swap antes do ator. O arquivo
`/sys/fs/cgroup/openrc.docker/memory.swap.max` não existia inicialmente; surgiu após a
criação de contêiner, mas o daemon manteve `SwapLimit=false`. Sem contêineres ativos,
reiniciar somente o serviço Docker fez o daemon relatar `SwapLimit=true`; os novos
contêineres passaram a observar `memory.swap.max=0`. A sequência sustenta detecção inicial
desatualizada, sem comprovar uma correção persistente para o próximo boot. Nenhuma
configuração global, limite ou verificação foi flexibilizada. O harness não reinicia serviços.

Foi construída uma imagem local com Node 22.21.1 e o pacote Linux oficial
`@openai/codex@0.172.0-linux-x64`, com a integridade conferida. O ID observado é
`sha256:034d7d4c6020fd0195382d53b0136c75891f3a2d71050c0c81c39e0b7b0a13f6`.
O build usou apenas o tarball e Dockerfile em diretório temporário, sem rede nas etapas de
build, credenciais, configuração pessoal ou instalação global. A imagem e a receita não
incluem provedor/modelo configurado.

A primeira execução do cliente revelou um defeito real: Docker criava como root o
diretório intermediário do mount de skills, impedindo o banco SQLite do Codex. A correção
em `executor.mjs` deriva o pai do destino do adapter e acrescenta tmpfs temporário de
32 MiB pertencente ao UID do ator. Skills continuam em bind somente leitura. O supervisor
agora confere escrita/leitura/remoção de estado e recusa de escrita na raiz de skills e
em cada entrypoint. A calibração passou a exercitar essas operações também no ator.

Evidências desta etapa:

- A regressão de propriedade falhou antes da correção e passou depois; cobre ambos os
  adapters e rejeita mounts graváveis adicionais/sobrepostos. Nenhuma capability foi adicionada.
- **6/6 cenários** passaram no layout Codex e **6/6** no layout Claude: condição vazia,
  nove dependências congeladas, prazo, excesso de saída, symlink hostil e processo órfão.
  Os probes finais passaram **31/31** sem skills e **49/49** com os nove pacotes. Todos
  os contêineres foram removidos. A calibração Claude usou Node, não o cliente Claude.
- O Codex real aceitou `initialize`, `thread/start` efêmero e `turn/start` na ponte.
  Sem rede/provedor, foi encerrado pelo prazo de dez segundos. A tentativa permanece
  `failed`, com uso de tokens desconhecido. O journal real incompleto virou fixture de
  replay, com hash e origem documentados; os testes de CI não iniciam o cliente.
- Sondagens separadas de `skills/list`, sem iniciar thread/turno, retornaram **zero skills**
  no cenário vazio e **exatamente nove** no cenário atual, ambas sem erros de listagem.
  Nenhuma skill real do usuário apareceu. Isso verifica disponibilidade nesses cenários,
  não seleção, carregamento ou eficácia; o campo genérico `activation` permanece desconhecido.
- O cliente registrou tentativa recusada de instalar suas skills de sistema no mount
  somente leitura e fallback para bubblewrap empacotado. Esses diagnósticos foram
  preservados; política de skills de sistema e execução nativa de ferramentas continuam pendentes.

`npm run verify` passou com **561 testes em 73 suites**, zero falhas, cancelamentos e
testes ignorados. Build, boundaries, lint, formatação, registry e versões passaram;
o catálogo continua com **305 pacotes, zero erros e zero avisos**. Os dois novos testes
cobrem propriedade/overlays hostis e replay nativo incompleto. Os 107 links locais nos
dez documentos alterados foram conferidos, sem destinos ausentes. Diff de `skills/` e
`registry/` continua vazio. Após o verify, somente os registros de resultados foram
atualizados, com checagem focada de formatação.

A pergunta sobre provedor/modelo e teto de gasto não recebeu uma definição: o usuário
respondeu **“n entendi”**, e foi explicado que o trabalho local continuaria sem chamadas
pagas. Não inferir dessa resposta aprovação para credenciais, rede externa ou gastos.
F05/G05 e G11 permanecem abertos. Nenhuma skill, entrada do registry ou configuração de
agente real mudou; não houve commit ou publicação.

## F05 continuado — qualificação de ferramentas antes da tarefa

O novo pedido **“continue”** avançou na execução de ferramentas sem modelo, usando o
`command/exec` do protocolo local 0.172.0. Um comando Node trivial falhou antes de iniciar:
o bubblewrap empacotado não conseguiu criar seu namespace. A sugestão genérica de sysctl
emitida pelo cliente não foi tratada como diagnóstico confirmado. O daemon tem seccomp
ativo e o kernel expõe limite não nulo de user namespaces; ainda não foi isolada a origem
precisa da restrição. Nenhum perfil, capability, sysctl ou configuração global mudou.

A ponte com `nativeBridge: true` agora exige uma sondagem nativa antes de enviar tarefa:

- O controller puro do adapter envia somente inicialização e `command/exec`, sem
  thread, turno, modelo ou texto da tarefa. O comando fixo deve gravar/ler/remover arquivos
  únicos em `/work` e `/output`, e observar escrita recusada em `/tmp` e `/home/actor`.
  Esses dois últimos locais são graváveis no contêiner externo, de modo que a recusa deve
  vir da política nativa. A resposta precisa corresponder ao desafio aleatório da tentativa.
- O comando tem prazo de 1,5 segundo e saída de até 4 KiB; a sessão tem prazo de cinco
  segundos. Tanto o comando quanto o cliente precisam terminar com sucesso. Callbacks,
  eventos de tarefa não solicitados e respostas incompatíveis encerram a sondagem.
- O supervisor preserva os bytes e o diagnóstico em capturas `qualification-*`, separados
  da telemetria da tarefa. Uma falha deixa `actor: null`; execução fica `unavailable`,
  avaliação fica `not-executed`, uso de tokens e ativação continuam desconhecidos.
- Duas tentativas reais, vazia e atual, passaram respectivamente **31/31** e **49/49**
  verificações externas, mas pararam na mesma recusa de namespace. Não iniciaram thread
  ou turno e tiveram limpeza confirmada. Reavaliações independentes mantiveram
  `not-executed` / `unverified-import`.
- O fluxo real de respostas foi preservado como fixture de replay, com hash e origem.
  Parâmetros e resposta passaram nos schemas locais gerados pelo binário 0.172.0.
  Regressões cobrem resposta forjada, escrita fora da política, captura sem qualificação,
  callback inesperado, transporte e classificação. Sucesso sintético não atesta sandbox real.

Detalhes, limites e caminhos estão em [runtime-qualification.md](../evals/runtime-qualification.md)
e nas evidências temporárias abaixo. F05/G05 e G11 continuam abertos para um sandbox
nativo compatível, política de provedor/modelo, limites e calibração semântica. Nenhuma
skill, registry, configuração pessoal, credencial ou chamada paga entrou nesta etapa.

`npm run verify` passou com **571 testes em 73 suites**, zero falhas, cancelamentos ou
testes ignorados, incluindo dez regressões novas. Build, boundaries, lint, formatação,
registry e versões passaram. Foram conferidos **107 links locais em nove documentos**,
sem destinos ausentes, e a limpeza de todos os contêineres de avaliação. `skills/` e
`registry/` continuam sem diferenças ou arquivos novos. Os registros finais de resultados
receberam checagem focada de formatação após o verify.

## F05 continuado — diagnóstico do namespace e qualificação independente

O pedido seguinte **“continue”** avançou no diagnóstico, mantendo a imagem e os controles
externos. A inspeção somente leitura de `/etc/rancher-desktop/seccomp.json` mostrou que
`unshare` e `clone` com namespaces dependem de `CAP_SYS_ADMIN`, ausente neste contêiner.
Uma sondagem direta de `unshare --user --map-root-user` também recebeu `Operation not permitted`.
Esse perfil é suficiente para bloquear o namespace; não foi afirmado que remover a restrição
resolveria todos os demais requisitos do host. O perfil original teve SHA-256
`536529b665dd0972c37bfb569f5d4ac8a53592e7b00752bc39ff063ca9864c74`.

O binário fixado listou `use_legacy_landlock` como deprecated. Uma comparação controlada
mudou somente essa flag: backend padrão falhou com exit 1 no namespace; Landlock falhou
com exit 101 antes do comando, recusando a política de arquivos restrita. O guard da tag
upstream `rust-v0.172.0` exige bubblewrap para isolar os sockets internos nessa política,
conforme [registro com fonte e evidências](../evals/runtime-qualification.md#namespace-diagnosis-and-standalone-qualification).
Nenhuma configuração global, perfil, privilege ou capability foi alterada. O executor
continua recusando a flag legada; não implementar esse caminho como fallback na próxima retomada.

Foi acrescentado `npm run evals -- qualify RUN_DIR RUNTIME_FILE`:

- Runtime explícito com `purpose: native-qualification`, `model: null`, ponte e versão
  fixadas. Não é preciso escolher provedor/modelo para essa verificação. `qualify` e
  `execute` rejeitam o propósito errado antes de acessar Docker.
- O mesmo supervisor e os mesmos probes fazem a qualificação; mesmo com sucesso, não
  iniciam thread/turno nem despacham o texto da tarefa. O relatório `qualification.json`
  tem contrato v1 próprio, hashes das evidências e estados `qualified`, `unavailable` ou
  `failed`. Não é criada `observation.json`, e qualificação não vira sucesso comportamental.
- O exit 0 significa somente qualificação aprovada. Erros de limpeza, captura de ator,
  saída de tarefa, checks ausentes ou metadados falsos impedem esse estado. Execuções
  de tarefa repetem o preflight; nenhum resultado fica em cache para dispensá-lo.
- A CLI real foi exercitada sem skills e com nove pacotes: o Codex real continuou
  `unavailable` / exit 1; um peer explicitamente sintético ficou `qualified` / exit 0,
  comprovando que o caminho de sucesso para antes da tarefa. Os quatro contêineres
  passaram nos 31/49 checks externos e foram removidos, todos com ator nulo. O peer
  nunca executa o comando recebido e não atesta compatibilidade nativa.

A imagem sintética local tem ID
`sha256:40e02f5204e3fa6ccc6115a93460b03154219d8537fc3ab29ff903bb48ce91e0`;
usa a base Node já fixada, o peer/fixture existentes e um wrapper de versão. Sua receita,
resumos e capturas estão no diretório temporário registrado abaixo. A recusa real de
Landlock foi retida como fixture negativa, com teste de replay. Nenhum modelo, credencial,
chamada paga, alteração de skill/registry, commit ou publicação foi feito nesta etapa.

`npm run verify` passou com **578 testes em 73 suites**, sem falhas, cancelamentos ou
testes ignorados, incluindo sete regressões novas. `evals:check` aprovou os dois casos
mantidos. Build, boundaries, lint, formatação, registry e versões passaram. Foram
conferidos 119 links locais em dez documentos, sem destinos ausentes, e a remoção de
todos os contêineres de avaliação. Os registros finais de evidência receberam checagem
focada de formatação após o verify. A execução nativa continua indisponível; esse resultado
não conclui F05/G05/G11 nem estabelece eficácia de skills.

## F05 continuado — perfil explícito e ferramenta nativa qualificada

O novo pedido **“continue”** avançou na compatibilidade do sandbox, sem modelo ou chamada
paga. A comparação usou a mesma imagem nativa e o mesmo comando fixo. O perfil Moby
padrão também recusou o namespace; admitir `clone`/`unshare` alcançou a recusa de mount;
admitir `mount` alcançou a recusa de `pivot_root`. Com `pivot_root` e `umount2`, o comando
passou. Retirar cada uma dessas duas operações reproduziu a respectiva falha.
Restringir o `clone` à combinação exata necessária preservou o sucesso.

Foi acrescentado o campo opcional `seccompProfile: nested-userns-v1`, restrito a Linux
amd64. O executor verifica os bytes originais do Moby, acrescenta somente as regras
registradas, grava a política no harness readonly e compara o conteúdo integral com a
configuração efetiva antes de iniciar o contêiner. Hashes da base e do perfil derivado,
versão e commit upstream ficam nas evidências. Perfis desconhecidos, caminhos arbitrários,
`unconfined`, arquitetura incompatível e alterações da política efetiva são recusados.
Omissão do campo mantém o padrão; falha não provoca nova tentativa com outra política.

Esse perfil **amplia a superfície de syscalls do kernel**; não equivale ao perfil padrão
nem prova proteção contra falhas do kernel. Não houve alteração global do daemon/sysctl,
instalação no host, capability externa adicional ou privilégio de contêiner. Os mounts
herdados conservam readonly/noexec; namespaces filhos podem criar seus próprios mounts
dentro dos limites externos de recursos. A versão fixa, política nativa de workspace,
probes, limites, captura e limpeza continuam obrigatórios. Base e perfil derivado:

- Moby commit `a0fa70805f742f7da15b367770d802ea2a86c68b`;
  SHA-256 original `3320527d4568265ac97a077609b1bfd4cfd0d789eeb9239b7e094b1526675406`.
- Perfil derivado `24ba9b972d6d8dac8fb3cc3d2b2733c8460d9a46e9b58a0bff8fc0c900d64fc0`.
- [Código e atribuição](../scripts/evaluation/vendor/README.md),
  [evidência e limites](../evals/runtime-qualification.md#explicit-nested-namespace-profile).

A CLI real confirmou `qualified` / exit 0 sem skills e com nove pacotes, passando nos
31/49 checks externos. O comando real escreveu/leu/removeu nas duas raízes permitidas e
recebeu negação nas outras duas. Os controles com perfil padrão continuaram `unavailable`.
Nenhuma qualificação iniciou thread/turno, ator de tarefa ou observação de modelo.
Foi mantida uma fixture real positiva, com replay que conserva zero turnos e uso desconhecido.

Um adversário deliberadamente root com `SYS_ADMIN` somente no namespace filho passou
29/38 checks: recusadas remounts graváveis de entrada/skills, remoção de noexec em `/work`,
`setns`, escrita de harness/entrypoints e leitura de caminhos privados/host. Memória,
swap e PIDs continuaram limitados; o ator externo manteve UID 10001 e capabilities zero.
As seis calibrações sintéticas passaram novamente nos dois layouts. Não foi executado
cliente Claude nativo. Todos os contêineres criados foram removidos.

Evidências locais retidas para reprodução:

- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-profile-0d64b38708eb4c10b143587c30330a7a/`:
  `comparison.json`, `minimal-comparison.json`, `cli-summary.json`, `adversarial-summary.json`
  e seus scripts/runtime files. Os dois últimos passam pelo executor de produção; as
  comparações anteriores são experimentos declarados, não relatórios de qualificação.
- No mesmo diretório: `nested-userns-v1-no-skill-home/agent-skills-execution-Ge4VVk/`
  e `nested-userns-v1-current-home/agent-skills-execution-DYjOjj/`, relatórios reais positivos;
  controles em `default-no-skill-home/agent-skills-execution-JLmXS6/` e
  `default-current-home/agent-skills-execution-uz2I5R/`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-PyIzlJ/` e
  `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-LtZzbk/`, adversários sem/com skills.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-calibration-isckub/summary.json` e
  `C:/Users/robso/AppData/Local/Temp/agent-skills-calibration-ShSRcx/summary.json`, calibração
  Codex/Claude com perfil explícito, respectivamente, 6/6 em cada layout.

`npm run verify` passou com **584 testes em 73 suites**, sem falhas, cancelamentos ou
testes ignorados. As seis novas regressões cobrem perfil/evidência explícitos, política
efetiva adulterada, arquitetura incompatível, ausência de fallback, separação entre
perfil padrão/explícito e replay nativo positivo. `evals:check` aprovou os dois casos;
build, boundaries, lint, formatação, registry e versões passaram. Foram conferidos 131
links locais em onze documentos e o hash inalterado do perfil global do daemon. Log:
`C:/Users/robso/AppData/Local/Temp/agent-skills-f05-profile-verify.log`.
Os registros finais receberam checagem focada de formatação após o verify.

F05/G05/G11 permanece aberto. Skills, registry e configurações reais permanecem intactos;
não houve commit, publicação, credencial importada ou chamada paga.

## Alterações locais ainda sem commit

Arquivos rastreados modificados pelo trabalho:

- `.github/workflows/ci.yml`, `.github/workflows/release.yml` e `.prettierignore`.
- `AGENTS.md`, `ARCHITECTURE.md`, `CHANGELOG.md`, `CONTRIBUTING.md` e `DESIGN.md`.
- `package.json` e `package-lock.json`.
- `packages/cli/src/container.ts`.
- `packages/cli/test/cli.test.ts`.
- `packages/adapter-claude/src/index.ts` e `packages/adapter-claude/test/adapter.test.ts`.
- `packages/adapter-codex/src/index.ts` e `packages/adapter-codex/test/adapter.test.ts`.
- `packages/core/src/application/validate-package.ts`.
- `scripts/build-audit-reports.mjs`.
- `scripts/build-registry-index.mjs` e `scripts/build-registry-index.test.mjs`.
- `scripts/check-version-bumps.mjs`.

Arquivos novos ainda não rastreados:

- Os dez documentos de `docs/skill-modernization/` e este registro.
- `docs/agent-capability-matrix.md`.
- `evals/`: README, casos, fixtures, critérios e schemas.
- `scripts/evaluation/`, `scripts/evaluate-skills.mjs` e `scripts/evaluate-skills.test.mjs`.
- `scripts/calibrate-evaluation.mjs` e `scripts/evaluation-execution.test.mjs`.
- `scripts/evaluation-packages.test.mjs`.
- `scripts/evaluation-telemetry.test.mjs`.
- `scripts/evaluation-bridge.test.mjs`.
- `packages/adapter-codex/src/evaluation-trace.ts`, seu teste e fixtures de protocolo.
- `packages/adapter-codex/src/evaluation-session.ts`, seu teste e o peer sintético de ponte.
- `packages/adapter-codex/test/evaluation-qualification.test.ts` e a fixture real de recusa de sandbox.
- `scripts/build-audit-reports.test.mjs`.
- `scripts/catalog-validation.mjs`.
- `scripts/check-version-bumps.test.mjs`.
- `scripts/validate-catalog.mjs` e `scripts/validate-catalog.test.mjs`.

A exclusão preexistente de `dir.json` também aparece no status. Não desfazer alterações,
regenerar o registry ou criar commits automaticamente ao retomar.

## Pendência de infraestrutura — F05/G05, com G11

Quando a infraestrutura voltar a ser o objetivo, continuar a partir do executor, preparo, avaliador e registro semântico existentes, sem
reconstruí-los nem marcar F05 como concluído. O fechamento obrigatório já está congelado.
A interpretação de journals e a ponte stdio 0.172.0 estão implementadas. A calibração
sintética completa passou em 2026-11-30 e o cliente real já foi exercitado para startup
e descoberta. A sondagem obrigatória de ferramentas passou com o perfil explícito
`nested-userns-v1` nas duas condições. O perfil padrão continua bloqueado; Landlock foi
testado e recusado pela versão fixada. Não tornar a seleção automática nem dispensar os
probes. A próxima parte é qualificar provedor/modelo e ciclo completo em imagem fixada.
O corte por tokens reportados não resolve limites estritos de gasto ou turnos internos.
Não refazer o parser ou a ponte como se ainda não existissem.
Não avançar para F06 como se a avaliação comportamental/semântica já tivesse passado.

Ao retomar esse item, primeiro conferir o estado e o pedido atual, depois:

1. Ler [G05 e G11 no plano](skill-modernization/05-gap-analysis.md),
   [F05 no roadmap](skill-modernization/07-modernization-roadmap.md#phase-4--foundation-improvements)
   e o [framework de avaliação](skill-modernization/09-evaluation-framework.md).
2. Ler [evals/README.md](../evals/README.md), schemas, executor/guest/review e testes. Os dois pedidos
   históricos já foram curados; não importar suas respostas nem qualificá-los como inéditos.
3. Verificar o runtime atual antes de novas execuções. A calibração completa passou na
   sessão registrada, com zero swap efetivo. Uma reinicialização WSL/Rancher pode repetir
   a detecção inicial desatualizada; usar os probes e o diagnóstico de 2026-11-30, sem
   alterar configurações globais, ignorar checks ou reiniciar um daemon com workloads ativos.
4. Usar preparos novos com `packageClosure` e manter a instalação exclusiva dos snapshots via
   `AtomicInstaller`. O cliente Linux 0.172.0 está em imagem fixada, mas ainda faltam
   provedor/modelo e política explícita de rede/ferramentas; a rede externa inteira continua
   bloqueada. Não usar cliente nativo no host como fallback nem importar credenciais reais.
5. Revalidar ferramentas ao mudar imagem/host; qualificar ciclo completo da ponte e política de skills
   de sistema. Usar `evals qualify` com `purpose: native-qualification` e `model: null`
   para diagnóstico independente, sem pedir provedor apenas para checar o ambiente.
   Preservar a distinção entre a falha do perfil padrão e a qualificação do perfil
   explícito, com seu aumento documentado de exposição ao kernel. Não substituir probes
   por sucesso de startup, adicionar privilégios externos ou afrouxar os outros controles.
   Capturar descoberta/seleção/execução separadamente; as sondagens de
   disponibilidade já passaram em duas condições, sem atestar ativação. Completar limites
   de gasto/turnos além do corte reportado e calibrar julgamentos semânticos antes dos ensaios.
6. Executar verificações focadas e `npm run verify`. Só depois de evidência de isolamento
   escolher o menor ensaio comportamental útil; não lançar automaticamente os 360 ensaios
   ilustrativos nem iniciar mudanças nas 305 skills.

G05/F05 e G11 estão parcialmente implementados; demais tickets, mudanças individuais nas
skills e o piloto comportamental continuam pendentes. Não confundir infraestrutura com eficácia.

## Cuidados para continuidade

Ler [AGENTS.md](../AGENTS.md) e, antes de mudanças estruturais,
[ARCHITECTURE.md](../ARCHITECTURE.md) e [DESIGN.md](../DESIGN.md).
Preservar o composition root, a implementação única de path safety e os contratos `ASK_*`.
Testes e instalações manuais devem usar raízes temporárias isoladas; não tocar configurações
reais de Claude ou Codex. Apenas o coordenador faz verificações globais após os writers
pararem. Para revisões de skills, seguir o workflow de `skill-reviewer` do repositório.

Evidências temporárias desta máquina, úteis se ainda existirem:

- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-qualification-verify.log`,
  verificação completa mais recente, 578 testes.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-sandbox-caa5578f9fce40ca9c927555b03bd4f2/`,
  perfil seccomp lido, inspeções, `backend-summary.json` da comparação padrão/Landlock,
  `cli-summary.json` dos quatro testes reais da CLI, runtimes e receita da imagem sintética.
  As subpastas `native-*-home` e `synthetic-*-home` contêm relatórios, hashes, capturas e limpeza.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-tools-verify.log`,
  verificação da etapa de preflight obrigatório, 571 testes.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-tools-bYBXSN/`, scripts explícitos,
  `summary.json` da reprodução inicial, `preflight-summary.json` das duas condições e
  `schema-check.json` da verificação contra schemas locais 0.172.0.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-2IiXXW/` e
  `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-Z6NQ33/`, qualificação nativa
  vazia/atual, captura original, ator não iniciado e limpeza confirmada.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-assessment-YzYEX5/` e
  `C:/Users/robso/AppData/Local/Temp/agent-skills-assessment-GHtpWh/`, reavaliações
  `not-executed` das duas condições.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-runtime-verify.log`,
  verificação completa da etapa de startup/descoberta, 561 testes.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-calibration-QDvRXj/summary.json`,
  reprodução inicial da falha de swap nesta retomada.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-calibration-kI5TYx/summary.json`,
  primeira calibração 6/6 após reiniciar o daemon ocioso, antes da correção de estado.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-calibration-Zqm64O/summary.json` e
  `C:/Users/robso/AppData/Local/Temp/agent-skills-calibration-OPRojG/summary.json`,
  calibrações finais 6/6 dos layouts Codex e Claude, com os probes ampliados.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-runtime-oEOtQs/`, imagem/receita,
  integridade, scripts explícitos e resumos das sondagens nativas. `native-before-state-fix.json`
  preserva a falha SQLite; `native-summary.json` preserva a tentativa interrompida por prazo;
  `discovery-summary.json` contém as listagens vazia e de nove pacotes.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-sjh0c3/`, journal e diagnóstico
  do cliente nativo, deadline e limpeza. A cópia mantida do journal está nas fixtures do adapter.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-assessment-9yMMQl/`, reavaliação real
  da tentativa nativa incompleta, preservada como `invalid`/`unverified-import`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-1VnXN0/` e
  `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-tKcYmp/`, descoberta vazia/atual.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-bridge-verify.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-bridge-tests.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-bridge-smoke-LtTizA/summary.json`,
  troca sintética de 14 mensagens e validação contra os 12 schemas.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-bridge-boundary-IanxK9/summary.json`,
  probe real atualizado, 36/37 checks, nenhuma inicialização nativa e limpeza confirmada.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-DBg7sd/`, evidências do probe.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-native-verify.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-native-smoke-muZROo/smoke-summary.json`,
  smoke offline sintético do CLI, com journal preservado e captura de comando não executada.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-native-schema-check.json`,
  validação das 11 mensagens sintéticas e hashes dos nove schemas usados.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-native-tests.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-closure-verify.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-closure-smoke-76xuuL/summary.json`,
  com nove pacotes instalados, 36/37 checks, falha de swap e assessment `not-executed`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-iyosQR/`, com os nove receipts,
  registros de execução, probes e confirmação de limpeza.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-execution-verify.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-final-probe-u013b6/summary.json`,
  com caminhos do probe final, leitura do entrypoint, falha de swap e assessment `not-executed`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-execution-TzQ2zN/`, com captures,
  `execution.json`, observação e confirmação de limpeza.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-calibration-GKFpLR/summary.json`,
  calibração interrompida antes do primeiro ator por falta do limite de swap.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-verify.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-smoke-DnCK5z/`, incluindo
  `smoke-summary.json`, preparações e avaliações com estado `not-executed`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-f05-hpa-1.30.md`, documento primário
  conferido contra o commit e hash registrados nos critérios.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-g03-verify.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-g03-probe-Uo65Gt/`, incluindo
  `binary-probes.json`, `schema-generation.json`, `probe-install.json`, `skills-list.json`
  e logs do app-server. A listagem contém também as entradas reais encontradas; não a
  tratar como evidência de isolamento nem distribuí-la como fixture do ator.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-g02-verify.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-g01-verify.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-g01-catalog.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-g01-registry.log`.
- `C:/Users/robso/AppData/Local/Temp/agent-skills-modernization-20261121/`, incluindo
  `inventory.json`, `baseline-files.json`, revisões por lote e `g01-deliverable-validation.json`.

Esses temporários podem desaparecer; os documentos e checkpoints são o registro durável.
O antigo `check-deliverables.mjs` de scratch pressupõe todos os arquivos iniciais intactos,
o que não vale após G04/G01/G02/G03/F05. Não interpretar suas diferenças esperadas de infraestrutura
como alterações nas skills. Este registro foi colocado fora de `skill-modernization/`
para preservar os dez entregáveis numerados exigidos.

Para continuar em outra sessão: **“Leia docs/skill-modernization-context.md e retome a
partir desse estado.”**
