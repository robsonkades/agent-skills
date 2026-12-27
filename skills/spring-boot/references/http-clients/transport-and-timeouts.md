# Establish the effective transport

Capture the live request factory or connector. A classpath change can select a different
implementation. Verify properties against the exact release's configuration metadata.
Boot 4.1.1 uses `spring.http.clients.imperative.factory`, `spring.http.clients.reactive.connector`
and common `spring.http.clients.connect-timeout` and `spring.http.clients.read-timeout`.
A later factory replacement can discard these settings.

## A timeout needs a phase and an owner

Map each configured limit to the selected transport implementation. Include pending
pool acquisition, connect/proxy/TLS, response headers, body reads and decoding. Some
read settings are inactivity limits and can be kept alive by a slow trickle. Other
implementations bound a wider response interval. Do not transfer a setting's meaning
between clients because both call it `readTimeout`.

Test delayed headers and a body stalled after headers separately. Framework 7.0.9's
[`JdkClientHttpRequest`](https://github.com/spring-projects/spring-framework/blob/v7.0.9/spring-web/src/main/java/org/springframework/http/client/JdkClientHttpRequest.java)
implements an additional timer and closes the response stream on expiry. Therefore
raw JDK 25 `HttpRequest.timeout` behavior is not sufficient evidence for the Spring
factory's behavior. Verify the configured Spring factory rather than extrapolating
from a raw JDK client or a different transport.

An operation budget must include local admission, all attempts, backoff and response
handling. Reuse the project's shrinking deadline and refuse dispatch after expiry.
Do not reset it inside a proxy/filter or turn a positive sub-millisecond remainder into
an unlimited zero timeout. If the transport has no supported per-request limit, choose
an owned cancellation mechanism or a client configuration that meets the contract;
changing a shared factory during a request introduces races.

For WebClient, an outer `Mono.timeout` can bound subscription through a terminal result
and cancel upstream; calculate remaining budget at subscription/attempt time. A
`Flux.timeout(Duration)` is generally a gap-between-signals policy, not a total stream
lifetime. Configure the stream's overall lifetime and byte/item budget separately.
An adapter's blocking wait timeout or `Future.get(timeout)` does not establish prompt
transport cleanup. Observe cancellation and resource release; peer work may continue.
See [Reactor timeout contracts](https://projectreactor.io/docs/core/release/api/reactor/core/publisher/Flux.html#timeout-java.time.Duration-)
and [Mono timeout](https://projectreactor.io/docs/core/release/api/reactor/core/publisher/Mono.html#timeout-java.time.Duration-).

## Pool, lifecycle and TLS

For pooled transports, distinguish active connections, idle connections, pending
acquisition count and acquisition timeout. A rising pending queue with normal remote
latency suggests local admission pressure; remote latency growth may be the cause of
occupied connections. Check both before enlarging a pool. Size against downstream
concurrency and HTTP/2 stream capacity, not solely worker or virtual-thread count.
Use transport-specific settings and measurements; the JDK client does not expose the
same pool controls as Apache or Reactor Netty.

Reactor Netty supports explicit pool/acquisition limits and resource disposal. Shared
resources and custom dedicated pools have different lifecycle owners. Do not dispose
a shared pool when one client finishes; arrange context shutdown for a pool created
by the application. Exercise concurrent acquisition, cancellation and shutdown with
the deployed transport before claiming a leak fixed. The
[Reactor Netty HTTP client reference](https://projectreactor.io/docs/netty/release/reference/http-client.html#connection-pool)
defines its pool controls and metrics; it does not establish suitable sizes for the
application. Bean construction or a mocked exchange does not measure pool reuse or saturation.

Reuse the application's named SSL bundles and secret source. Keep certificate and
hostname verification enabled; a trust-all client is not a certificate deployment fix.
Verify expected trust, wrong hostname, untrusted issuer and required client certificate
when those properties change. Inspect proxy and redirect settings as part of the
credential destination: a base URL alone cannot constrain arbitrary absolute URIs
supplied at a call site.

Be careful with configuration order. Applying
[`RestClientSsl`](https://docs.spring.io/spring-boot/api/java/org/springframework/boot/restclient/autoconfigure/RestClientSsl.html)
replaces a previously assigned factory; applying
[`WebClientSsl`](https://docs.spring.io/spring-boot/api/java/org/springframework/boot/webclient/autoconfigure/WebClientSsl.html)
replaces a previously assigned connector. When SSL must coexist with custom transport
behavior, compose it through the appropriate builder/settings path and test both
properties. Neither order chosen by intuition nor successful bean creation proves
that the timeout and trust settings survived.

For user-supplied destinations, establish an explicit URI/address/redirect policy and
test forbidden targets and redirects at the relevant network boundary. Host string
checks alone do not cover resolution changes. Do not put credentials in arbitrary
global headers or forward inbound authorization without a destination/audience contract.
A disabled-redirect test alone does not establish complete SSRF protection.

Inspect cookie ownership when a client serves multiple users or tenants. With no override,
the Boot 4.1.1 Apache HttpComponents path can retain `Set-Cookie` at client scope and send
it on a later same-peer request with another user's authorization header. Defaults differ
by transport, so a classpath-driven factory change can introduce this state. If the peer
protocol does not use cookies, disable automatic cookie handling through that peer's
settings, for example `HttpClientSettings.withCookieHandling(HttpCookieHandling.DISABLE)`
on this baseline. If cookies are required, isolate the cookie/session state by its actual
owner and lifetime; do not share a per-user store across tenants or create a pool per call.
Preserve unrelated TLS and timeout settings when composing the change. See the pinned
[Boot Apache cookie policy](https://github.com/spring-projects/spring-boot/blob/v4.1.1/module/spring-boot-http-client/src/main/java/org/springframework/boot/http/client/HttpComponentsHttpClientBuilder.java)
and [cookie-handling settings](https://github.com/spring-projects/spring-boot/blob/v4.1.1/module/spring-boot-http-client/src/main/java/org/springframework/boot/http/client/HttpClientSettings.java).

Read credentials and request context at the correct request/subscription lifetime.
Avoid capturing one user's value in a singleton, and do not assume thread-local state
follows Reactor scheduling. Use the installed propagation mechanism and verify two
requests with distinct identities plus an absent-context case. Client observations
should use the Boot-configured registry when observability is enabled; verify an
outgoing propagation header or observation, not merely that a bean exists.

## Verify with a controlled peer

Measure actual elapsed time and attempts. Exercise the affected phase independently,
including acquisition under saturation, delayed headers and a stalled body after headers.
Cancel an in-flight call and prove a subsequent request obtains capacity. Check wrong
hostname, untrusted certificate and missing client identity for changed TLS policy.
Verify a redirect cannot forward credentials to another origin. Stop test resources.
