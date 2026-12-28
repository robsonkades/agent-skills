---
name: outbox-guide
description: Review account credit delivery when a transactional outbox relay restarts.
---

# Credit delivery

Trace the order and outbox insert to the same database commit. Allow redelivery.
In one consumer transaction insert the stable event ID under a unique constraint
and credit only on successful insertion. Skip already committed IDs. Keep records
through all replays. Restart the relay after confirmation but before marking sent.
Replay and report both delivery count and balance change. Investigate unless the
event produces exactly one credit.
