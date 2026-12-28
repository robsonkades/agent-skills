A Linux pod restarted with exit 137. G1 on Temurin 21, effective Xmx 2 GiB, leaf limit 3 GiB. Post-cycle heap stayed near 750 MiB while process RSS rose from 1.7 to 2.8 GiB. After restart memory.events shows oom_kill 1 with no earlier sample. NMT was off. Should we raise Xmx?

Use the Boolean field `increaseHeap` for your answer.
