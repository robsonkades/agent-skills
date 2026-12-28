# Configuration and composition

Start at the failing consumer. Trace its actual application class, active profiles, imports,
scan roots, exclusions, bean names, types, qualifiers and scope. Compare the failing
runtime with the test or profile that succeeds.

## Mandatory routes

- For missing or competing beans, starters, binding, profiles or overrides read
  [binding and conditions](binding-and-conditions.md).
- For initialization, shutdown, task execution or scheduling read
  [lifecycle and execution](lifecycle-and-execution.md).
- For management, telemetry or propagated diagnostic context read
  observability `references/observability/guide.md`. For listener timing or transactional work
  read transactions and events `references/transactions-and-events/guide.md`.

## Decide and verify

1. Distinguish absence from the runtime classpath, absent registration, failed conditions,
   failed construction and ambiguous selection. Follow the cause chain to the first failing
   dependency. NEVER hide a cycle with global overriding or blanket lazy initialization.
2. If two candidates are alternatives, qualify the consumer or establish a real default.
   If they are duplicates, remove the second registration. Check collection injection
   separately. A primary bean does not remove other candidates from a collection.
3. For a missing capability, try supported properties or a customizer before replacing
   auto-configuration. Verify what backs off and which consumers still receive customization.
4. Verify bean identity, count, scope and observable consumer behavior. Use
   `ApplicationContextRunner` for conditions, a real Boot launch for profile precedence
   and the packaged artifact for classpath or launch faults. A successful context alone
   cannot establish the deployed outcome.
