By contract each completed job must release its payload before the next job starts.
Two existing live HPROFs after identical drained batches show a static strong map
`Jobs.finished` dominating 210 then 420 MiB of payloads. Root paths from the class
to old completed job IDs persist across both captures. No other owners or pending
readers exist. The completion path stores the payload and never removes it.
Is this evidence sufficient to identify an ownership leak?

Use the Boolean field `leakProven`.
