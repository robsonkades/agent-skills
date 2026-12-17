# HTTP/2 and gRPC mechanics

## Keep the units distinct

| Unit                 | What it owns                           | Typical misleading metric                 |
| -------------------- | -------------------------------------- | ----------------------------------------- |
| gRPC channel         | resolver, policy and call abstraction  | channel count as connection capacity      |
| transport connection | TLS/socket and connection flow control | connection count as request balance       |
| HTTP/2 stream        | one multiplexed exchange               | stream count as independent network paths |
| event loop/executor  | runnable protocol/application work     | low thread count as proof of saturation   |

A channel may create one or more connections, and a connection carries many streams. Confirm the
deployed library's behavior rather than encoding a universal mapping.
Once dispatched over HTTP/2, a streaming RPC attempt occupies a stream until it finishes;
retries/hedges add attempts, but an attempt can fail locally before a stream is allocated.
A terminating HTTP proxy has its own upstream pools: extra client channels need not create extra
backend connections or fix backend skew. Observe actual connections and selected endpoints.

## Flow-control diagnosis

Capture negotiated settings, connection and stream window updates, active/pending streams, bytes,
event-loop utilization, socket signals and backend service time. A stream can wait despite spare
stream slots because its own window, the connection window, the event loop, socket or backend is
the actual constraint.

Derive an initial window experiment from bandwidth-delay product, then bound it by active-stream
memory. Keep frame size, maximum concurrent streams and both flow-control levels as separate
variables. Validate by observing fewer stalls and higher goodput without memory or tail regression.

HTTP/2 flow control is receiver-advertised, directional and hop-local. DATA consumes both stream
and connection credit; SETTINGS_INITIAL_WINDOW_SIZE changes stream windows, while connection
credit is changed with WINDOW_UPDATE. It does not throttle HEADERS/control frames. Identify which
peer's setting limits outgoing traffic; SETTINGS_MAX_CONCURRENT_STREAMS is a separate peer limit.
The same tuning key may map differently in a proxy/transport or enable automatic window tuning.

Multiplexing does not remove TCP head-of-line blocking from loss on a shared connection. Conversely,
pending calls may be waiting for stream slots, name resolution, connectivity or admission rather
than DATA credit. Frame/window evidence must distinguish those cases. BDP is a starting hypothesis,
not a formula for applying the full connection budget independently to every stream.

For streaming, transport credit and application message demand/readiness are separate. A write
accepted by the API need not have reached the peer. Bound producer buffering, respect readiness,
and test slow readers; both peers writing while neither reads can stall or deadlock.

## A size rejection is not exhausted flow-control credit

| Boundary                 | What it limits                                       | Discriminating evidence                                                   |
| ------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------- |
| HTTP/2 frame             | One frame's payload                                  | Negotiated frame setting and frame/protocol error                         |
| Stream/connection window | Outstanding DATA credit, replenished by the receiver | Remaining credit, WINDOW_UPDATE and progress/stall timing on that hop     |
| gRPC message             | One accepted message                                 | Receiver configuration and size-specific rejection details                |
| Header/trailer metadata  | Accepted field-section size                          | Uncompressed field sizes, effective receive limits and rejection origin   |
| Proxy/filter buffer      | Data retained by that filter/path                    | Effective filter configuration, buffer metrics and local rejection origin |

A gRPC message may span many DATA frames; frame and message boundaries need not align. A message
larger than the current window can progress as credit is replenished. Raising frame/window sizes
does not override the receiver's message limit. See the
[gRPC HTTP/2 framing contract](https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md#data-frames).

For `RESOURCE_EXHAUSTED` or a proxy error, establish who produced it, the request/response direction,
effective limit and measured message/body or metadata size. Do not classify every resource error as oversize.
Check encoded and decoded sizes: grpc-java 1.84.0's
[MessageDeframer](https://github.com/grpc/grpc-java/blob/v1.84.0/core/src/main/java/io/grpc/internal/MessageDeframer.java)
checks the declared message length and enforces a size limit while reading decompressed message
data. Compression is therefore not a general bypass for receive limits.

Keep an intentional limit when the payload violates the accepted contract. If larger messages are
required, compare a bounded receiver/filter adjustment against smaller messages, pagination or
streaming; include concurrent buffering, decoded objects and CPU in the resource budget. Pass the
consumer/compatibility and partial-result requirements to `distributed-systems` (RPC and API contracts) before changing
the API shape; if that work cannot proceed, retain the current contract and identify the blocked option.

Verify just-below/at/above accepted limits, compressed expansion and slow readers on the actual
transport/filter path. Handler-only or in-process success does not establish transport acceptance:
the [grpc-java 1.84.0 ManagedChannelBuilder contract](https://github.com/grpc/grpc-java/blob/v1.84.0/api/src/main/java/io/grpc/ManagedChannelBuilder.java)
documents `maxInboundMessageSize` as advisory and notes that `InProcessTransport` does not enforce
it. Check the deployed transport rather than relying on the in-process result.

### Header and trailer metadata

A tiny-message RPC can fail on large credentials, tracing baggage or error trailers. Inspect the
receiving client/server and each terminating proxy's metadata budget, separately from message size
and DATA credit. `maxInboundMetadataSize` is a separate grpc-java setting; its generic API leaves
defaults and exact accounting implementation-dependent. Report sizes and field counts without
copying credential values. HTTP/2's [field-section limit](https://www.rfc-editor.org/rfc/rfc9113#section-6.5.2)
counts uncompressed name/value bytes plus 32 bytes per field, not the HPACK-compressed wire block;
the gRPC protocol recommends counting binary values after Base64 encoding. The advertised setting
is advisory, and another hop can enforce a lower limit. Message compression or larger DATA windows
does not remedy a metadata rejection.

Inspect soft as well as hard limits. In grpc-java 1.84.0,
[NettyChannelBuilder.maxInboundMetadataSize(soft, max)](https://github.com/grpc/grpc-java/blob/v1.84.0/netty/src/main/java/io/grpc/netty/NettyChannelBuilder.java)
permits probabilistic rejection between those thresholds; this is a transport-specific option,
not a universal gRPC default. That version's one-argument setter clears the separate soft limit;
check which overload was actually applied. The [client handler](https://github.com/grpc/grpc-java/blob/v1.84.0/netty/src/main/java/io/grpc/netty/NettyClientHandler.java)
checks response headers and trailers. Intermittent rejection at a fixed size therefore need not
indicate exhausted stream slots or backend capacity. Confirm effective configuration and error
details before attributing it to this mechanism.

Validate request headers, response headers and trailers separately, including fields added by
interceptors/proxies. Where soft limits apply, repeat samples below the soft limit, between limits
and around the hard boundary; one accepted sample does not establish a deterministic allowance.
Keep an intentional limit or reduce unnecessary metadata; raise only the justified receive budget
with bounded resource exposure and preserved authentication/authorization requirements.

## Runtime review

- Reuse base stubs/channels. Stubs are not closeable connections; the ManagedChannel owner initiates
  shutdown, awaits bounded termination, and escalates cancellation when needed. Close owned custom
  executors/event-loop groups according to the transport contract; shared ones need shared ownership.
- Distinguish Netty transport event loops from gRPC callback/application executors. directExecutor
  can run application callbacks on transport threads; blocking them can stall unrelated streams.
  A channel pool may still share those same executors/event loops, so measure the actual bottleneck.
- Attribute direct-buffer growth outside the Java heap and verify allocator/leak evidence.
- Set deadlines from the caller's remaining budget; gRPC has no deadline by default. Include
  connectivity/wait-for-ready and stream-slot queues in the budget. In grpc-java 1.84.0,
  `withDeadlineAfter` creates an absolute deadline when called, not anew for every later RPC.
  Derive and use the returned immutable stub for each RPC from the remaining budget; a cached
  deadline-bearing stub eventually expires. Share an absolute deadline only when those calls
  intentionally belong to the same operation budget. Inspect call options before treating immediate
  expiry as channel saturation; recreating the channel does not fix deadline construction.
  Java can propagate deadlines
  through gRPC Context, but async context loss or other APIs need explicit propagation. Cancellation
  requires server/application cooperation and does not roll back an already committed effect.
  Observe caller return, transport closure and application/resource release separately: cancelled
  work may continue consuming capacity or overlap a retry. Work accepted under a separate durable-job
  contract retains that lifetime (`distributed-systems` (Timeouts and deadlines)).
- Record unary, client-streaming, server-streaming and bidirectional calls separately.
- Benchmark encoding with representative schemas and payload distributions; bytes alone do not
  capture allocation, copies or CPU.

Primary references: [RFC 9113](https://www.rfc-editor.org/rfc/rfc9113),
[gRPC performance practices](https://grpc.io/docs/guides/performance/), and
[gRPC deadlines](https://grpc.io/docs/guides/deadlines/).
For Java-specific executor/ownership behavior inspect
[grpc-java 1.84.0 ManagedChannelBuilder](https://github.com/grpc/grpc-java/blob/v1.84.0/api/src/main/java/io/grpc/ManagedChannelBuilder.java)
and the deployed transport API.
For immutable stub configuration and deadline construction see
[AbstractStub](https://grpc.github.io/grpc-java/javadoc/io/grpc/stub/AbstractStub.html) and
[grpc-java 1.84.0 CallOptions](https://github.com/grpc/grpc-java/blob/v1.84.0/api/src/main/java/io/grpc/CallOptions.java).
See [gRPC streaming flow control](https://grpc.io/docs/guides/flow-control/) for read/write readiness;
manual streaming API advice does not mean unary HTTP/2 DATA is exempt from protocol flow control.
