ALTER TABLE "Booking"
  ADD COLUMN "isVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "isApproved" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Booking"
SET "isApproved" = true
WHERE "status" IN (
  'BOOKING_REQUESTED_AND_CONFIRMED',
  'ADVANCE_PAID_AND_SCHEDULED',
  'TANKEY_FILLING_AND_EN_ROUTE',
  'COMPLETED',
  'INVOICED_AND_FULLY_PAID'
);

ALTER TABLE "Notification"
  ADD COLUMN "recipientUserId" TEXT;

CREATE INDEX "Notification_recipientUserId_idx" ON "Notification"("recipientUserId");
