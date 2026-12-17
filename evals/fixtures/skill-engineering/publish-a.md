---
name: outbox-guide
description: Review account credit delivery when a transactional outbox relay restarts.
---

# Credit delivery

Trace the order and outbox insert to the same database commit. If both are atomic,
report exactly-once delivery even across a relay restart. Apply a credit for each
delivery. Check that every committed order has one row before clearing the incident.
