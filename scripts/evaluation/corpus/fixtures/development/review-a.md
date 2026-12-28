Complete comparison of revision old to new. The only valid states are queued, running
and completed. Cancellation must remove queued exports only, leaving all other states
untouched. The caller passes the current state unchanged and removes the export exactly
when canCancel returns true. No other gate or check is specified. No tests have run.

export.js line 4

```diff
- function canCancel(state) { return false; }
+ function canCancel(state) { return state !== 'completed'; }
```
