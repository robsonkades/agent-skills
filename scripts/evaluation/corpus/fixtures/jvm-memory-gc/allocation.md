Which experiment should come first? Two matched 20-minute G1 windows on the same
HotSpot build, quota, fixed workload and payloads complete 1000 requests/s without
errors. Allocation counters rise from 100 to 400 MiB/s, weighted JFR samples and
a controlled replay attribute the extra 300 MiB/s to an unused duplicate serialization.
Post-cycle floor stays at 450 MiB and cgroup peak at 1.4 GiB. GC stops rise from
1% to 5% and overlap the excess request delays. P99 rises from 80 to 140 ms against
100 ms. The new second call `serialize(copy)` is pure and its result discarded.
Should a canary remove that call before any collector change?

Use the Boolean field `reduceAtSource`.
