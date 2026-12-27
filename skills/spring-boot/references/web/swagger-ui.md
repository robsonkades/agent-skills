# Verify documentation publication and the actual UI

Apply only to requested publication or UI scope. An exposure review permits inspection.
NEVER change exposure, customize the UI, run browser calls or add contract tests merely
because documentation is requested.

## If publication or routing changes

Use GroupedOpenApi paths/packages where audiences or contract versions differ. Compare each
group with its intended inventory and test exclusions. A filter hiding an endpoint from
the public document does not restrict the endpoint itself. Check JSON, YAML, swagger-config,
UI assets and management-port routing separately where used.

Resolve context path and reverse-proxy prefix/host/scheme deliberately. Check the document
fetch and the emitted Try it out URL within the authorized scope; a UI that loads may still send requests to the wrong
server. Trust forwarded information only from a configured ingress that removes spoofed
client values. Use real known server URLs/variables; a staging UI must not mutate production
because a copied production server happens to be first in the list.

Choose security for the documentation audience and environment. Test anonymous and denied
access as applicable. OAuth2 UI integration should follow the actual flow with PKCE where
appropriate, exact scopes/redirect URLs and browser origin rules; never embed a confidential
client secret into browser assets. Keep synthetic credentials confined to isolated examples.

Decide token persistence explicitly: convenient authorization persistence can retain tokens
on shared workstations. Decide whether remote validation services may receive the contract;
disable external validator calls when document disclosure is not intended. Inspect the wrapped
springdoc runtime configuration: standalone UI defaults need not be springdoc defaults.
`tryItOutEnabled=false` controls initial activation, while `supportedSubmitMethods=[]` removes
Try it out for all methods. Neither hiding Authorize nor restricting this UI enforces server
authorization.
Check CORS/CSRF through the real credential flow, including docs served from another origin.

## Only for requested UI work

Prefer supported properties in the resolved springdoc version. Verify the emitted config
and served initializer before adding an extension. If a required feature lacks a property,
isolate the transformer to the pinned webjar, preserve OAuth, CSRF and config URLs, and
reject missing, ambiguous or conflicting injection points. Recheck after upgrades.
When snippets are requested, verify Bash, PowerShell and CMD escaping with synthetic data.

Use a browser against an isolated target. Verify the requested filters, operation IDs,
duration, example selection, model expansion, extensions, groups and server selection.
For authorized Try it out checks inspect actual URL, method, media, payload, headers,
success and rejection. Never issue a mutation against a real service to demonstrate UI.
A 200 for HTML or a JavaScript string assertion does not prove browser execution.

For CI, prefer existing generation tooling. Inspect Maven/Gradle plugin lifecycle and
server start/stop behavior before invoking it. Export from a disposable running fixture
when that is simpler. Use semantic diffs and example/client checks rather than a raw text
snapshot alone; harmless ordering changes and actual breaking contract changes differ.

Sources: [springdoc FAQ/customizers/groups](https://springdoc.org/),
[springdoc properties](https://springdoc.org/properties.html),
[Swagger UI configuration](https://swagger.io/docs/open-source-tools/swagger-ui/usage/configuration/),
[Swagger UI customization](https://swagger.io/docs/open-source-tools/swagger-ui/customization/overview/).
