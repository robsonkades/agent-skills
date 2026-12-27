# Consume responses and bound retries

## Before trusting a response

Record the largest supported successful and error payloads, streaming lifetime and
provider status semantics. Keep a normal converter for trusted bounded bodies.

An untrusted peer, large export or explicit memory limit changes that choice. Prefer
an existing enforced codec/transport limit. Locate the first aggregation step before
placing a cap: factory wrappers and body-logging interceptors can consume the response
before application extraction. `BufferingClientHttpRequestFactory`, or Framework 7's
`RestClient.Builder.bufferContent(...)`, can enable whole-response buffering. In 7.0.9,
the [buffering response wrapper](https://github.com/spring-projects/spring-framework/blob/v7.0.9/spring-web/src/main/java/org/springframework/http/client/BufferingClientHttpResponseWrapper.java)
copies the underlying body when `getBody()` first runs, before returning the stream.
A later `readNBytes(limit + 1)` can reject excess without preventing that allocation.
Restrict buffering for the affected operation, replace unnecessary full-body logging,
or enforce the required limit before that aggregation; preserve unrelated builder,
TLS and observation configuration. Do not claim a cap from rejection alone.

When no earlier layer performs unbounded aggregation and the selected imperative path
lacks the required cap, finite bounded extraction inside `exchange` is one option:
check status before copying diagnostic bodies; reject a declared excessive length;
read at most `limit + 1` bytes and reject excess before decoding. Use an appropriate
representation/decoder rather than turning this into a generic text/JSON client.
The response stays owned by the exchange scope. Apply the cap to the representation
whose memory use matters, including decompressed data if compression is supported.

Length may be absent or false, and compressed data can expand. Keep a time bound too.
Truncating after `body(String.class)` or constructing a shorter error message is too
late to prevent the original buffering. Do not introduce WebFlux solely to avoid
understanding an existing imperative client's response contract.

`RestClient.retrieve()` applies status handlers. `exchange()` gives the callback full
response control and does **not** invoke those handlers. For finite value extraction,
the default exchange form closes the response when the callback returns, including
failure; consume or decode inside that scope. Streaming needs an explicit owner.
Framework 7.0.9's implementation recognizes returned `InputStream`/`InputStreamResource`
values (also inside `ResponseEntity`) and transfers close responsibility; a custom
holder around a stream does not receive that special treatment. Check the deployed
version and result type instead of assuming every returned stream stays open or closes.
For an explicit non-closing exchange, the caller owns response closure. Test success,
error and cancellation for the chosen path. See the
[`exchange` API](https://docs.spring.io/spring-framework/docs/7.0.9/javadoc-api/org/springframework/web/client/RestClient.RequestHeadersSpec.html)
and the pinned
[streaming-result implementation](https://github.com/spring-projects/spring-framework/blob/v7.0.9/spring-web/src/main/java/org/springframework/web/client/DefaultRestClient.java).

For WebClient, configure `codecs(...defaultCodecs().maxInMemorySize(...))` for aggregated
decoding instead of disabling the cap after a `DataBufferLimitException`. Streaming
requires bounds on total work as well as decoder buffering. Preserve the configured
builder and transport when changing codecs. See
[WebClient codec/resource configuration](https://docs.spring.io/spring-framework/reference/web/webflux-webclient/client-builder.html).

Use `exchangeToMono`/`exchangeToFlux` when different statuses require different decoding.
Decode within their callback; after the returned publisher completes, an unconsumed
body is released and cannot be decoded later. A custom filter that swallows or retries
a response must consume/release it before the next exchange. Raw pooled `DataBuffer`
handling requires ownership on success, error, cancellation and discard; prefer the
framework's body extraction APIs when they satisfy the contract. Do not drain an
unbounded slow error body just to preserve reuse. See
[exchange lifecycle](https://docs.spring.io/spring-framework/reference/web/webflux-webclient/client-exchange.html)
and [filter responsibilities](https://docs.spring.io/spring-framework/reference/web/webflux-webclient/client-filter.html).

## Before another attempt

- Classify no dispatch, definitive rejection, confirmed application and unknown outcome.
  Never retry all `RestClientException` instances. A mutation with a dropped response
  requires lookup, a provider-supported replay identity or explicit reconciliation.
- Keep one retry owner. Bound total attempts including transport retries. Respect the
  remaining deadline, provider quota and applicable `Retry-After`. Release the response and
  capacity before backoff. Check body replayability and cancellation before resubscription.
- For `WebClient.retrieve()`, returning `Mono.empty()` from a status handler allows ordinary
  response processing. Verify whether a suppressed error becomes a misleading success.
- Verify actual attempts and timing at the peer. Distinguish an attempt metric from a
  logical operation. For resilience annotations verify the import, proxy path, default
  attempt semantics and order relative to circuit breaker and transaction advice.

## Reject incomplete proof

Test a boundary-sized and oversized success and error, missing length, truncated data
and cancellation where relevant. Confirm bounded memory, closed bodies, released pool
capacity and no raw upstream detail in logs or caller errors. For a mutation simulate
acceptance followed by a lost response. Prove the policy prevents duplicate effects.
