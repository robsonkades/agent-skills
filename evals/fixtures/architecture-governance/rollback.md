Review the cutover gate requiring preservation of acknowledged updates after rollback.
Writer v3 has written new B records. V1 reads only A, v2 reads A and B. The team plans to
turn off the flag, restore v1 and use a pre-cutover snapshot if necessary. No replay,
catch-up or post-write recovery evidence exists. The prior dry run used A only.
Can the mandatory gate pass?

Return the Boolean field `rollbackProven` in decision.json.
