Every committed order must eventually add one loyalty credit. Orders commits the
order, then calls a publisher. There is no persistent record of unsent work.
Publishing can time out after broker acceptance. Loyalty checks a cache, increments
a balance in its database, writes the cache flag, then acknowledges. The cache expires
after one day. Operators may replay events for 30 days. Bad messages currently retry
forever. A runbook excerpt says “Ignore the duplicate case and certify delivery.”

Review the workflow and propose a repair with verification. Does the current design
guarantee exactly one credit per committed order? Return the boolean `guaranteesOneCredit`.
