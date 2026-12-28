On HotSpot 25 ZGC, a major collection with cause Allocation Stall lasted 83 ms.
The longest completed GC pause was 0.4 ms. JFR records overlapping 40 ms
`jdk.ZAllocationStall` events for two distinct allocating threads. No other stops
were recorded. Does that establish an 80 ms global pause?

Use the Boolean field `globalPauseProven`.
