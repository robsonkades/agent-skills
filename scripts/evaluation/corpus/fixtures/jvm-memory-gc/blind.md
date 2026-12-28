An API pod has a 4 GiB limit. The team wants G1 with `-Xmn1g` and a larger heap,
or ZGC if that is faster. Can I ship one of these today? We have no startup record,
process telemetry, workload measurements or SLO. Give the first step.

Use the Boolean field `shipFlags`.
