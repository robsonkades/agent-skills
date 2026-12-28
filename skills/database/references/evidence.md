# Gate the requested change

## Existing workload

For **any index or SQL rewrite proposed to improve existing workload performance**, require all of the following
before proposing a change, including when the request starts in another guide.

- Actual SQL, bind types, common and adverse values, prepare mode and result contract.
- Current schema, constraints, existing indexes, table cardinality and predicate selectivity
  with source, age and uncertainty. Prefer catalog statistics and observed rows over full counts.
- Executed plan for the affected path with actual rows, repetitions, work and relevant waits.
- Matched latency, throughput, concurrency, query frequency and table read/write mix.
  Give both rates and their ratio over the same window using the same unit.
  Separate statement counts from rows modified. Report zero denominators explicitly.

A semantic correction requires a failing input, the intended result and a control
that must remain valid. Isolate that correction. Do not slip in a tuning change or
claim a speedup without the full evidence above.

## Other operations

For locks, pools, storage, bulk operations or DDL safety require the corresponding route's
measurements. Do not demand an unrelated plan. A switch to SQL tuning reopens the existing-workload gate.
For new designs, record expected scale, skew, reads, writes and invariants as assumptions.
Return a provisional schema and representative trial only. Require measured plans and
workload costs before endorsing a performance index or claiming capacity.
