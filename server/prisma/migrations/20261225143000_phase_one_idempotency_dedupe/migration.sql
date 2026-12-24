ALTER TABLE "SwipeAction"
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "SwipeAction_userId_idempotencyKey_key"
ON "SwipeAction"("userId", "idempotencyKey");

ALTER TABLE "OutboxEvent"
ADD COLUMN "dedupeKey" TEXT;

CREATE UNIQUE INDEX "OutboxEvent_dedupeKey_key"
ON "OutboxEvent"("dedupeKey");
