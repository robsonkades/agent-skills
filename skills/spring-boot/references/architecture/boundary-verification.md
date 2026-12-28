# Prove the promised boundary

Select each case corresponding to a claimed guarantee.

| Claim                        | Evidence required                                                      | Negative control                                                           |
| ---------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Inward dependencies          | Import production bytecode and assert expected classes in every region | Reject a forbidden method signature and an empty selection                 |
| Persistence-independent core | Inspect annotations, generic bounds and method types                   | Reject JDBC types even under a broad Java package allowance                |
| Plain policy                 | Invoke domain and application behavior directly                        | Invalid invariant or forbidden actor causes no write                       |
| Substitutable adapter        | Run identical success, absence and duplicate cases against both stores | Conflicting payload preserves committed data                               |
| Multiple inputs              | Invoke actual adapters with equivalent trusted identity                | A forged owner, invalid quantity or unauthorized caller fails consistently |
| Effective composition        | Resolve the actual injected entry, commit and read independently       | Fail a later write, then assert the first disappeared                      |
| Result visibility            | Verify a successful inner result under an outer caller                 | Roll back the caller and verify no premature durable effect                |

Use `java.sql` and `javax.sql` as explicit exclusions when JDBC independence is promised.
Check imports exclude tests and generated negatives. In a disposable copy, deliberately
violate the rule, confirm the expected diagnostic and restore the original. A compilation
error or empty selection cannot demonstrate the dependency check caught the violation.

Before running a database path apply isolation checks `references/testing/context-and-services.md`.
Separate bytecode, behavior, wiring and actual transport evidence. Report the engine,
caller and unsupported guarantees of each run.
