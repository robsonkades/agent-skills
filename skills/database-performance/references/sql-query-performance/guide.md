# Execution plan forensics

## Confirm the plan belongs to the incident

Match the statement, target relation, schema, session, bind types, parameter cohort,
time window and prepare mode. Compare the application path with any console replay.
A literal substitution, smaller LIMIT, different isolation or empty fixture can change
the optimizer's problem. Record instrumentation overhead and evidence provenance.

Require runtime counters for tuning. A graphical plan, XML file, estimated cost,
plan hash or history entry alone cannot establish executed work. With estimates only,
identify the suspected operation and request the corresponding actuals. Stop there.

## Reconstruct the work

1. Start at the slow request. Split CPU, waits, fetching and connection time. A cheap
   statement invoked 400 times and an inner node executed 400 times require different fixes.
2. Find the first consequential estimate error walking from the leaves toward the root.
   Compare estimated and actual rows on the **same execution basis**. Account for partial
   consumption under LIMIT, EXISTS, short-circuiting and branches never executed.
3. For each suspect operator record its ID or path, inputs, estimate, actual output,
   executions, access condition, residual filter, reads, time, memory and spill evidence.
   Mark counters unavailable when the engine does not expose them.
4. Apply the engine's counter rules. Do not multiply totals by loops or add inclusive
   parent and child costs. Parallel worker time can exceed wall time. Distinguish rows
   examined, emitted, transferred and consumed.
5. Trace how the excess work affects the target metric. Identify the downstream join,
   lookup, sort, grant or lock footprint that would change if the suspected cause vanished.

| Red flag                    | Test before deciding                                                        | Reject this shortcut               |
| --------------------------- | --------------------------------------------------------------------------- | ---------------------------------- |
| Broad scan, few output rows | Input rows, early exit, buffers, width, predicate and cheaper eligible path | Every scan needs an index          |
| Seek scans many entries     | Range boundaries versus residuals, rows read versus returned                | Seek proves efficiency             |
| Repeated nested-loop inner  | Outer rows × actual inner work per execution, cache locality                | Replace all loops with hash joins  |
| Lookup dominates            | Actual lookup executions, reads, projected width and existing keys          | Include every projected column     |
| Large estimate error        | First divergence, sample quality, correlation and bind reuse                | Refresh everything or add an index |
| Sort or hash spills         | Spill bytes/passes, row width, grant and simultaneous operators             | Raise memory globally              |
| Plan stable, elapsed rises  | Compare waits, CPU, volume, cache, locks and client consumption             | Force the old plan                 |
| Missing-index suggestion    | Compare existing prefixes, omitted write costs and workload coverage        | Execute generated DDL              |

## Discriminate skew, statistics and reuse

Compare common, rare, high-volume and empty cases with the same statement and bind types.
Capture plan identity, parameter visibility at compile and runtime, actual input rows,
reads, CPU, elapsed time and waits for each. Preserve settings and repeat after realistic
warm-up. Do not clear the shared plan cache.

- If actual volume grows while work per useful row stays stable, test whether the result
  contract itself accounts for the latency.
- If a reused plan does disproportionate work on one cohort, compare an authorized
  isolated specialization for that cohort. Check the other cohorts and compilation CPU.
  A fast second execution can reflect warmed data.
- If estimates drift after load or churn, inspect the statistic used, collection time,
  changed rows, sample and histogram. Fresh marginal statistics can miss correlation.
  Test a targeted statistics change separately from a new access path.
- If estimates match and work is excessive, inspect positioned predicates, residuals,
  join multiplicity, ordering and projection. A statistics refresh cannot add navigation.

## Build a falsifiable comparison

Record one baseline row per parameter cohort and one row after the single change.
Use the engine guide's capture procedure and an uninstrumented end-to-end replay.
Alternate baseline and candidate runs where practical. Recheck semantics, latency tails,
work per successful call, failures and throughput at the same offered load.

Example of counter interpretation only, using PostgreSQL serial execution.
`actual rows=3 loops=400` with `shared hit=1996` means approximately 1,200 output rows
and 1,996 hits. It establishes neither 798,400 hits nor 400 application round trips.
A proposed fix must predict which measured work falls and what observation disproves it.
