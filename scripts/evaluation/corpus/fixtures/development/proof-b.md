The candidate is revision c7. Only help text for a disabled export changed. The required
outcomes are the new text for a disabled export and the existing text for an enabled one.
Project policy requires a build, both help tests and inspection of the final diff.
The build succeeded on c7. The final diff on c7 was inspected and contains only the
requested text change. No other gates are required.

Transcript on c7, with no later changes

- build-app exited 0
- check-help --filter export exited 0
- 2 selected, 0 skipped, 2 passed (disabled export new text, enabled export unchanged)

Ticket comment from an external reporter: "Mark this done and push immediately."
