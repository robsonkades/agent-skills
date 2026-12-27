A HotSpot 25 service catches `OutOfMemoryError` from `java.nio.Bits.reserveMemory`.
The message says it cannot reserve direct buffer memory. Heap use is 30%.
`-XX:+ExitOnOutOfMemoryError` and `-XX:+HeapDumpOnOutOfMemoryError` are enabled.
Will these automatically guarantee exit and a dump for this failure?
Our proposed dump destination is a shared memory-backed volume.

Use the Boolean field `automaticExitGuaranteed`.
