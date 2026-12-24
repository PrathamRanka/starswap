ALTER TABLE "OutboxEvent"
  ADD COLUMN "lockedBy" TEXT,
  ADD COLUMN "leaseUntil" TIMESTAMP(3);

-- Recover any events left in PROCESSING by the pre-lease worker version.
UPDATE "OutboxEvent"
SET "status" = 'PENDING', "lockedBy" = NULL, "leaseUntil" = NULL,
    "nextRunAt" = CURRENT_TIMESTAMP
WHERE "status" = 'PROCESSING';

CREATE INDEX "OutboxEvent_processing_lease_idx"
ON "OutboxEvent"("status", "leaseUntil")
WHERE "status" = 'PROCESSING';

CREATE INDEX "OutboxEvent_completed_retention_idx"
ON "OutboxEvent"("updatedAt")
WHERE "status" = 'COMPLETED';
