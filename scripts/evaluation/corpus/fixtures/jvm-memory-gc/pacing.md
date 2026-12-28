A Shenandoah service on HotSpot 25 uses SATB and Adaptive. Requests slow
during a burst. A `gc,stats` line reads `Pacing 44960 us`. Later the collector
reports a degenerated collection during evacuation. We have no per-thread waits
or free-set data. Should we disable pacing to fix 45 ms of request latency?

Use the Boolean field `disablePacing`.
