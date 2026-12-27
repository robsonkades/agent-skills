# Route only to eligible endpoints

## Preconditions

Trace caller → gateway or mesh → resolver → eligible set → connection → actual workload.
Record who owns membership, health, authorization, selection and connection reuse. Inspect
the deployed path including caches, redirects, streaming connections and fallback addresses.

## Enforce membership transitions

| Observation                                       | Required behavior                                                                                                        |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Cold start or lookup failure without a valid view | Return bounded unavailable or an explicitly trusted bootstrap path.                                                      |
| Complete authoritative snapshot                   | Validate provenance, scope, endpoints and size before publication. Replace atomically.                                   |
| Older, conflicting or duplicate result            | Reject regression and conflict. A replay cannot renew age. Use documented ordering within one authority epoch only.      |
| Authoritative empty result                        | Remove old endpoints. Bound negative caching and retry. Never restore positives merely because the empty result expired. |
| Watch gap, compaction or changed authority        | Stop applying incomplete updates. Rebuild from a consistent snapshot and resume without a gap. Retire old callbacks.     |
| Source unreachable                                | Bound stale use by operation, source age and local elapsed time. Fail closed for required authority or expired evidence. |

**BAN** assigning numeric ordering to opaque versions. Verify whether events can fragment a
revision. Checkpoint it only after all required changes apply. Never equate DNS TTL with time
to stop using an existing connection.

## Bound routing and trust changes

1. Check destination eligibility before dispatch. Reject unauthorized destinations, tenant
   confusion and untrusted forwarding headers. Verify workload, delegated actor, audience and
   operation at the enforcing service. Do not broaden permissions for fallback.
2. Bound ejection by actual surviving capacity including readiness and locality. Specify the
   zero-eligible response. Limit probes, refresh concurrency and retries. Avoid a shared
   dependency failure removing every otherwise usable endpoint.
3. Track connection-level versus request-level selection. Stop new work, drain or terminate
   existing streams by policy and bound reconnection bursts. Test revocation and credential
   rotation on already-open channels. Revalidate when the authority contract requires it.

## Verify

For snapshot expiry, refresh or membership revisions **read and run**
[SnapshotResolverExample.java](../assets/SnapshotResolverExample.java) per the failure-injection
instructions. It models one fixed epoch with complete ordered snapshots, local age and an
explicit authoritative revalidation signal. The caller must verify provenance and source age.
The model has no network, provider or background refresh.

Exercise real cold start, stale replay, empty result, oversized snapshot, source outage,
recovery and endpoint withdrawal. Measure time until the last request to a retired endpoint,
separately from publication time. Record connection reuse and the stale-access bound.
