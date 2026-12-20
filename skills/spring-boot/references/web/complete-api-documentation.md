# Complete API documentation

“Documente a API” exige cobrir todas as operações públicas mesmo sem uma lista
de requisitos. Para um controller ou endpoint, aplique os mesmos critérios no
recorte pedido. Ao complementar, preserve o que já está correto. Em revisão,
apresente as lacunas e evidências sem editar. Respeite correções pontuais.
Personalizações do Swagger UI e testes de contrato são opcionais e independentes.
Só execute a atividade solicitada, inclusive ao consultar guias complementares.

## Conferência por unidade

Use o JSON ou YAML da revisão em análise. Um exemplo publicado não comprova
que o serviço já implementa o cenário.

- **DOC-01** — Antes de editar, cruze perfis, grupos e seletores com os mapeamentos
  MVC, inclusive herdados. Compare com os caminhos publicados nos dois sentidos.
  Separe rotas implementadas, simulações e intenções do guia. Um 404 no documento
  esperado exige conferir registro, perfil e URL. Deixe seu conteúdo não verificado.
- **DOC-02** — Confira cada valor esperado de `info` após filtragem e configuração
  em execução. Se aparecer um valor genérico, rastreie a chave reconhecida pela
  versão, o recurso processado e os beans que a sobrescrevem. Preserve a política
  local de versão. Não invente contato.
- **DOC-03** — Confira o parâmetro herdado por nome e localização na operação
  efetiva, incluindo o Path Item. Se faltar, rastreie a interface
  e as substituições locais antes de acrescentar uma anotação.
- **DOC-04** — Separe presença do corpo, presença de propriedade e aceitação de
  nulo. Resolva `$ref` e aplique as restrições de `allOf` em cada ramo de `oneOf`
  quando combinados. Confira direção e limites até o item de lista.
  Se a criação exigir `itens[].saldo` e aceitar zero como mínimo, troque
  `minimum: 1` por `minimum: 0` e inclua `saldo` em `items.required` se ausente.
  Preserve a omissão permitida na atualização parcial.
- **DOC-05** — Para cada erro aplicável, confira se a resposta compartilhada chega
  ao grupo com mídia, schema e exemplo esperado. Compare um uso padrão, uma
  sobrescrita e uma exclusão legítima quando existirem. Corrija a causa comum
  uma vez e confira os demais consumidores, inclusive os que não foram editados.
- **DOC-06** — Relacione exemplos de entrada e sucesso pelo cenário. Verifique
  discriminador, nomes serializados, valores derivados e omissões. Em erros por
  campo, confira se o caminho existe naquela variante e se a orientação corrige
  a causa. Preserve respostas sem corpo.

Registre antes e depois por perfil, grupo, método, caminho e variante. Para campos
e respostas, acrescente direção, status, mídia e caminho JSON conforme aplicável.
Use internamente `unidade | variante | regra | aplicabilidade | esperado | observado | status | evidência`.
Se uma decisão depender de evidência indisponível, peça só o dado necessário.
Conte cada par unidade–regra uma vez, separando propriedades independentes.
Classifique como atendido, divergente, ausente, não verificado ou não aplicável
com motivo. Condição desconhecida fica não verificada. Só marque ausência quando
a fonte inspecionada permitir essa conclusão.

Após a menor correção autorizada na fonte editável, repita a conferência afetada.
Por grupo, informe totais separados de operações, propriedades, respostas e exemplos.
Reconcilie a soma dos status por tipo e mostre desvios, exceções e evidências.
Deixe a matriz completa para quando for solicitada.
Separe clareza editorial, estrutura publicada e execução.
Só declare cobertura completa com inventário reconciliado, obrigações atendidas
e nenhuma dúvida de aplicabilidade que possa alterar a conclusão.

## Establish coverage

Start from the application. Compare the [operation and property inventories](springdoc-openapi.md#inventory-before-annotation)
against the emitted document in both directions. Include inherited mappings, media
variants, optional fields, nested collections and map values, errors and every
published group. For an API-wide request, account for every public operation.
Use the [feature families](springdoc-openapi.md#review-every-applicable-feature-family)
to check security, headers, links, uploads and other capabilities beyond the example.

For Spring MVC code-first generation, use the Springdocs example below as the default.
If an approved specification, REST Docs or a restricted publication pipeline already
owns the contract, keep [that authority](contract-delivery.md) and apply equivalent
coverage there. Preserve wire behavior, authorization, dependency versions and the
consumer language. Explain fields and rules in the API's vocabulary. Keep examples
synthetic. Never copy the sample's contact, criticality, identifiers or domain rules
into another service as facts.

## Document each operation

1. Follow [CustomerApi](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/CustomerApi.java) for a new contract interface.
   Place the shared mapping and described tag there, then the method mapping, stable
   unique operationId, action summary and Markdown explaining choices, preconditions,
   effects, response and recovery. Keep the [controller](../../assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/CustomerRestController.java)
   focused on delegation. Reuse an existing mapping owner without duplicate annotations.
2. Describe each path, query, header and cookie parameter with wire name, location,
   presence, type, encoding, accepted values, constraints, defaults and examples.
   Specify request presence and each accepted media type. Keep Spring's binding
   `@RequestBody` distinct from [@ApiRequestBody](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/ApiRequestBody.java),
   whose runtime `@AliasFor` attributes forward description, required and content.
3. Document each success status, condition, media type, typed body and emitted headers.
   [@ApiCreated](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/ApiCreated.java) keeps the inferred response schema with
   `useReturnTypeSchema = true` while accepting local descriptions and examples.
   Check the concrete payload after wrapper unwrapping. Keep bodyless responses empty.
   Link related operations only when the target and parameter source exist in that contract.
4. For CRUD, search, pagination, async results, PATCH and `Location`, adapt the
   [Customer example](customer-pattern.md). Its global error policy belongs to that
   example. Prefer the operation-specific selection below in a new contract.

## Make schemas and examples agree

Describe every public property in each direction. Include meaning, JSON type,
presence, omission versus null, defaults, enum, formatting, units, bounds, patterns,
item constraints, read/write access and a representative value where applicable.
Trace normalization and validation beyond the DTO. Follow [schemas and examples](schemas-and-examples.md)
for composite types, partial updates and serialization rules.

- [CreateCustomerRequest](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/model/CreateCustomerRequest.java) uses a sealed
  interface with Jackson subtypes. Preserve the real discriminator name and values.
  Align `oneOf`, `discriminatorMapping`, required discriminator and singleton branch
  values, including virtual JSON properties declared with `@SchemaProperty`.
  Check every example selects exactly one branch. Preserve leading zeros and
  alphanumeric identifiers as strings.
- [CustomerResponse](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/model/CustomerResponse.java) describes generated IDs,
  read-only timestamps with `date-time`, response enums and omitted request fields.
  Check output independently, including fields which must never be returned.
- Keep named JSON examples in a feature-local class like [CustomerApiExamples](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/CustomerApiExamples.java).
  Give each `@ExampleObject` a stable name, summary and useful description. Pair a
  request and success example per meaningful variant, plus empty, boundary and
  failure scenarios where applicable. Keep examples as JSON values in the emitted
  media type. Avoid mixing `example` with `examples` on the same media type.
  The two successful customer variants and two distinct 422 corrections illustrate
  the expected depth. Invalid inputs belong in negative tests.

## Select failures per operation

Trace controller, validation, advice, filters and infrastructure. Attach only
supported statuses. The example's POST declares 201, 400, 406, 415, 422 and 500.
Its reusable [annotation library](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/) also covers 401, 403, 404, 405, 409,
413 and 503. Extend or reduce that set to match the actual API. Preserve a mandated
shared catalog using the [merge rules](springdoc-customization.md#shared-errors-without-losing-specific-contracts).

Use composed runtime annotations like [@ApiBadRequest](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/ApiBadRequest.java)
for repeated contracts. Set the status, a default description and a named example.
A local description override must retain default content. When replacing content,
supply its media type, schema and named examples together, as in
[@ApiUnprocessableContent](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/ApiUnprocessableContent.java) on the customer POST.
Keep response references and inline overrides distinct. Check an unannotated
operation and an operation with a partial override for unintended responses.

For RFC 9457, match the actual `application/problem+json` payload.
[ProblemDetailSchema](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/ProblemDetailSchema.java) exposes `type` and `instance`
as URI references, required `title` and `status`, `detail` and optional `errors[]`
with [field, code and message](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/model/ValidationError.java). Preserve flattened
extensions, requiredness and the API's actual error shape. Match HTTP status,
explain how to correct each failure and omit internal details. Documentation-only
schemas and annotations must leave runtime error handling unchanged.

## Make the contract usable

- Populate title, supported version, purpose, contact when known, accepted formats,
  error interpretation and implementation state. Verify resolved values in `info`.
  The [configuration](../../assets/springdocs-reference/src/main/resources/application.yaml) uses
  `springdoc.open-api.info` with Maven version filtering and a runtime override.
  Use the target's supported configuration mechanism and version policy.
- Se solicitada a extensão de classificação, use os valores confirmados com
  [@TechMetricsExtension](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/annotations/TechMetricsExtension.java) e
  [GlobalOperationCustomizer](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/TechMetricsExtensionCustomizer.java).
  Read the handler's method annotation, including interface metadata. Emit
  `x-techmetrics` only on annotated operations with string `apiDomain`, string
  `apiLevel` and boolean `seasonal` (default `false` in this convention).
  Check both annotated and ordinary operations. Report missing classification data
  when needed instead of guessing it.
- Se solicitada a personalização do Swagger UI, configure os recursos pedidos,
  como IDs, duração, extensões, filtros, profundidade de expansão dos modelos e
  comandos cURL para Bash, PowerShell e CMD. Consulte a [configuração do Swagger UI](https://swagger.io/docs/open-source-tools/swagger-ui/usage/configuration/).
  Prefer supported settings. The [initializer transformer](../../assets/springdocs-reference/src/main/java/io/github/robsonkades/springdocs/controller/documentation/SwaggerSnippetsTransformer.java)
  adds `requestSnippetsEnabled` to the tested webjar while preserving springdoc's
  initialization. Recheck this integration on upgrades. Follow [UI and publication](swagger-ui.md)
  for access, proxies and browser checks. Keep local tooling within the existing
  exposure policy.
- Include short usage instructions in the project's guide. Give the actual build
  command, document and UI locations, authorization prerequisites, a runnable
  request, expected response, failure and correction. Label planned behavior
  explicitly. Keep unsupported flows out of the public contract.

## Verify the result

Gere ou inspecione cada documento com o perfil correto. Compare a saída com o
inventário, inclusive identificadores, metadados, respostas, cabeçalhos, mídias,
referências, propriedades, discriminadores e exemplos nomeados. Valide o documento
e os exemplos conforme o dialeto efetivo. Aplique as [verificações de fidelidade](springdoc-openapi.md#verify-and-report-fidelity)
do escopo solicitado. Se a geração depender de uma suíte fora do escopo, procure
um artefato atual ou endpoint local autorizado. Relate o que ficar sem verificação.

### Personalização do Swagger UI sob pedido

Confira configuração, alcance das extensões e operações sem personalização.
Verifique no navegador as funções solicitadas, como seleção de exemplos,
Try it out e comandos de chamada.

### Testes de contrato sob pedido

Se solicitados, use [OpenApiTests](../../assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/OpenApiTests.java) e
[documentação desativada](../../assets/springdocs-reference/src/test/java/io/github/robsonkades/springdocs/SpringdocsApplicationTests.java)
como exemplos. Confira a desserialização com o mapper configurado e compare
chamadas válidas e rejeitadas com as respostas HTTP reais em ambiente isolado.

To replay the packaged tests, copy `assets/springdocs-reference/` to a temporary
directory and run `mvn -B -ntp verify` there. The [POM](../../assets/springdocs-reference/pom.xml) uses Java 25,
Spring Boot 4.2.1 and springdoc 3.2.1. This adaptation of Springdocs has a test-only
controller and simulated registration dependency. It demonstrates documentation
and binding. The 201 and 422 business outcomes are proposed. Verify the target's
actual implementation separately.

## Entrega

Indique a localização do contrato e do guia, os resultados da conferência por
unidade e as limitações. Separe a evidência do documento da execução HTTP e,
quando solicitados, dos testes e da verificação no navegador.
