# Test HTTP at the boundary that owns the fault

- **Caller policy** — supply a documented failure at the owned port. Assert the
  caller's decision and relevant effects. A thrown domain exception bypasses the
  transport that must translate it.
- **Inbound endpoint** — exercise the real route, converters, validation, filters
  and exception mapper. Check status, required headers, body and absence of
  forbidden writes. Use a live random port only for transport-specific behavior.
- **Outbound protocol** — keep the actual adapter, serializer, interceptors and
  client settings. Point only the target endpoint at a local WireMock or MockServer
  instance. **BAN** mocking HTTP call chains or depending on a live provider in a
  deterministic suite.

## Local adapter template

For WireMock 3 with Jupiter, use an instance extension per test and its dynamic
base URL. Import `WireMock.*` statically for matchers, `WireMockConfiguration.options`
for configuration and AssertJ assertions. Here the production client must translate
a provider 503 into `QuoteUnavailable`. Adapt the client factory and contract.

```java
@RegisterExtension
final WireMockExtension provider = WireMockExtension.newInstance()
        .options(options().dynamicPort())
        .build();

@Test
void translatesUnavailableQuote() {
    provider.stubFor(get(urlEqualTo("/quotes/A7"))
            .withHeader("Accept", equalTo("application/json"))
            .willReturn(aResponse().withStatus(503)));
    var client = quoteClient(provider.baseUrl());

    assertThatThrownBy(() -> client.quote("A7"))
            .isInstanceOf(QuoteUnavailable.class);
    provider.verify(getRequestedFor(urlEqualTo("/quotes/A7"))
            .withHeader("Accept", equalTo("application/json")));
}
```

Require a matching request even if several errors map to the same exception.
Reject unexpected requests. Keep verification journals enabled and isolated.
Constrain exact counts ONLY IF retries or duplicate requests are contractual.
Match query parameters and JSON semantically where ordering is irrelevant.

## Select distinct faults

| Risk                           | Required evidence                                                                                                                                                                |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Incorrect encoding or parsing  | Independently specified required request fields and sanitized provider response. Check decoded values, absent fields and malformed payload behavior.                             |
| Timeout translation            | Trigger a delayed response beyond the configured read timeout. Bound the entire call including retries. A 503 cannot establish timeout behavior.                                 |
| Retry after an ambiguous write | Simulate a lost response after recording the effect. Check stable operation identity and contractual duplicate handling after completion.                                        |
| Provider drift                 | Identify supported consumer/provider versions. Verify interactions against the real provider implementation through the project's contract harness. Report missing verification. |

A local stub proves only the modeled exchange. Never claim current provider agreement
from self-authored fixtures or a successful round trip.

See [WireMock Jupiter](https://wiremock.org/docs/junit-jupiter/) and
[provider verification](https://docs.pact.io/provider).
