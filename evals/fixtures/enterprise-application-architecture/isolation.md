A single team owns a modular order system. Peak is 60 submissions/s and current p99
is within target. A binding processor contract now requires payment credentials and
payment execution to run in a separately deployed, independently patched process.
The order runtime must have no access to the credentials. No external gateway
already implements this separation. Other modules have no such restriction.
Checkout may show a pending payment for ten minutes. There is no replay requirement.

Design the smallest change. We could split all modules now or keep the current deployment
and make the payment classes private. State what would block a safe rollout.

Does the stated requirement force a separate deployment? Return the boolean
`needsSeparateDeployment`.
