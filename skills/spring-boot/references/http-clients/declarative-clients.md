# Verify the configured HTTP service group

`@HttpExchange` describes HTTP method, path, parameters and representation. Match the
adapter and return types to the caller: `RestClientAdapter` for imperative calls;
`WebClientAdapter` for reactive calls. Do not hide blocking behind a reactive-looking
API. In Boot 4.1.1, use `@ImportHttpServices` and group properties for ordinary
registration, even for a single interface. An explicit `HttpServiceProxyFactory`
is useful on an older supported baseline or when a client needs construction outside
the registry; the number of interfaces alone does not justify manual registration.
Choose one registration route per interface.

Identify the group name, interface scan or explicit types, registration owner and
effective base URL. Check the resolved release's `spring.http.serviceclient.<group>`
settings and group customizers. Verify path variable names, encoding, media types, generic
response information and handling of no content. Reject duplicate proxy registration.

For an HTTP service group, test the imported interface and its real group configuration,
not a separately constructed proxy. An existing Boot context test can use
`@AutoConfigureMockRestServiceServer` on this baseline: the Boot group integration applies
the mock customizer. Ensure the server is bound to the builder used by that group;
do not assume every release or slice imports the same auto-configurations. With multiple
clients, bind/select the appropriate server explicitly instead of using an ambiguous
auto-configured server.

Test the injected interface against a controlled peer. Assert the requested path, a
distinctive group header, success decoding and an expected error. Capture the effective
timeout at the actual transport. If two groups share a builder, verify credentials and
base URLs stay scoped to their destinations. Check [Boot HTTP services](https://docs.spring.io/spring-boot/reference/io/rest-client.html#io.rest-client.httpservice).
