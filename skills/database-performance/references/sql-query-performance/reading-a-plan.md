# Reading an execution plan

Use this as a reading structure, not a mandatory diagnostic order. Start from the relevant
supplied evidence; a known wait or expensive operation need not restart a statistics-first review.

## 1. Is this the plan for the statement that runs?

Check whether the evidence represents the requested execution:

- **Literals substituted for parameters.** The optimiser can use a literal's actual value to
  estimate selectivity, and cannot do the same for a parameter it has not seen. The two plans can
  legitimately differ. A custom/specialized plan may see the same value as a literal; inspect
  actual parameter types, prepare mode, settings and plan before rejecting or accepting that comparison.
- **A different data volume or distribution.** Plan choice is a function of the statistics, so a
  plan taken against a development schema answers a different question.
- **An estimated plan rather than an executed one.** It carries no actual row counts or timings,
  but can support an access-path or semantic hypothesis. Do not label estimates as observations;
  missing actuals do not erase independently supported findings.

Availability and instrumentation prerequisites depend on engine/version. Typical forms:

| Engine     | Estimated      | Executed, with actuals                      |
| ---------- | -------------- | ------------------------------------------- |
| PostgreSQL | `EXPLAIN`      | `EXPLAIN (ANALYZE, BUFFERS)`                |
| MySQL      | `EXPLAIN`      | `EXPLAIN ANALYZE`                           |
| SQL Server | estimated plan | actual plan / `SET STATISTICS PROFILE ON`   |
| Oracle     | `EXPLAIN PLAN` | `DBMS_XPLAN.DISPLAY_CURSOR(... 'ALLSTATS')` |

Reading an existing cursor plan avoids rerunning the statement. `EXPLAIN ANALYZE` runs it.
Even collecting an estimate can have [side effects in MySQL](../mysql-innodb-performance/concurrency-plans-replication.md#plans-and-optimizer-evidence)
when a subquery calls a stored function. Check the exact SQL and bound authorized work by
time and resources. Oracle cursor actuals require statistics collection and the correct cursor/child. Other
engines also have version/statement restrictions. A smaller bound or added LIMIT changes the
optimizer problem and is not the original workload. Existing execution evidence or estimates with
explicit limitations can be the right next step; rollback cannot undo all external/sequence effects.

## 2. Estimated rows against actual rows

Estimates influence join order, algorithms and access paths, alongside legality and cost models.
An inaccurate estimate can explain a poor choice; it does not exclude another optimization problem.

Large divergence is a clue, not a universal tenfold threshold or proof of the bottleneck.
Read it bottom-up to locate an early divergence, checking loops, partial execution and downstream
effects before attributing every later choice to it.

Candidate causes; choose the next check from the evidence rather than this list's position:

1. **Stale statistics.** The distribution the optimiser is reasoning about is not the one on
   disk. Inspect freshness/sampling when relevant; a scoped statistics refresh has load/plan effects
   and must be an authorized experiment.
2. **A predicate the optimiser cannot estimate** — a function result, a correlated subquery, a
   parameter whose value is unknown at plan time, or a comparison across columns of the same
   table. The estimate may use available statistics, expression support or a fallback heuristic;
   which method applies depends on the engine/version and predicate, not one universal fixed guess.
3. **Correlated predicates.** If `city = 'Porto Alegre' AND state = 'RS'` is estimated as independent
   despite correlation, the result can be underestimated. Inspect existing multi-column statistics
   and whether their type supports this predicate. PostgreSQL 17 dependency statistics, for example,
   have restrictions on constants/equalities; they do not repair every expression, range or join estimate.
4. **Plan reuse across parameter values with different selectivity.** A generic plan or one
   specialized for another value may fit poorly. Neither selection nor prior reuse proves it was
   optimal for an earlier value. PostgreSQL 17 distinguishes custom and generic plans; inspect the
   actual prepared execution rather than assuming every parameter is invisible or every plan is sniffed.

## 3. Which operation actually costs

Use documented exclusive timing where available. PostgreSQL 17 reports actual rows and node
times as per-loop averages. Multiply by loops to estimate total rows and node time, allowing
for rounding and parallel work. [Buffer counts](https://www.postgresql.org/docs/17/sql-explain.html)
already cover all loops. For example, a serial scan with `rows=3 loops=400` and
`shared hit=1996` produced about 1,200 rows with 1,996 shared buffer hits. Parent counters
and timing include child work. Adding them again double-counts it.
Rows produced can be tiny for an expensive aggregate/filter; inspect input rows, reads, spills,
rechecks and waits instead of ranking by output count. LIMIT/EXISTS can stop a node early.

Two useful shapes to inspect when executions multiply work:

- **A per-row lookup back to the table.** An index gave the engine row identifiers; it now
  fetches rows. The cost depends on pages, locality, batching and cache state, not a fixed row
  threshold. A small per-execution operation can become costly when repeated; read the loop count.
- **A join whose inner side is re-executed per outer row.** Same arithmetic. The per-execution
  cost is trivial and the number of executions is not.

Always read the **number of executions or loops** alongside the per-execution cost. A plan
without it invites reading a 10,000× repeated operation as a cheap one.

## 4. The access path, named plainly

| What it does                                 | Common names                                                        |
| -------------------------------------------- | ------------------------------------------------------------------- |
| Scan table or clustered data pages           | seq scan, full table scan, table scan, clustered index scan         |
| Traverse an index or seek a range            | index scan, index range scan, index seek, ref/range                 |
| Obtain projected values from an index        | index-only scan, covering index, "using index"                      |
| Fetch table rows located by an index         | key lookup, table access by index rowid, rowid lookup               |
| Group candidate tuple locations by heap page | PostgreSQL bitmap heap scan; inspect lossy rechecks and heap blocks |

All paths can be correct. PostgreSQL bitmap access visits heap pages in physical order rather
than doing a random fetch for every candidate; an index-only plan may still perform heap fetches.

## What a plan cannot tell you

- **Whether the query should exist.** Four hundred loops inside one statement can come from
  a single join. For 400 separate calls in one request, distinguish retries, handwritten
  loops, deliberate work and [ORM fetching](../orm-fetch-and-batching-performance/guide.md)
  using traces. Statement cost and call amplification can coexist.
- **How long it will take under concurrency.** Plans are per-statement; contention, locking and
  the connection pool are elsewhere.
- **Whether the data read came from memory or disk.** Ask the engine for buffer or I/O statistics
  explicitly, and state which state you measured in.
  A database buffer miss/read can still hit the OS cache; it does not prove physical device I/O.

Source: [PostgreSQL 17 EXPLAIN semantics](https://www.postgresql.org/docs/17/using-explain.html).
See also [PostgreSQL 17 prepared plans](https://www.postgresql.org/docs/17/sql-prepare.html) and
[extended statistics and their limits](https://www.postgresql.org/docs/17/planner-stats.html), plus
[the configurable cost scale](https://www.postgresql.org/docs/17/runtime-config-query.html#RUNTIME-CONFIG-QUERY-CONSTANTS).
