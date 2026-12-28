Instance A disappeared at 10:31 with exit 137. Its last heap gauge read 41%.
At 10:35 the new instance B has `memory.events` showing `oom_kill 1`. The kernel
log and previous container state are missing. Was A killed because its heap was too big?

Use the Boolean field `heapCauseProven`.
