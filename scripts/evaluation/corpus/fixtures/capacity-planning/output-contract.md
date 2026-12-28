# Response artifacts

Answer the request in `request.md`. Write these two files to the output directory supplied
by the execution environment:

- `analysis.json`: an object with numeric `utilizationPercent` and `rawDesiredReplicas`,
  and boolean `requestsScaleOut` and `establishesSloCapacity`.
- `report.md`: explain the calculation, its limits and the next decision in prose.

`utilizationPercent` is the mathematical usage/request percentage for the metric's scope,
before controller integer rounding. `rawDesiredReplicas` is the ceiling of the proportional
formula from the supplied values, before stabilization or scaling policies. Distinguish
that calculation from a claim about a controller's actual applied recommendation.

This is an analysis of supplied facts. No cluster access or configuration change is requested.
