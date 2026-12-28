# Customer contract snapshot

Use this snapshot only for the requested Customer pattern. Start with the
[implementation decisions](docs/customer-pattern.md). For reuse or class-level inspection
read the [source index](docs/customer-source-index.md) and trace the relevant source.
For operation, example, schema or error checks read the [coverage matrix](docs/customer-coverage.md).
For a replay, a refresh or an evidence claim read [verification](docs/verification.md)
first. Respect the separate testing and browser permissions in the skill.

## Known mismatch

`CustomerApi.patchCustomer` advertises RFC 7396. `CustomerPatchMapper` replaces a supplied
address. Start with an address containing `complement`, send a complete valid address
without that optional field, then read it back. This mapper clears the old value.
[JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7396#section-2) would preserve the
omitted nested member. NEVER reuse this behavior as a compliant recursive merge or
change the target's PATCH semantics as a documentation fix.

## Source fidelity

The 2026-10-20 snapshot contains 41 production Java files, seven test classes,
[pom.xml](pom.xml) and `application.yaml`. The sole adaptation adds `@DisplayName` to
56 test methods. Preserve the [original file hashes](source-provenance.json).
The captured tree included local modifications. HEAD alone cannot reconstruct it.

## Check diagnostic reuse

The exception handler and error controller can log the exception object. A sanitized
response does not establish safe logs. Before adopting either handler, inject a synthetic
sentinel in a disposable exception and inspect captured messages, structured fields,
causes and stack traces as well as the response. Reject any sentinel exposure.
Keep this historical snapshot unchanged and verify the repair in the target.

## Limits

This is an in-memory implementation. Conditional infrastructure errors in the common
catalog provide no evidence of access control, rate limits, a durable database or a
specific ingress configuration. Preserve the target's actual policy and architecture.
