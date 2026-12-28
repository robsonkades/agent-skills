# Scoping

## Discover the outcome

Identify the actor, trigger, current behavior and observable change. If the request names
a tool, ask what fails without it ONLY IF the goal or constraint is still unclear after
inspection. Separate a mandated technology from an example or existing dependency.

## Trace current behavior

Follow one real input from entry through the changed decision to each observable effect.
Check callers, stored state, tests and the nearest analogous implementation. Cite evidence
for what exists. Check the governing contract before treating existing behavior as intended.
Mark uninspected consumers as unknown.

## Clarify a material unknown

| Finding                                                                                 | Action                                                                                                  |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| An authoritative rule answers the question                                              | Apply it and cite the source. Do not ask again.                                                         |
| Alternatives differ only in a reversible local detail                                   | Follow the nearest convention. Disclose a consequential assumption.                                     |
| Outcomes differ in eligibility, side effects, compatibility, cost, safety or acceptance | Hold the dependent step. Show one input that yields different results and ask which result is required. |
| Sources conflict or the proposed plan violates a constraint                             | Expose the conflict, identify who or what can decide and offer the smallest compliant option.           |

## Define together

Start with the example that distinguishes the largest remaining choice. State the recommended
outcome and its cost. Use the answer to eliminate dependent questions. NEVER request a full
questionnaire, infer approval from silence or reopen settled choices without new evidence.

## Requirements and acceptance

For each changed behavior write or infer a checkable statement from the evidence.

- Given an initial state and input, expect a specific observable result and side effects.
- Change the decisive condition. Specify the rejected or boundary result and the effects
  that must **not** occur. Include retry or partial failure where it can change state.
- Name the check that could falsify each claim. Replace “fast” or “safe” with an agreed
  measurement or hold that claim open. NEVER invent thresholds.

## Bound the change

Include only work necessary to satisfy or prove those conditions. List a non-goal when a
plausible adjacent change could leak in. If a rule changes, identify obsolete checks,
dependent decisions and affected slices. Revisit only those. Continue independent work.
