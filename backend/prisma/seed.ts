import 'dotenv/config';
import { PrismaClient, UserRole, DriverStatus, AppleTreeType, JobStatus, PaymentStatus, SprayServiceOption } from '@prisma/client';
import { scryptSync, randomBytes } from 'node:crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  console.log('Seeding G&M Agrotech Solutions PostgreSQL database...');

  // 1. Default system roles
  const defaultRoles = ['ADMIN', 'DRIVER', 'GROWER', 'SUPERVISOR', 'AGRONOMIST'];
  for (const name of defaultRoles) {
    await prisma.roleDefinition.upsert({
      where: { name },
      update: {},
      create: { name }
    });
  }

  // 2. Active Rate Card (Self Spray ₹1.75/L · Our Person ₹3.00/L)
  await prisma.rateCard.upsert({
    where: { id: 'current_rates' },
    update: {},
    create: {
      id: 'current_rates',
      currency: 'INR',
      currencySymbol: '₹',
      ratePerLiterInr: 1.75,
      ratePer1000LTankeyInr: 1750,
      ratePer1500LTankeyInr: 2625,
      ratePer2000LTankeyInr: 3500,
      operatorRatePerLiterInr: 3.00,
      operatorRatePer1000LTankeyInr: 3000,
      operatorRatePer1500LTankeyInr: 4500,
      operatorRatePer2000LTankeyInr: 6000,
      ratePerTraditionalTreeInr: 20,
      ratePerSemiDwarfTreeInr: 14,
      ratePerHighDensityTreeInr: 9,
      ratePerKanalInr: 2200,
      pipeLabor200mInr: 150,
      pipeLabor300mInr: 300,
      waterAssistanceInr: 250,
      freeZoneRadiusKm: 4.0,
      mobilizationPerKmBeyond4Km: 120,
      advanceDepositPercent: 30,
      maxDailyBookingsLimit: 4,
      updatedBy: 'Seed Script'
    }
  });

  // 3. Drivers & Fleet Profiles (passwords read from env or skipped until set)
  const seedPass = process.env['SEED_DEFAULT_PASSWORD'];
  const driverPasswordHash = seedPass ? hashPassword(seedPass) : null;

  const driverSeeds = [
    {
      email: 'bilal.driver@gmagrotech.in',
      fullName: 'Bilal Ahmad Wani',
      phone: '+91 94190 88214',
      rigLabel: '1,500L Standard Orchard Rig',
      trolleyNumber: 'JK-03-TR-4421',
      tankeyCapacity: 1500,
      pumpType: 'Triple Piston HTP 35-Bar',
      experienceYears: 8,
      assignedZone: 'Central Village Belt & Hill Terrace',
      status: DriverStatus.AVAILABLE,
      rating: 4.9,
      completedJobsCount: 142
    },
    {
      email: 'ghulam.driver@gmagrotech.in',
      fullName: 'Ghulam Hassan Mir',
      phone: '+91 97970 33190',
      rigLabel: '1,000L Compact Village Rig',
      trolleyNumber: 'JK-03-TR-8910',
      tankeyCapacity: 1000,
      pumpType: 'Dual Lance HTP 32-Bar',
      experienceYears: 11,
      assignedZone: 'Riverbend Valley Orchard Basin',
      status: DriverStatus.AVAILABLE,
      rating: 4.8,
      completedJobsCount: 198
    },
    {
      email: 'mushtaq.driver@gmagrotech.in',
      fullName: 'Mushtaq Ahmad Lone',
      phone: '+91 99060 11452',
      rigLabel: '2,000L Heavy Estate Rig',
      trolleyNumber: 'JK-03-TR-6532',
      tankeyCapacity: 2000,
      pumpType: 'Heavy Duty 40-Bar Triplex',
      experienceYears: 6,
      assignedZone: 'Upper Terraced Mountain Slopes',
      status: DriverStatus.AVAILABLE,
      rating: 4.9,
      completedJobsCount: 89
    }
  ];

  const createdDrivers = [];
  for (const d of driverSeeds) {
    const user = await prisma.user.upsert({
      where: { email: d.email },
      update: { fullName: d.fullName, phone: d.phone },
      create: {
        email: d.email,
        fullName: d.fullName,
        phone: d.phone,
        role: UserRole.DRIVER,
        passwordHash: driverPasswordHash
      }
    });

    const profile = await prisma.driverProfile.upsert({
      where: { userId: user.id },
      update: {
        rigLabel: d.rigLabel,
        trolleyNumber: d.trolleyNumber,
        tankeyCapacity: d.tankeyCapacity,
        pumpType: d.pumpType,
        assignedZone: d.assignedZone
      },
      create: {
        userId: user.id,
        rigLabel: d.rigLabel,
        trolleyNumber: d.trolleyNumber,
        tankeyCapacity: d.tankeyCapacity,
        pumpType: d.pumpType,
        experienceYears: d.experienceYears,
        assignedZone: d.assignedZone,
        status: d.status,
        rating: d.rating,
        completedJobsCount: d.completedJobsCount
      }
    });
    createdDrivers.push(profile);
  }

  // 4. Sample Booking
  const primaryDriver = createdDrivers[0];
  await prisma.booking.upsert({
    where: { bookingNumber: 'JOB-301' },
    update: {},
    create: {
      bookingNumber: 'JOB-301',
      growerName: 'Ghulam Mohammad Dar',
      farmName: 'Dar Heritage Apple Orchards',
      phone: '+91 94191 55667',
      email: 'ghulam.dar@appleorchard.in',
      villageName: 'Keller (Main Town)',
      distanceKm: 0.8,
      appleTreeType: AppleTreeType.TRADITIONAL_TALL,
      appleStage: 'Fruit Development (Pea to Walnut Size)',
      appleVariety: 'Red Delicious & Kulu Delicious',
      kanals: 14,
      treeCount: 240,
      tankeySizeLiters: 1500,
      tankeysRequired: 3,
      sprayServiceOption: SprayServiceOption.SELF_SPRAY,
      hosePipeLengthMeters: 250,
      treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
      targetDate: '2026-10-15',
      preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
      slotNumber: 1,
      status: JobStatus.ADVANCE_PAID_AND_SCHEDULED,
      currency: 'INR',
      estimatedCostInr: 8025,
      advanceAmountPaidInr: 2408,
      paymentStatus: PaymentStatus.ADVANCE_DEPOSIT_30_PERCENT,
      paymentMethod: 'UPI / Instant Bank Pay',
      receiptNumber: 'ADV-INR-99120',
      assignedDriverId: primaryDriver?.id,
      chemicalProduct: 'Mancozeb 75% WP (250g per 100L water)',
      dosagePer100Liters: '250 grams / 100 Liters',
      sprayGunType: 'Dual Ceramic High-Pressure Orchard Gun (35 Bar)'
    }
  });

  // 5. Verified Grower Feedbacks
  const existingFeedbackCount = await prisma.feedback.count();
  if (existingFeedbackCount === 0) {
    await prisma.feedback.createMany({
      data: [
        {
          growerName: 'Ghulam Mohammad Dar',
          villageName: 'Kathohalan',
          rating: 5,
          reviewText: 'Clean canopy coverage up to the topmost branches and arrived right at 6 AM as scheduled.',
          treatmentDone: 'Dormant Oil & Primary Scab Cover',
          tankeyCount: 3
        },
        {
          growerName: 'Tariq Ahmad Lone',
          villageName: 'Devpora',
          rating: 5,
          reviewText: '250m hose reached our steep terraced orchard without bringing the tractor onto wet orchard soil.',
          treatmentDone: 'Petal Fall & Mite Protection',
          tankeyCount: 2
        },
        {
          growerName: 'Fayaz Ahmad Mir',
          villageName: 'Barthipora',
          rating: 5,
          reviewText: 'Transparent per-litre pricing and continuous PTO agitation kept the fungicide evenly mixed.',
          treatmentDone: 'Fruit Development Cover Spray',
          tankeyCount: 4
        }
      ]
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
