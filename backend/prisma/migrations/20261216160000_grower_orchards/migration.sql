CREATE TABLE "Orchard" (
  "id" TEXT NOT NULL,
  "growerUserId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "villageName" TEXT NOT NULL,
  "areaKanals" DOUBLE PRECISION NOT NULL,
  "treeCount" INTEGER NOT NULL,
  "appleTreeType" "AppleTreeType" NOT NULL DEFAULT 'TRADITIONAL_TALL',
  "appleVariety" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Orchard_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Booking" ADD COLUMN "orchardId" TEXT;

CREATE INDEX "Orchard_growerUserId_idx" ON "Orchard"("growerUserId");
CREATE INDEX "Booking_orchardId_idx" ON "Booking"("orchardId");

ALTER TABLE "Orchard"
  ADD CONSTRAINT "Orchard_growerUserId_fkey"
  FOREIGN KEY ("growerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_orchardId_fkey"
  FOREIGN KEY ("orchardId") REFERENCES "Orchard"("id") ON DELETE SET NULL ON UPDATE CASCADE;