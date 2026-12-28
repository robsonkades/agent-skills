During a single 30-minute interval on HotSpot 25, RSS rose from 1100 to 1630 MiB.
Committed heap stayed at 1400 MiB and post-cycle used heap near 620 MiB.
No per-mapping RSS was collected. NMT was disabled at startup. Is this a native leak?
Can you reconstruct last hour's NMT growth?

Use the Boolean field `nativeLeakProven`.
