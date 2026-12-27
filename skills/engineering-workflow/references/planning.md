# Planning

## Slice by behavior

Start with the smallest observable outcome that can disprove a risky assumption. Order
dependent changes so each intermediate state remains usable and recoverable. Trace a slice
through the affected boundaries. NEVER split by layer alone if the result cannot be checked.
Separate optional cleanup. Keep a prerequisite with its consumer unless it stands on its own.

## Implementation plan

For a requested plan or an ordered change, use one row per independently checkable slice.

| Outcome and non-goal         | Prerequisite or blocker | Paths or boundaries | Proof and stop condition  | Recovery if needed        |
| ---------------------------- | ----------------------- | ------------------- | ------------------------- | ------------------------- |
| What changes and stays fixed | Fact required to start  | Actual touchpoints  | Check and expected result | How to leave a safe state |

Identify the first executable slice and the integration check across slices. Carry forward
negative requirements. Label unknown paths as provisional. Do not create a tracking file
unless requested or required. A plan request ends at the plan.

## Estimate under uncertainty

Estimate ONLY IF requested. Separate a deadline from a forecast. State units, included work,
comparable observations, dependencies and wait time. Give a range tied to concrete scenarios
and the assumption that moves the upper end. Do not add overlapping durations as serial work.
Without a basis for numbers, identify the smallest measurement that would change the estimate.
Reforecast only affected slices when evidence changes. NEVER turn a forecast into a commitment.
