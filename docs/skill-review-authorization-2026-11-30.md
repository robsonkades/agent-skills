# Escopo vigente da revisão — 2026-11-30

## Instrução vigente: revisão integral com implementação

Após o fechamento da pesquisa, o usuário determinou: **“ignore o Do not start
modifying existing skills, e mude conforme o prompt”**. Em seguida, definiu a
prioridade: **“antes disso, ajuste o skill-engineering e o fluxo de um revisor por
skill definido no repositório, para seguir os principios do prompt”**.

O pré-requisito foi concluído e validado. O usuário então confirmou: **“pode seguir
agora com as revisoes usando o prompt, pode editar as skills, ignore o trecho onde
fala para n mudar”**. A etapa vigente revisa as 305 skills e implementa correções
sustentadas pelos princípios de pesquisa, especialização, rastreabilidade e
validação do prompt original. Cada revisor tem propriedade de uma skill por vez;
o coordenador mantém cobertura e integração. Consulte o
[acompanhamento atual](skill-review-implementation-2026-11-30.md).
Os relatos abaixo preservam o histórico; a antiga proibição de editar não rege
esta etapa.

Continuam fora do escopo commit, publicação, instalação global, alteração de
configuração real do usuário e chamadas pagas de avaliação. A configuração do
revisor dentro deste repositório integra o ajuste solicitado. Não declarar o
catálogo modernizado apenas porque seu método de revisão foi atualizado.

## Etapa anterior encerrada: investigação e plano, sem implementação

Nesta retomada, o usuário reapresentou integralmente o prompt original e determinou
que **todas as skills sejam revistas segundo esses princípios**. O texto repete
“Do not start modifying existing skills”, “Plan before modifying” e “No existing
skill has been modified”. Naquela etapa, essa instrução substituiu a autorização
anterior para editar skills, registrada abaixo apenas como histórico.

O trabalho daquela etapa entregou pesquisa, avaliações nas dez dimensões e planos
acionáveis nos dez documentos de `docs/skill-modernization/`. Não alterou conteúdo
distribuído, manifestos, versões ou configuração real de agentes. Revisores puderam
registrar evidências em arquivos locais ignorados; correções eram recomendações.

O baseline desta retomada contém 305 skills e 1.613 arquivos não ignorados. Dezessete
skills já tinham alterações anteriores em relação ao HEAD; elas são preservadas,
identificadas e reavaliadas, sem atribuir sua implementação a esta investigação.
Dois ajustes de referência feitos antes desta correção de escopo foram desfeitos;
a comparação SHA-256 voltou a coincidir com todos os 1.613 arquivos iniciais.

Na etapa de pesquisa, não havia autorização para commit, publicação, instalação global,
chamadas pagas ou continuação da implementação F05. A pesquisa pode ser reaproveitada com
baseline, proveniência e limites explícitos; contagem de arquivos não substitui
avaliação individual, e checks técnicos não demonstram eficácia comportamental.

## Registro anterior — autorização de implementação substituída

O usuário reapresentou o prompt **Agent Skills Engineering — Research, Benchmarking
& Modernization Plan** e esclareceu: **“vc pode mudar, mas precisa ser oq esta no
prompt”**. Essa autorização supera exclusivamente a proibição original de modificar
skills durante a investigação. Os demais requisitos continuam aplicáveis.

## Critérios do usuário

- Auditar **todas** as skills descobertas, incluindo pequenas, experimentais e
  aparentemente redundantes. O catálogo atual possui 305 pacotes com `SKILL.md`.
- Pesquisar antes de recomendar e inspecionar implementações reais. Usar fontes
  primárias, caminhos e evidências; popularidade não demonstra qualidade.
- Manter análise de 15–20 referências externas de disciplinas distintas, incluindo
  skills.sh, Cloudflare, Anthropic, OpenAI e a especificação Agent Skills.
- Avaliar individualmente arquitetura, qualidade das instruções, conhecimento de
  domínio, eficiência de contexto, workflow, compatibilidade entre agentes,
  testabilidade, manutenibilidade, segurança e documentação.
- Inspecionar entrypoint, manifesto, referências, scripts, templates, agentes,
  testes, recursos compartilhados e integrações aplicáveis. Não confundir arquivos
  locais ignorados com recursos efetivamente distribuídos.
- Examinar ativação, limites, decomposição, decisões condicionais, recuperação,
  precedência, evidência, sucesso/falha e contrato de saída. Preservar diferenças
  entre diagnóstico, descoberta, design, implementação e revisão.
- Usar divulgação progressiva e recursos reutilizáveis quando resolverem um
  problema concreto. Não padronizar por aparência nem reduzir texto por uma meta
  arbitrária; preservar a especialização e as ressalvas tecnicamente relevantes.
- Distinguir padrões essenciais, recomendados, contextuais, experimentais e
  antipadrões. Documentar problema, justificativa, evidências, aplicabilidade,
  implementação, vantagens, limitações, antipadrões, impacto local e validação.
- Conectar achados a evidência, impacto, prioridade P0–P3, esforço, dependências,
  correção proposta e critérios objetivos de aceitação. Separar problemas de uma
  skill dos problemas compartilhados do repositório.
- Manter arquitetura alvo proporcional para skills simples e complexas, com
  exemplos de organização, metadata, referências, composição, orquestração,
  testes, compatibilidade, versionamento e gates de CI.
- Manter roadmap das sete fases: baseline, benchmarking externo, arquitetura,
  fundamentos, modernização individual, validação e melhoria contínua. Registrar
  objetivos, entregas, pré-requisitos, tarefas, dependências, esforço, riscos,
  aceitação e métodos de validação.
- Manter um plano acionável para cada skill e os dez documentos exigidos em
  `docs/skill-modernization/01-*.md` até `10-*.md`.
- Avaliar ativação positiva/negativa, precisão, aderência, workflow, ferramentas,
  contexto, recuperação, completude e segurança com critérios explícitos.
  Validação estrutural não comprova eficácia comportamental.
- Separar resultados medidos, checks técnicos, walkthroughs, hipóteses e benefícios
  esperados. Não inventar benchmarks, compatibilidade ou melhorias quantitativas.
  Marcar informações não verificadas e limitações.

## Aplicação no repositório

O [prompt individual completo](skill-review-prompt.md) e o
[workflow paralelo](parallel-skill-reviews.md) operacionalizam esses requisitos;
não substituem o escopo integral pedido pelo usuário. Cada revisor possui uma
skill por vez, pesquisa e comunica achados antes de implementar correções
justificadas. Uma revisão pode concluir que nenhuma mudança é necessária.

O coordenador mantém a fila do catálogo, consolida evidências e planos e executa
`npm run registry:build` e `npm run verify` depois de todos os escritores pararem.
`skill-engineering` permanece estável como referência e será revisada por último.
As alterações anteriores de infraestrutura são preservadas; desenvolver mais
infraestrutura F05 não é pré-requisito para esta revisão. Não há autorização para
commit, publicação, instalação global, chamadas pagas ou alteração de configuração
real de agentes.
