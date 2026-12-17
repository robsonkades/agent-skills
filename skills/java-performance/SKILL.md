---
name: java-performance
description: Investigate Java performance, slow requests, saturation or regressions. Use for
  profiling with JFR, async-profiler or eBPF, JMH, load tests, incident response, latency
  percentiles, capacity planning, autoscaling, queueing, metrics, tracing, logging, OpenTelemetry,
  SLOs and performance checks in CI.
---

# Java Performance and Observability

Define the affected population, time window, workload, baseline and user-visible impact. For an active incident, prioritize safe mitigation and capture perishable evidence within an explicit overhead budget. For an unexplained slowdown, start with performance triage.

Choose one observation that separates plausible causes. Check request rates, errors, queue time and resource usage on the same timeline. For capacity questions, identify the limiting resource, measurement units and scaling delay before projecting demand.

Read the guide for the current question. Follow its references only as needed. Run resource commands from the installed skill root.

## Investigation and response

| Decision                                                        | Guide                                                                  |
| --------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Narrow an unexplained regression to testable causes             | [Performance triage](references/triage/guide.md)                       |
| Bound impact, mitigate and verify recovery                      | [Incident response](references/performance-incident-response/guide.md) |
| Prioritize time-sensitive evidence before restart or mitigation | [Incident evidence](references/incident-evidence-capture/guide.md)     |
| Design controlled comparisons and reject weak evidence          | [Experimental method](references/performance-methodology/guide.md)     |
| Review runtime configuration and workload risks                 | [JVM performance review](references/jvm-performance-review/guide.md)   |
| Locate fan-out, contention and cross-boundary costs             | [Architecture costs](references/architecture-and-performance/guide.md) |

## Profiling and instrumentation

| Decision                                                   | Guide                                                                  |
| ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| Choose a recording for CPU, wall time, allocation or locks | [JFR and async-profiler](references/jfr-and-async-profiler/guide.md)   |
| Select event settings, thresholds and recording windows    | [Advanced JFR](references/jfr-advanced/guide.md)                       |
| Choose event sources, stack modes and collection limits    | [Advanced async-profiler](references/async-profiler-advanced/guide.md) |
| Interpret stack widths, samples and differential views     | [Flame graphs](references/flame-graph-analysis/guide.md)               |
| Correlate kernel events with Java execution                | [eBPF](references/ebpf-for-jvm/guide.md)                               |
| Plan representative sampling, retention and cost controls  | [Continuous profiling](references/continuous-profiling/guide.md)       |
| Select JVM log tags, decorators and rotation               | [Unified logging](references/unified-logging/guide.md)                 |
| Choose fields, correlation identifiers and data controls   | [Structured logs](references/structured-logging/guide.md)              |
| Choose metric types, dimensions and label bounds           | [Metrics](references/metrics-and-cardinality/guide.md)                 |
| Design span boundaries, propagation and sampling           | [Distributed tracing](references/distributed-tracing-design/guide.md)  |
| Measure instrumentation and export overhead                | [OpenTelemetry](references/opentelemetry-performance/guide.md)         |

## Experiments and benchmarks

| Decision                                                             | Guide                                                              |
| -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Construct a benchmark with controlled inputs and forks               | [JMH](references/jmh-microbenchmarks/guide.md)                     |
| Investigate benchmark bias, profilers and multi-threaded experiments | [Advanced JMH](references/jmh-advanced/guide.md)                   |
| Choose a workload, arrival pattern and acceptance criteria           | [Load testing](references/load-testing/guide.md)                   |
| Detect generator limits and validate saturation experiments          | [Advanced load testing](references/load-testing-advanced/guide.md) |
| Identify arrival bias when the system stalls                         | [Coordinated omission](references/coordinated-omission/guide.md)   |
| Distinguish noise from a repeatable build regression                 | [CI regressions](references/performance-regression-ci/guide.md)    |
| Measure batching, model execution and data transfer                  | [ML inference](references/jvm-ml-inference/guide.md)               |

## Capacity and latency

| Decision                                                           | Guide                                                            |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Translate demand into headroom, scaling targets and replica counts | [Capacity planning](references/capacity-planning/guide.md)       |
| Check distributions, sample counts and percentile aggregation      | [Latency statistics](references/latency-statistics/guide.md)     |
| Trace p99 outliers across queues, services and runtime events      | [Tail latency](references/tail-latency-analysis/guide.md)        |
| Reconcile throughput, residence time and work in progress          | [Little’s law](references/littles-law-and-queueing/guide.md)     |
| Model service variability and waiting near saturation              | [Queueing models](references/queueing-models/guide.md)           |
| Fit throughput scaling and identify model limitations              | [Scalability law](references/universal-scalability-law/guide.md) |
| Assess jitter and rare stalls against a tight latency budget       | [Low latency](references/low-latency-jvm/guide.md)               |

## Operating practice

| Decision                                                    | Guide                                                                      |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| Select service indicators and actionable alerts             | [SLOs and alerting](references/slo-and-alerting/guide.md)                  |
| Define ownership, measurement cadence and regression policy | [Performance program](references/performance-engineering-program/guide.md) |

## Verify the result

Report measured values, sample quality and what would contradict the conclusion. Repeat with comparable traffic, account for instrumentation cost and check both latency and completed work. For a known mechanism, use the relevant JVM, concurrency, database or platform guide.
