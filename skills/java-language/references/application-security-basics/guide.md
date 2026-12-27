# Java trust boundaries

Read when Java code accepts external selectors, handles sensitive values, generates
tokens or emits diagnostics. Identify who controls the input, the privileged operation,
who owns authorization and every output sink. Use synthetic data only.

## Block unsafe defaults

- Enforce authorization at the protected operation on every reachable path. Bind the
  decision to the correct actor, resource and state transition. Deny unknown actions.
  An earlier check may become stale before mutation. Route configuration, Spring
  encoders, filters and method interception to `spring-boot`.
- Use `SecureRandom` for unpredictable tokens under an established policy. Never seed
  it with fixed values, timestamps or counters. BAN `Random`, `ThreadLocalRandom`,
  `Math.random()` and homegrown credential schemes for secrets. Use the approved
  provider for credential verification and migration. Never log credentials or hashes.
- Keep raw secrets out of exceptions, generated record rendering, interpolated messages,
  nested collection output and serialization. A redacted `toString()` leaves accessors
  and serializers exposed. Bound diagnostic data and handle line breaks at the sink.
  Avoid unnecessary copies. Clearing a buffer cannot erase earlier immutable strings.
- Never let a payload select an arbitrary class, executable or unrestricted path.
  Map allowed external identifiers to trusted operations. Use parameter binding and
  context-specific encoders. Respect the destination's symlink and access policy.
- Set input and expansion limits before materializing a graph. Preserve authenticated
  failure semantics. Never publish partially verified data or reinterpret verification
  failure as normal absence.

## Verify

Exercise a permitted case, a denied case via an alternate entry point and inputs at
and beyond the bound. Assert rejected requests cause no protected side effect. Trace a
synthetic marker and hostile newline through normal output, failures, events and logs.
Report sinks and framework paths that could not be tested. Never use real credentials
or contact a service just because a log or example mentions it.

[SecureRandom API](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/security/SecureRandom.html)
