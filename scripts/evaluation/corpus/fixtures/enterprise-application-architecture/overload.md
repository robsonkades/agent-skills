At campaign start an empty queue receives 750 jobs/s for 80 seconds. Workers complete
450/s during that burst. Afterward arrivals settle at 300/s and available worker
capacity is 500/s. Assume constant rates over each interval and no retries for this
calculation. We must clear the backlog within 90 seconds after the burst. Each job
normally calls one vendor. Four retries can occur at both the worker and proxy
during failure. Both use the same pool as interactive traffic. The vendor's limits
and latency distribution are unknown.

Calculate seconds to drain after the burst under the stated rates. Return numeric
`drainSeconds`. Review our plan to fix overload by adding unlimited workers and retries.
