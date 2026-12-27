# Bound the blast radius

Trace only edges that can change the verdict. Start with the violating file, module,
published artifact, schema or behavior. Follow incoming consumers through the affected
contract until a tested isolation boundary stops propagation.

| Claim                  | Minimum evidence                                                          | Reject this shortcut                   |
| ---------------------- | ------------------------------------------------------------------------- | -------------------------------------- |
| Build dependency       | Source import, module descriptor or resolved graph with version and scope | Shared repository or parent version    |
| Coordinated release    | Supported version pairs, failed independent rollout or binding policy     | Frequent co-deployment                 |
| Runtime dependency     | Required result, trace and isolated delay or absence test                 | A single successful call               |
| Data ownership         | Table or invariant, effective writer roles, jobs and writes               | Same server or schema name             |
| Semantic compatibility | Consumer behavior and retained payloads under supported versions          | Matching field names or generated DTOs |

- Keep source, runtime, deployment, activation and rollback dependencies separate.
  A synchronous call can require a peer at runtime while allowing independent releases.
  A queued request can still need a reply to complete.
- Record alternatives and quorums. Test simultaneous loss of required alternatives when
  single failures are tolerated. Check cache expiry, restart and recovery if relevant.
- For a published change identify compile, binary, packaging and rollout impact separately.
  Include delayed consumers, retained events and old readers eligible for rollback.
- Record confirmed edges, hypotheses and missing evidence. NEVER infer a release unit or
  mandatory service extraction from a graph count, ratio or co-change frequency.

Return the directed path, affected versions and owners, protected outcome, failure
scenario, verified containment or missing test, and the evidence that would change
the conclusion. Carry the result into severity review without inventing policy.
