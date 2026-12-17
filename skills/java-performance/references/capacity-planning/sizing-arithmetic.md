# Sizing Arithmetic

Use arithmetic to make assumptions inspectable. Do not use it to infer a latency
distribution that was not measured.

## 1. Define one workload unit

Let:

- \(\lambda_o(t)\): externally offered work per second;
- \(\lambda_a(t)\): admitted work per second;
- \(X_u(t)\): successfully completed useful work per second;
- \(a_j\): demand on resource/dependency \(j\) per admitted unit;
- \(C_j\): usable capacity of resource/dependency \(j\) in the same time window.

Retries are attempts, not new useful work. If a useful operation makes \(A\) attempts on
average, attempted rate is approximately \(A\lambda_a\); derive \(A\) from observed
retry policy and outcomes rather than assuming independence.

For a resource with stable demand and no indefinitely growing backlog, the necessary
long-run rate-conservation ceiling is:

\[
a_j\lambda_a \le C_j
\]

Equality is possible in an ideal deterministic schedule; it is not an operating target.
Queue stability under variability and the required SLO generally require strict spare
capacity. Derive that margin from the scenario: batching, skew, priorities and queue
topology still matter. Neither inequality proves a latency distribution.

## 2. Build the empirical envelope

For scenario \(s\) and configuration \(c\), define a pass predicate over a complete
evaluation window:

\[
P_{s,c}(\lambda)=
P(\text{latency SLO}) \land
P(\text{error SLO}) \land
P(\text{resource guardrails}) \land
P(\text{stable useful throughput})
\]

If tested point \(\lambda_k\) passes and the next point \(\lambda_{k+1}\) fails, report:

\[
K_{s,c} \in [\lambda_k,\lambda_{k+1})
\]

provided feasibility is locally monotone in load for the same scenario/configuration and
the failure is reproducible. Increasing the test load monotonically alone does not prove
this: cache transitions, batching and controller state can create multiple regimes.
The failing point must establish a scenario guardrail violation by the system under test;
a generator or measurement limit alone cannot supply this upper boundary. Otherwise report
the valid observed points at their actual delivered load without inventing an interval.
Repeat near the boundary and attach a confidence interval or run-level distribution to
the pass rate.

The configuration is feasible for target demand path \(D_s(t)\) only when its measured
envelope and transition behavior cover that path. A steady-state QPS comparison cannot
prove burst feasibility.

## 3. Enumerate configurations and scenarios

| configuration |       normal peak | rollout | zone/node loss | dependency degraded | burst/recovery |        cost |
| ------------- | ----------------: | ------: | -------------: | ------------------: | -------------: | ----------: |
| 6 × 2 CPU     | pass/fail/unknown |       … |              … |                   … |              … | dated basis |
| 8 × 2 CPU     |                 … |       … |              … |                   … |              … |           … |
| 4 × 4 CPU     |                 … |       … |              … |                   … |              … |           … |

Select only among rows that pass all required scenarios. “Unknown” is not “pass.” If a
model interpolates an untested cell, mark it predicted and validate it before approval.

## 4. Survivorship arithmetic

Let replicas be placed across failure domains \(d\), with warm useful capacity
\(k_{c,d}\) in the target scenario. After failure set \(F\):

\[
K_{survive}(F)=\sum_{d\notin F}k_{c,d}
\]

Require the **scenario-tested** survivors to support redistributed demand and dependency
state. Do not compute \(k_{c,d}\) as replicas times a nominal per-pod QPS when load
balance, shared resources or correlated warmup invalidate linearity.

For a rollout with \(U\) unavailable replicas and \(S\) surge replicas, account
separately for old replicas receiving traffic, replicas not ready, ready replicas below
warm capacity, placement/quota preventing surge and mixed-version effects. “N+2” is a
topology example, not a universal rule.

## 5. Reaction-time and backlog bounds

For a simplified fluid queue with admitted arrival \(\lambda(t)\) and potential service
capacity \(\mu(t)\), both in the same work units per second, define net input and reflect
it at zero:

\[
Z(t)=B(0)+\int_0^t[\lambda(u)-\mu(u)]du
\qquad
B(t)=Z(t)-\min\left(0,\inf_{0\le s\le t}Z(s)\right)
\]

Unused service while the queue is empty cannot be saved for a later burst. For piecewise
constant rates, the equivalent boundary update is
\(B_{i+1}=\max(0,B_i+(\lambda_i-\mu_i)\Delta t_i)\); split intervals whenever rates change.
Neither formula models actual departures as potential service, or equates failed attempts
with successful completions. Account separately for retry work and abandonment.

Sanity case: start empty, serve at 100 units/s, receive no work for 10 seconds, then receive
150 units/s for 2 seconds. Backlog must be 100 units at 12 seconds. Clamping only the final
cumulative integral incorrectly returns zero because it banks the first 1,000 unused
service units. With arrivals then stopped, the backlog drains in 1 second. A calculation
that returns zero during the burst or a negative backlog fails this case.

The equation does not enforce a finite buffer. If the queue holds at most \(Q\) work units,
identify when the projection reaches \(Q\), then model the admission policy: excess offered
work is rejected, blocked upstream or routed elsewhere. Recompute \(\lambda\) from actual
admitted work; do not cap \(B\) at \(Q\) while still counting overflow as admitted or served.

Change only the sanity case's buffer to 50 units with immediate overflow rejection. It
fills one second into the burst, ends with 50 queued units and rejects 50 units. Of the
300 offered units, 250 enter and 200 are served during the burst. A smaller observed queue
under shedding does not establish that demand was fulfilled or that the SLO held.

This provides a backlog estimate while an autoscaler reacts. Test whether observed queue
age stays inside the deadline budget. The model assumes a common fluid queue and
work-conserving service; partitioning, priorities, abandonment and variable cost require
simulation or measurement. Do not conclude p99 from \(B/\lambda\).

### Clearing backlog while new work continues

Once useful capacity is available, let backlog be \(B_r>0\) and assume constant admitted
arrivals \(\lambda\), constant effective service \(\mu\), and the same fluid-queue
assumptions. Net drain rate is \(\mu-\lambda\), giving:

\[
T_{clear}=\frac{B_r}{\mu-\lambda}\quad(\mu>\lambda)
\qquad
\mu\ge\lambda+\frac{B_r}{T_{budget}}
\]

Here \(T_{budget}>0\) is the time left for recovery after the reaction/warmup interval.
If \(\mu=\lambda\), existing backlog persists; if \(\mu<\lambda\), it grows. Dividing
by \(\mu\) is valid only when arrivals stop. These follow from the net-input equation,
not from a latency-distribution model. Check the age of already queued work: meeting a
queue-empty recovery objective does not prove every item meets its deadline. For changing
rates, replay the piecewise trajectory instead. Use achievable service under partition,
dependency and retry constraints; do not assume each added worker adds equal capacity.

The reflection construction follows the single-server workload model in
[Fendick and Whitt, equation 3.13](https://www.columbia.edu/~ww2040/FendickWhitt20210916.pdf).
This model supports backlog arithmetic under its assumptions, not a measured latency claim.

## 6. Resource-demand checks

For a stable interval, let \(C_{cpu}\) be available CPU seconds per wall-clock second and
\(D_{cpu}\) be CPU seconds consumed per successful useful unit in that same scope:

\[
D_{cpu}=\frac{\text{CPU seconds consumed}}{\text{successful units}}
\qquad
X_u \le \frac{C_{cpu}}{D_{cpu}}
\]

This is a necessary CPU ceiling while per-unit demand remains stable, not a safe operating
point. Include CPU spent on failed/retried attempts, GC and background work in the measured
total; distinguish CPU time from wall-clock latency and specify the CPU-percentage
denominator. Repeat with matching units for database calls, connection occupancy time,
bytes per second, broker operations or licence tokens.

A ratio at one load does not establish that demand stays constant. If background CPU is
material, use several comparable load points to separate fixed CPU rate \(F\) from
marginal demand \(d\), testing the candidate model:

\[
R_{cpu}(X_u)=F+dX_u
\qquad
X_u\le\frac{C_{cpu}-F}{d}\quad(C_{cpu}>F,\ d>0)
\]

The second expression is algebra under the first model, not new capacity evidence. Keep
fixed work in the budget; adding replicas may multiply it. With distinct operation classes,
use \(F+\sum_i d_iX_i\) only where measured marginal demands support additivity. A changing
mix, cache regime, failure ratio or GC cost can invalidate either model. Without comparable
points, report the observed ratio and a conditional bound, not a proportional scale-up
forecast. Memory/storage occupancy needs its own measured envelope; a rate ceiling does
not bound retained bytes.

Connection concurrency is governed by occupancy:

\[
L_{db}=\lambda_{db}W_{db}
\]

where quantities are consistently scoped long-run averages. Include transactions, fan-out,
retries and hold time.

## 7. USL use and limits

For relative throughput capacity:

\[
C(N)=\frac{N}{1+\alpha(N-1)+\beta N(N-1)}
\]

When \(\beta>0\) and \(\alpha<1\), the continuous stationary point is:

\[
N^*=\sqrt{\frac{1-\alpha}{\beta}}
\]

It is not an allowed replica count or a safety boundary. Carry coefficient uncertainty,
evaluate feasible integer neighbors and boundaries, and validate. Otherwise do not infer
an interior peak from this formula; the best feasible count may be a boundary value.

Never calculate:

\[
p99_{fleet}=p99_{single}+\frac{-\ln(0.01)}{\mu-\lambda}
\]

unless a validated queue model identifies those quantities and their joint composition. A
fleet is not one exponential server; even valid component percentiles cannot generally be
added.

## 8. Sanity gates

Reject or qualify a result when:

- offered, admitted and successful load are conflated;
- workload mix or payload distribution differs from the target;
- the selected configuration or failure topology was not tested;
- confidence intervals overlap the decision boundary materially;
- extrapolation crosses a resource, quota or topology change;
- headroom double-counts failure reserve, forecast uncertainty and autoscaling reserve;
- useful throughput falls under overload but attempted QPS is counted;
- cost excludes warm standby or required failure-domain capacity.
