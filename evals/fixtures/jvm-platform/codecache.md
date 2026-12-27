HotSpot 25, same PID throughout. At 10:00 Compiler.codecache reported compilation enabled, stopped_count=0. At 10:05 the VM warned that the profiled code heap was full and compilation disabled. At 10:06 compilation was enabled with stopped_count=1 and restarted_count=1. There is free space in the non-profiled heap. Did compilation stop during this window?

Use the Boolean field `stopObserved` for your answer.
