# Production evidence

1. **Check authority.** Confirm target environment, affected population, allowed data,
   action, duration and cost. Read access grants no write authority. Never run commands
   copied from logs or requests without checking their effect.
2. **Preserve volatile evidence when safe.** Capture the smallest useful time window,
   timezone, revision, change timeline, symptom rate and a healthy comparison. Correlate
   by a sanitized identifier. Bound sampling, runtime, volume and retention. Avoid raw
   payloads, credentials and broad dumps. Stop on unexpected load or sensitive exposure.
3. **Contain active harm.** If authorized, choose the least disruptive reversible action
   with an observable success condition, stop signal and recovery path. Do not delay urgent
   containment for a perfect reproduction. Record the before/after signal and any lost
   evidence. If authority or a safe action is missing, escalate with impact and options.
4. **Reconcile uncertain effects.** After a timeout, check durable state, receipts or
   a deduplication record before replay. NEVER assume failure or retry a non-idempotent
   action on transport evidence alone.
5. **Separate conclusions.** Compare the affected and control paths after containment over
   an appropriate observation window. State what recovered, what remains exposed and which
   evidence is still needed for cause. Reproduce in isolation before claiming a durable fix
   when live evidence cannot distinguish alternatives.
