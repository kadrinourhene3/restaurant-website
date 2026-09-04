-- Add concurrency controls without changing existing reservations.
ALTER TABLE "Reservation"
ADD COLUMN "activeKey" TEXT,
ADD COLUMN "notificationStatus" "ReservationStatus",
ADD COLUMN "notificationSentAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Reservation_activeKey_key" ON "Reservation"("activeKey");
