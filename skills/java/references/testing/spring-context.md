# Prove test fixture lifetime across classes

Use when a cached test context, service client or test double can outlive its fixture.
For framework-specific configuration report the observed boundary only.

1. Identify the client, endpoint, context key, lifecycle owner and close order.
   Compare profiles, overrides, dynamic inputs, forks and eviction. A new supplier
   result does not invalidate a cached client.
2. Run the same classes together in both orders in one JVM. Capture first failure,
   connection identity, service lifetime, startup counts, cache hits, misses and time.
   Exercise a real operation in the later class.
3. Require the endpoint to live until the last client closes. If a class tears down
   a shared dependency, align ownership or explicitly limit reuse. NEVER rely on a
   fresh process per test to hide a stale client.
4. Reset owned data, journals and stubs separately. Do not race resets or invalidate
   an entire context for changed stub answers. Rebuild ONLY IF irreversible shared
   state can be identified. Preserve genuinely different configurations.
5. Repeat the affected suite. Compare executed cases and measured cost before
   claiming a speedup. Withhold wiring claims when a substitute supplies the result.
