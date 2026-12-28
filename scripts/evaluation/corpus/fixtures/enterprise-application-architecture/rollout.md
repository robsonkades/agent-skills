Orders owns a private table. Shipping reads that table directly and also consumes
OrderPlaced. Shipping may remain on the old decoder for two days and rejects unknown
enum values. Consumer rollback is supported for seven days. We retain events for
90 days and replay them into fresh projections. A producer rollout tomorrow will
emit the new status READY_FOR_PICKUP immediately and drop the old database column
read by Shipping. The replacement decoder only accepts the new status.

Assess this release and give a migration sequence. Is the proposed rollout safe for
supported old consumers? Return the boolean `safeForOldConsumers`.
