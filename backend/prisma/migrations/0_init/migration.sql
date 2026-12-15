-- PostgreSQL Migration for Apple Orchard Tractor & Trolley-Mounted Tankey Sprayer
-- Self-hosted Database Deployment with Role-Based Access Control (RBAC) & Indian Rupees (₹)

-- 1. Create Enums
CREATE TYPE "Role" AS ENUM ('ADMIN', 'DRIVER', 'GROWER');
CREATE TYPE "AppleTreeType" AS ENUM ('TRADITIONAL_TALL', 'SEMI_DWARF', 'HIGH_DENSITY_TRELLIS');
CREATE TYPE "JobStatus" AS ENUM (
  'QUOTE_PENDING',
  'BOOKING_REQUESTED_AND_CONFIRMED',
  'ADVANCE_PAID_AND_SCHEDULED',
  'TANKEY_FILLING_AND_EN_ROUTE',
  'COMPLETED',
  'INVOICED_AND_FULLY_PAID',
  'WAITLIST_CAPACITY_FULL'
);
CREATE TYPE "PaymentStatus" AS ENUM (
  'UNPAID',
  'ADVANCE_DEPOSIT_30_PERCENT',
  'ADVANCE_DEPOSIT_50_PERCENT',
  'FULLY_PAID_100_PERCENT'
);
CREATE TYPE "DriverStatus" AS ENUM ('AVAILABLE', 'ON_SPRAY_RUN', 'OFF_DUTY');

-- 2. Users Table
CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY,
  "email" TEXT UNIQUE,
  "phone" TEXT NOT NULL UNIQUE,
  "fullName" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'GROWER',
  "villageName" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Driver Profiles Table
CREATE TABLE "DriverProfile" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "tractorModel" TEXT NOT NULL,
  "trolleyNumber" TEXT NOT NULL,
  "tankeyCapacity" INTEGER NOT NULL DEFAULT 1500,
  "pumpType" TEXT NOT NULL DEFAULT 'Triple Piston HTP 35-Bar',
  "experienceYears" INTEGER NOT NULL DEFAULT 5,
  "assignedZone" TEXT NOT NULL DEFAULT 'Central Village Belt',
  "status" "DriverStatus" NOT NULL DEFAULT 'AVAILABLE',
  "rating" DOUBLE PRECISION NOT NULL DEFAULT 4.9,
  "completedJobsCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. RateCard Table (Strictly in Indian Rupees ₹)
CREATE TABLE "RateCard" (
  "id" TEXT PRIMARY KEY DEFAULT 'current_rates',
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "currencySymbol" TEXT NOT NULL DEFAULT '₹',
  "ratePer1000LTankeyInr" DOUBLE PRECISION NOT NULL DEFAULT 1100.0,
  "ratePer1500LTankeyInr" DOUBLE PRECISION NOT NULL DEFAULT 1550.0,
  "ratePer2000LTankeyInr" DOUBLE PRECISION NOT NULL DEFAULT 1950.0,
  "ratePerTraditionalTreeInr" DOUBLE PRECISION NOT NULL DEFAULT 20.0,
  "ratePerSemiDwarfTreeInr" DOUBLE PRECISION NOT NULL DEFAULT 14.0,
  "ratePerHighDensityTreeInr" DOUBLE PRECISION NOT NULL DEFAULT 9.0,
  "ratePerKanalInr" DOUBLE PRECISION NOT NULL DEFAULT 2200.0,
  "pipeLabor200mInr" DOUBLE PRECISION NOT NULL DEFAULT 150.0,
  "pipeLabor300mInr" DOUBLE PRECISION NOT NULL DEFAULT 300.0,
  "waterAssistanceInr" DOUBLE PRECISION NOT NULL DEFAULT 250.0,
  "freeZoneRadiusKm" DOUBLE PRECISION NOT NULL DEFAULT 4.0,
  "mobilizationPerKmBeyond4Km" DOUBLE PRECISION NOT NULL DEFAULT 120.0,
  "advanceDepositPercent" DOUBLE PRECISION NOT NULL DEFAULT 30.0,
  "maxDailyBookingsLimit" INTEGER NOT NULL DEFAULT 4,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy" TEXT
);

-- 5. Bookings Table (Apple Orchard Sprayer Jobs)
CREATE TABLE "Booking" (
  "id" TEXT PRIMARY KEY,
  "bookingNumber" TEXT NOT NULL UNIQUE,
  "growerUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL,
  "growerName" TEXT NOT NULL,
  "farmName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "villageName" TEXT NOT NULL,
  "distanceKm" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  "appleTreeType" "AppleTreeType" NOT NULL DEFAULT 'TRADITIONAL_TALL',
  "appleStage" TEXT NOT NULL,
  "appleVariety" TEXT NOT NULL,
  "kanals" DOUBLE PRECISION NOT NULL DEFAULT 10.0,
  "treeCount" INTEGER NOT NULL DEFAULT 200,
  "tankeySizeLiters" INTEGER NOT NULL DEFAULT 1500,
  "tankeysRequired" INTEGER NOT NULL DEFAULT 3,
  "hosePipeLengthMeters" INTEGER NOT NULL DEFAULT 200,
  "treatmentType" TEXT NOT NULL,
  "targetDate" TEXT NOT NULL,
  "preferredTimeSlot" TEXT NOT NULL DEFAULT 'Early Morning (06:00 - 09:00)',
  "slotNumber" INTEGER,
  "status" "JobStatus" NOT NULL DEFAULT 'BOOKING_REQUESTED_AND_CONFIRMED',
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "estimatedCostInr" DOUBLE PRECISION NOT NULL,
  "advanceAmountPaidInr" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
  "paymentMethod" TEXT,
  "receiptNumber" TEXT,
  "assignedDriverId" TEXT REFERENCES "DriverProfile"("id") ON DELETE SET NULL,
  "chemicalProduct" TEXT NOT NULL,
  "dosagePer100Liters" TEXT NOT NULL DEFAULT '250g / 100L water',
  "sprayGunType" TEXT NOT NULL DEFAULT 'Dual Ceramic High-Pressure Gun (35 Bar)',
  "driverNotes" TEXT,
  "growerRemarks" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Driver Spray Execution Logs
CREATE TABLE "DriverSprayLog" (
  "id" TEXT PRIMARY KEY,
  "bookingId" TEXT NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE,
  "driverId" TEXT NOT NULL REFERENCES "DriverProfile"("id") ON DELETE CASCADE,
  "actualTankeysPumped" INTEGER NOT NULL,
  "operatingBarPressure" DOUBLE PRECISION NOT NULL,
  "hoseLengthDeployedMeters" INTEGER NOT NULL,
  "dieselConsumedLitres" DOUBLE PRECISION,
  "chemicalsAppliedSummary" TEXT,
  "notes" TEXT,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. Grower Notifications
CREATE TABLE "Notification" (
  "id" TEXT PRIMARY KEY,
  "bookingId" TEXT REFERENCES "Booking"("id") ON DELETE SET NULL,
  "recipient" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "targetDate" TEXT NOT NULL,
  "slotNumber" INTEGER,
  "isAvailable" BOOLEAN NOT NULL DEFAULT TRUE,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'Confirmed Available',
  "read" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create Indexes for High Performance
CREATE INDEX "Booking_targetDate_idx" ON "Booking"("targetDate");
CREATE INDEX "Booking_status_idx" ON "Booking"("status");
CREATE INDEX "Booking_assignedDriverId_idx" ON "Booking"("assignedDriverId");

-- Seed Default Rates in INR
INSERT INTO "RateCard" (
  "id", "currency", "currencySymbol", "ratePer1000LTankeyInr", "ratePer1500LTankeyInr", 
  "ratePer2000LTankeyInr", "ratePerTraditionalTreeInr", "ratePerSemiDwarfTreeInr", 
  "ratePerHighDensityTreeInr", "ratePerKanalInr", "pipeLabor200mInr", "pipeLabor300mInr", 
  "waterAssistanceInr", "freeZoneRadiusKm", "mobilizationPerKmBeyond4Km", 
  "advanceDepositPercent", "maxDailyBookingsLimit", "updatedAt"
) VALUES (
  'current_rates', 'INR', '₹', 1100.0, 1550.0, 1950.0, 20.0, 14.0, 9.0, 2200.0, 150.0, 300.0, 250.0, 4.0, 120.0, 30.0, 4, CURRENT_TIMESTAMP
) ON CONFLICT ("id") DO NOTHING;
