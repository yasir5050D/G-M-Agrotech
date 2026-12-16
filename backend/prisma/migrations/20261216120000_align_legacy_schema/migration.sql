CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'DRIVER', 'GROWER', 'SUPERVISOR', 'AGRONOMIST');
CREATE TYPE "SprayServiceOption" AS ENUM ('SELF_SPRAY', 'OPERATOR_SPRAY');
CREATE TYPE "InquiryStatus" AS ENUM ('NEW', 'CONTACTED', 'RESOLVED');

ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "UserRole" USING "role"::text::"UserRole";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'GROWER';
DROP TYPE "Role";

ALTER TABLE "User" ADD COLUMN "firebaseUid" TEXT;
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT;
ALTER TABLE "User" ADD COLUMN "customRole" TEXT;
ALTER TABLE "User" ADD COLUMN "farmName" TEXT;
UPDATE "User" SET "email" = 'legacy-' || md5("id") || '@invalid.local' WHERE "email" IS NULL;
ALTER TABLE "User" ALTER COLUMN "email" SET NOT NULL;
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_phone_key";
ALTER TABLE "User" ALTER COLUMN "updatedAt" DROP DEFAULT;
CREATE UNIQUE INDEX "User_firebaseUid_key" ON "User"("firebaseUid");
CREATE INDEX "User_role_idx" ON "User"("role");
CREATE INDEX "User_phone_idx" ON "User"("phone");

ALTER TABLE "DriverProfile" RENAME COLUMN "tractorModel" TO "rigLabel";
ALTER TABLE "DriverProfile" ALTER COLUMN "assignedZone" SET DEFAULT 'Central Orchard Belt';
ALTER TABLE "DriverProfile" ALTER COLUMN "updatedAt" DROP DEFAULT;
CREATE INDEX "DriverProfile_status_idx" ON "DriverProfile"("status");

ALTER TABLE "RateCard" ADD COLUMN "ratePerLiterInr" DOUBLE PRECISION NOT NULL DEFAULT 1.75;
ALTER TABLE "RateCard" ADD COLUMN "operatorRatePerLiterInr" DOUBLE PRECISION NOT NULL DEFAULT 3.0;
ALTER TABLE "RateCard" ADD COLUMN "operatorRatePer1000LTankeyInr" DOUBLE PRECISION NOT NULL DEFAULT 3000.0;
ALTER TABLE "RateCard" ADD COLUMN "operatorRatePer1500LTankeyInr" DOUBLE PRECISION NOT NULL DEFAULT 4500.0;
ALTER TABLE "RateCard" ADD COLUMN "operatorRatePer2000LTankeyInr" DOUBLE PRECISION NOT NULL DEFAULT 6000.0;
ALTER TABLE "RateCard" ALTER COLUMN "ratePer1000LTankeyInr" SET DEFAULT 1750.0;
ALTER TABLE "RateCard" ALTER COLUMN "ratePer1500LTankeyInr" SET DEFAULT 2625.0;
ALTER TABLE "RateCard" ALTER COLUMN "ratePer2000LTankeyInr" SET DEFAULT 3500.0;
ALTER TABLE "RateCard" ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "Booking" ADD COLUMN "sprayServiceOption" "SprayServiceOption" NOT NULL DEFAULT 'SELF_SPRAY';
ALTER TABLE "Booking" ALTER COLUMN "updatedAt" DROP DEFAULT;
CREATE INDEX "Booking_growerUserId_idx" ON "Booking"("growerUserId");

ALTER TABLE "DriverProfile" DROP CONSTRAINT IF EXISTS "DriverProfile_userId_fkey";
ALTER TABLE "DriverProfile"
  ADD CONSTRAINT "DriverProfile_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS "Booking_growerUserId_fkey";
ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS "Booking_assignedDriverId_fkey";
ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_growerUserId_fkey"
  FOREIGN KEY ("growerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_assignedDriverId_fkey"
  FOREIGN KEY ("assignedDriverId") REFERENCES "DriverProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DriverSprayLog" DROP CONSTRAINT IF EXISTS "DriverSprayLog_bookingId_fkey";
ALTER TABLE "DriverSprayLog" DROP CONSTRAINT IF EXISTS "DriverSprayLog_driverId_fkey";
ALTER TABLE "DriverSprayLog"
  ADD CONSTRAINT "DriverSprayLog_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DriverSprayLog"
  ADD CONSTRAINT "DriverSprayLog_driverId_fkey"
  FOREIGN KEY ("driverId") REFERENCES "DriverProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_bookingId_fkey";
ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "DriverSprayLog_bookingId_idx" ON "DriverSprayLog"("bookingId");
CREATE INDEX "DriverSprayLog_driverId_idx" ON "DriverSprayLog"("driverId");

CREATE TABLE "RoleDefinition" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoleDefinition_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RoleDefinition_name_key" ON "RoleDefinition"("name");

CREATE TABLE "Inquiry" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "village" TEXT NOT NULL,
  "kanals" INTEGER,
  "subject" TEXT NOT NULL,
  "message" TEXT,
  "status" "InquiryStatus" NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Inquiry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Inquiry_status_idx" ON "Inquiry"("status");

CREATE TABLE "Feedback" (
  "id" TEXT NOT NULL,
  "growerName" TEXT NOT NULL,
  "villageName" TEXT NOT NULL,
  "rating" INTEGER NOT NULL DEFAULT 5,
  "reviewText" TEXT NOT NULL,
  "treatmentDone" TEXT NOT NULL,
  "tankeyCount" INTEGER NOT NULL DEFAULT 2,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Notification_phone_idx" ON "Notification"("phone");
CREATE INDEX "Notification_targetDate_idx" ON "Notification"("targetDate");