# Verify gate sensitivity and compatibility

## Prove detection before claiming enforcement

| Case               | Require                                                          | Reject                                                     |
| ------------------ | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| Known compliant    | Selected subjects and expected success                           | Zero discoveries, disabled counters or empty data          |
| Intended violation | Specific failed assertion, reported identity and policy response | Setup, syntax, compilation or unrelated validation failure |
| Missing evidence   | Explicit INCONCLUSIVE or coverage failure at the gate            | Skipped or partial run counted as a pass                   |
| Restored compliant | Expected success on the corrected inputs                         | Baseline reset or a weakened assertion                     |

Use a disposable fixture or equivalent recorded evidence. For an existing gate reuse
a matching sensitivity run. In review-only mode specify the unrun experiment. Verify
the candidate under review separately from the fixture used to prove the detector.

## Contract and schema gates

1. Inventory the consumers, providers, formats and supported combinations from deployed
   and rollback versions. Include retained event writers and replay horizons. An adjacent
   schema diff cannot establish transitive compatibility.
2. Pin the released contract and candidate from independently identified artifacts. Declare
   compatibility direction. For a supported old consumer, test the new provider with that
   consumer. For a rolling upgrade test the old provider with the new consumer when reachable.
3. Run the project's format-aware compatibility checker in the required direction. Then
   exercise provider conformance, real consumer decoding and business assertions.
   For events serialize using the actual writer and run the reader against representative
   retained payloads. Check unknown fields, required fields, enums, units and defaults.
4. Fail on an observed incompatible supported pair. Treat absent versions, unexecuted
   interactions or unknown configuration as missing coverage. Report the exact field,
   change, broken pair and minimal compatible adjustment.

Example CI loop for an existing repository with a reviewed tab-separated supported-pair
inventory and an executable adapter that runs the schema and consumer checks. Substitute
the actual adapter, pin the pair inventory and assert test discovery inside the adapter.

```sh
set -eu
: "${PAIR_CHECK:?}" "${SUPPORTED_PAIRS:?}"
count=0
while IFS="$(printf '\t')" read -r reader writer || [ -n "$reader$writer" ]; do
  test -n "$reader" && test -n "$writer" || exit 2
  "$PAIR_CHECK" "$reader" "$writer" </dev/null || exit 1
  count=$((count + 1))
done < "$SUPPORTED_PAIRS"
test "$count" -gt 0
```

Exercise a compatible fixture, a removed required field and an unchanged schema whose
money unit changed. The behavior test must catch the last case. Omit a supported peer
to prove the coverage check fails. Reject a mocked client that never invokes the production
decoder. For HTTP rejection tests, satisfy unrelated validation and access preconditions.

## Runtime claims

Use the real boundary for promised effects. For atomicity inject a fault after the first
write without an outer test transaction and inspect durable state independently. For a
query budget prove live counters, control caches and consume the result. For a concurrency
invariant force the relevant conflicting schedule, bound waits and verify committed state.
Delegate mechanism design. Report only the tested conditions.
