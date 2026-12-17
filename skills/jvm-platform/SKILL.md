---
name: jvm-platform
description: Investigate Java services on Linux, containers and Kubernetes. Use for cgroup limits,
  CPU caches, NUMA, affinity, kernel I/O, TCP, serialization, gRPC, HTTP/2, service mesh, sidecars,
  probes, draining and pod shutdown.
---

# JVM Platform and Hardware

Identify the affected instance, node, deployment revision and observation window. Compare host capacity, container limits and the resources visible to the JVM. Use an unaffected instance under similar traffic as a control when available.

For CPU pressure, separate runnable work, throttling and locality. For network latency, trace the request through serialization, proxies and transport. For rollout failures, align readiness, traffic removal and termination events.

Read the guide for the current question. Follow its references only as needed. Run resource commands from the installed skill root.

## Host and hardware

| Decision                                                       | Guide                                                          |
| -------------------------------------------------------------- | -------------------------------------------------------------- |
| Separate host CPU, scheduling, memory and storage pressure     | [Linux diagnostics](references/linux-for-jvm/guide.md)         |
| Compare effective cgroup quotas with JVM sizing                | [Container limits](references/container-awareness/guide.md)    |
| Explain locality, cache coherence and memory traffic           | [CPU caches](references/cpu-cache-and-numa/guide.md)           |
| Measure placement and affinity effects under a comparable load | [NUMA and affinity](references/numa-and-cpu-affinity/guide.md) |

## Transport and data paths

| Decision                                                    | Guide                                                                            |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Diagnose connection setup, retransmission and socket queues | [TCP](references/tcp-tuning/guide.md)                                            |
| Attribute latency to streams, proxies and flow control      | [gRPC and service mesh](references/grpc-http2-service-mesh-performance/guide.md) |
| Check kernel I/O paths, copies and completion costs         | [io_uring and zero-copy](references/io-uring-and-zero-copy/guide.md)             |
| Compare encoding, decoding and payload costs                | [Serialization](references/serialization-performance/guide.md)                   |

## Deployment and helpers

| Decision                                                         | Guide                                                                    |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Coordinate probes, traffic draining and graceful termination     | [Kubernetes lifecycle](references/kubernetes-service-lifecycle/guide.md) |
| Define helper lifecycle, resource ownership and failure behavior | [Sidecars](references/sidecar-pattern/guide.md)                          |
| Transform application output for another system                  | [Adapter sidecar](references/adapter-sidecar-pattern/guide.md)           |
| Delegate outbound connectivity to a local helper                 | [Ambassador](references/ambassador-pattern/guide.md)                     |

## Verify the result

Test one reversible change at a time. Check request errors, tail latency, resource use and neighboring workloads. Document the operating constraints and rollback trigger before widening the rollout.
