import { Injectable, signal, computed, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable, catchError, finalize, firstValueFrom, map, of, tap } from 'rxjs';
import { ApiService } from './api.service';
import {
  SprayJob,
  TankeyCalcInputs,
  TankeyCalcResults,
  QuoteInputs,
  QuoteBreakdown,
  WeatherCondition,
  AgronomistAdvisorResponse,
  JobStatus,
  VillageLocation,
  GrowerFeedback,
  OrchardSubscriptionPlan,
  GrowerOrchardRecord,
  PaymentStatus,
  GrowerNotification,
  DailyDateAvailability,
  AppleTreeType,
  AppleStage,
  TreatmentType,
  AppRole,
  DriverProfile,
  DriverSprayLog,
  RateCard,
  SprayServiceOption,
  UserAccount,
  GrowerOrchard,
  OrchardBlock,
  OrchardBlockHistoryEntry,
  BlockSprayStatus
} from '../models/spray.models';

const STORAGE_KEY_JOBS = 'agrispray_tractor_tankey_jobs_v3_inr';
const STORAGE_KEY_FEEDBACKS = 'agrispray_tractor_tankey_feedbacks_v2';
const STORAGE_KEY_SUBSCRIPTIONS = 'agrispray_tractor_tankey_subscriptions_v3';
const STORAGE_KEY_NOTIFICATIONS = 'agrispray_tractor_tankey_notifications_v3';
const STORAGE_KEY_RATE_CARD = 'agrispray_rate_card_inr_v1';
const STORAGE_KEY_ROLE = 'agrispray_active_user_role_v1';
const STORAGE_KEY_DRIVER_LOGS = 'agrispray_driver_logs_v3';
const STORAGE_KEY_USER = 'agrispray_current_user_v2';
const STORAGE_KEY_REGISTERED_USERS = 'agrispray_registered_users_v2';
const STORAGE_KEY_DYNAMIC_ROLES = 'agrispray_dynamic_roles_v2';
const STORAGE_KEY_ORCHARD_BLOCKS = 'agrispray_orchard_blocks_v1';

export const MAX_DAILY_BOOKINGS = 4;

export const DEFAULT_RATE_CARD: RateCard = {
  currency: 'INR',
  currencySymbol: '₹',
  ratePerLiterInr: 1.75, // Self Spray: ₹1.75 / Litre
  ratePer1000LTankeyInr: 1750, // 1,000L × ₹1.75 = ₹1,750
  ratePer1500LTankeyInr: 2625, // 1,500L × ₹1.75 = ₹2,625
  ratePer2000LTankeyInr: 3500, // 2,000L × ₹1.75 = ₹3,500
  operatorRatePerLiterInr: 3.00, // Our Person Spraying: ₹3.00 / Litre
  operatorRatePer1000LTankeyInr: 3000, // 1,000L × ₹3.00 = ₹3,000
  operatorRatePer1500LTankeyInr: 4500, // 1,500L × ₹3.00 = ₹4,500
  operatorRatePer2000LTankeyInr: 6000, // 2,000L × ₹3.00 = ₹6,000
  ratePerTraditionalTreeInr: 20, // ₹20/tree (large canopy 25-30 ft)
  ratePerSemiDwarfTreeInr: 14, // ₹14/tree (medium canopy)
  ratePerHighDensityTreeInr: 9, // ₹9/tree (dense trellis rows)
  ratePerKanalInr: 2200, // ₹2,200 per kanal full wash
  pipeLabor200mInr: 150, // ₹150 for 200m hose rollout
  pipeLabor300mInr: 300, // ₹300 for 300m mountain terraced hose
  waterAssistanceInr: 250, // ₹250 well/stream pump assistance
  freeZoneRadiusKm: 4.0, // 4.0 km free tractor transit radius
  mobilizationPerKmBeyond4Km: 120, // ₹120/km beyond 4km
  advanceDepositPercent: 30 // 30% advance deposit to lock rig
};

export const INITIAL_DRIVERS: DriverProfile[] = [
  {
    id: 'DRV-01',
    name: 'Bilal Ahmad Wani',
    phone: '+91 94190 88214',
    tractorModel: '1,500L Standard Orchard Rig',
    trolleyNumber: 'JK-03-TR-4421 (1,500L Tankey)',
    experienceYears: 8,
    assignedZone: 'Central Village Belt & Hill Terrace',
    status: 'AVAILABLE',
    rating: 4.9,
    completedJobsCount: 142
  },
  {
    id: 'DRV-02',
    name: 'Ghulam Hassan Mir',
    phone: '+91 97970 33190',
    tractorModel: '1,000L Compact Village Rig',
    trolleyNumber: 'JK-03-TR-8910 (1000L Narrow Rig)',
    experienceYears: 11,
    assignedZone: 'Riverbend Valley Orchard Basin',
    status: 'ON_SPRAY_RUN',
    rating: 4.8,
    completedJobsCount: 198
  },
  {
    id: 'DRV-03',
    name: 'Mushtaq Ahmad Lone',
    phone: '+91 99060 11452',
    tractorModel: '2,000L Heavy Estate Rig',
    trolleyNumber: 'JK-03-TR-6532 (2000L Heavy Tankey)',
    experienceYears: 6,
    assignedZone: 'Upper Terraced Mountain Slopes',
    status: 'AVAILABLE',
    rating: 4.9,
    completedJobsCount: 89
  }
];

export const INITIAL_DRIVER_LOGS: DriverSprayLog[] = [
  {
    id: 'LOG-001',
    jobId: 'JOB-301',
    driverId: 'DRV-01',
    driverName: 'Bilal Ahmad Wani',
    actualTankeysPumped: 3,
    operatingBarPressure: 34.0,
    hoseLengthDeployedMeters: 250,
    dieselConsumedLitres: 4.8,
    chemicalsAppliedSummary: 'Mancozeb 75% WP + Non-ionic sticker spreader',
    loggedAt: '2026-10-11T16:30:00Z',
    notes: 'Penetrated 28-ft traditional tree tops without leaf burn. Grower signed digital voucher.'
  },
  {
    id: 'LOG-002',
    jobId: 'JOB-295',
    driverId: 'DRV-01',
    driverName: 'Bilal Ahmad Wani',
    actualTankeysPumped: 3,
    operatingBarPressure: 35.0,
    hoseLengthDeployedMeters: 250,
    dieselConsumedLitres: 5.1,
    chemicalsAppliedSummary: 'Horticultural Mineral Oil (2L/100L) Dormant Wash',
    loggedAt: '2026-03-18T11:15:00Z',
    notes: 'Full trunk and bark drench completed across 14 kanals before bud swell.'
  },
  {
    id: 'LOG-003',
    jobId: 'JOB-296',
    driverId: 'DRV-02',
    driverName: 'Ghulam Hassan Mir',
    actualTankeysPumped: 2,
    operatingBarPressure: 33.5,
    hoseLengthDeployedMeters: 200,
    dieselConsumedLitres: 3.4,
    chemicalsAppliedSummary: 'Solubor Boron (100g/100L) + Pre-Bloom Micronutrient',
    loggedAt: '2026-04-22T09:40:00Z',
    notes: 'Zero drift in early morning calm window. Uniform flower cluster coverage.'
  },
  {
    id: 'LOG-004',
    jobId: 'JOB-297',
    driverId: 'DRV-01',
    driverName: 'Bilal Ahmad Wani',
    actualTankeysPumped: 3,
    operatingBarPressure: 34.5,
    hoseLengthDeployedMeters: 250,
    dieselConsumedLitres: 4.6,
    chemicalsAppliedSummary: 'Captan 50% WP (200g/100L) + Sticker',
    loggedAt: '2026-05-19T08:50:00Z',
    notes: 'Post-rain petal fall protective wash completed within 24 hours.'
  },
  {
    id: 'LOG-005',
    jobId: 'JOB-298',
    driverId: 'DRV-03',
    driverName: 'Mushtaq Ahmad Lone',
    actualTankeysPumped: 4,
    operatingBarPressure: 35.0,
    hoseLengthDeployedMeters: 300,
    dieselConsumedLitres: 6.2,
    chemicalsAppliedSummary: 'Intrepid 2F + Abamectin Mite Ovicidal Spray',
    loggedAt: '2026-07-08T08:15:00Z',
    notes: '300m terraced hose rollout along upper ridge. Thorough underside leaf coverage.'
  },
  {
    id: 'LOG-006',
    jobId: 'JOB-299',
    driverId: 'DRV-02',
    driverName: 'Ghulam Hassan Mir',
    actualTankeysPumped: 3,
    operatingBarPressure: 33.0,
    hoseLengthDeployedMeters: 200,
    dieselConsumedLitres: 4.2,
    chemicalsAppliedSummary: 'Calcium Chloride (300g/100L) + Boron',
    loggedAt: '2026-09-12T17:45:00Z',
    notes: 'Pre-harvest fruit skin firmness wash completed cleanly in cool evening air.'
  }
];

export const VILLAGE_LOCATIONS: VillageLocation[] = [
  // Tehsil Keller, District Shopian — Core Zone (0 - 4.0 km Free Tractor Transit)
  { id: 'VIL-KLR-01', name: 'Keller (Main Town & Tehsil HQ)', distanceKm: 0.5, orchardAreaApprox: '450 Kanals (Direct Tractor Road Access)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-02', name: 'Kathohalan (Kathu Hallan)', distanceKm: 1.2, orchardAreaApprox: '380 Kanals (Terraced Red Delicious Orchards)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-03', name: 'Devpora (Doompora)', distanceKm: 1.8, orchardAreaApprox: '420 Kanals (High-Density & Traditional Apple Belt)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-04', name: 'Barthipora (Berthi Pora)', distanceKm: 2.1, orchardAreaApprox: '310 Kanals (Gentle Slopes, Good Tractor Lane)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-05', name: 'Moshwara (Meshwar)', distanceKm: 2.4, orchardAreaApprox: '360 Kanals (Dense Canopy Valley Block)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-06', name: 'Batmuran Wanpora', distanceKm: 2.7, orchardAreaApprox: '290 Kanals (Requires 200m Hose Pipe)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-07', name: 'Gatipora (Goti Pora)', distanceKm: 3.0, orchardAreaApprox: '340 Kanals (Rich Apple & Walnut Orchards)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-08', name: 'Mastpora (Mast Pora)', distanceKm: 3.3, orchardAreaApprox: '270 Kanals (Mountain Terrace Access)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-09', name: 'Matipora (Mati Pora)', distanceKm: 3.5, orchardAreaApprox: '260 Kanals (High-Volume Spring Water Access)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-10', name: 'Narapora (Nara Pora)', distanceKm: 3.7, orchardAreaApprox: '320 Kanals (Apple Orchard Tract)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-11', name: 'Pehlipora (Pehli Pora)', distanceKm: 3.9, orchardAreaApprox: '300 Kanals (Requires 250m Reinforced Hose)', isWithinCurrentZone: true },
  { id: 'VIL-KLR-12', name: 'Nasarpore (Nasar Pora)', distanceKm: 4.0, orchardAreaApprox: '280 Kanals (4.0 km Core Zone Perimeter)', isWithinCurrentZone: true },

  // Adjoining Tehsil Keller & Shopian Expansion Hubs (> 4.0 km)
  { id: 'VIL-KLR-13', name: 'Zampathri (Jampathri)', distanceKm: 4.8, orchardAreaApprox: '410 Kanals (Upper Highland Terraces)', isWithinCurrentZone: false },
  { id: 'VIL-KLR-14', name: 'Ringward (Ringward Keller)', distanceKm: 5.5, orchardAreaApprox: '350 Kanals (Deep Foothill Orchards)', isWithinCurrentZone: false },
  { id: 'VIL-KLR-15', name: 'Chowan (Chowan Keller)', distanceKm: 6.2, orchardAreaApprox: '480 Kanals (Steep Terrace Slope Tract)', isWithinCurrentZone: false }
];

export const INITIAL_FEEDBACKS: GrowerFeedback[] = [
  {
    id: 'FB-601',
    growerName: 'Ghulam Mohammad Dar',
    villageName: 'Central Village Apple Orchards',
    distanceKm: 0.8,
    appleVariety: 'Traditional Red Delicious (Tall Trees)',
    rating: 5,
    treatmentDone: 'Apple Scab Protective Fungicide (Pink Bud Stage)',
    tankeyCount: 3,
    sprayDate: '2026-09-20',
    reviewText: 'My 14 kanals have 30-year-old tall trees that manual sprayers can never properly cover. His tractor trolley sprayer parked on the village road and the 250-meter high-pressure hose reached every corner. The HTP gun blast reached right to the topmost branches. Zero apple scab on our crop!',
    yieldImprovementNotes: '98% clean skin packout; Grade-A box prices at Mandi',
    verifiedBookingId: 'JOB-301'
  },
  {
    id: 'FB-602',
    growerName: 'Tariq Ahmad Lone',
    villageName: 'Upper Hill Apple Terraces',
    distanceKm: 1.9,
    appleVariety: 'High-Density Gala & Honeycrisp',
    rating: 5,
    treatmentDone: 'Horticultural Mineral Oil (San Jose Scale Wash)',
    tankeyCount: 2,
    sprayDate: '2026-09-26',
    reviewText: 'Terraced orchard with no tractor entry road. Their 200m reinforced pipe roll solved the problem completely. The 1,500-liter tankey did our entire 10 kanals in just 2 loads. Paying the 30% advance locked our slot on the morning before the rain.',
    yieldImprovementNotes: 'Overwintering scale eggs completely destroyed',
    verifiedBookingId: 'JOB-302'
  },
  {
    id: 'FB-603',
    growerName: 'Bashir Ahmad Khan',
    villageName: 'Riverbend Valley Orchard Basin',
    distanceKm: 2.8,
    appleVariety: 'Golden Delicious & Kulu Delicious',
    rating: 5,
    treatmentDone: 'Pre-Harvest Calcium & Stop-Drop Wash',
    tankeyCount: 4,
    sprayDate: '2026-10-04',
    reviewText: 'The tractor PTO pump maintains constant 35-bar pressure. Even at the end of the 250m pipe, the spray gun produces a dense, penetrating fog. They gave us an advance booking receipt and an official spray log for the wholesale buyers.',
    yieldImprovementNotes: 'Zero fruit drop in autumn; bitter pit eliminated',
    verifiedBookingId: 'JOB-303'
  }
];

export const SUBSCRIPTION_PLANS: OrchardSubscriptionPlan[] = [
  {
    id: 'PASS-ON-DEMAND',
    planName: 'Single-Tankey On-Demand',
    tagline: 'Per-tankey emergency & routine treatment',
    targetAudience: 'Growers needing single spot sprays or emergency scab protection',
    pricePerTankeyOrKanal: 1750, // ₹1,750 per 1,000L Self Spray load (₹1.75 / Litre)
    roundsIncluded: 1,
    tankeySizeIncluded: '1,000L or 1,500L Tankey',
    features: [
      'Tractor & trolley rig dispatch to nearest orchard lane',
      'High-pressure HTP gun (35 Bar) & up to 200m hose pipe rollout',
      'Free tractor transit within 4 km village zone',
      'Digital advance receipt and official spray log'
    ]
  },
  {
    id: 'PASS-SEASON-7',
    planName: 'Full Season 7-Round Apple Tankey Pass',
    tagline: 'Complete 7-stage tree canopy protection program',
    targetAudience: 'Serious village apple growers seeking maximum Grade-A harvest',
    pricePerTankeyOrKanal: 8500, // ₹8,500 per kanal for full 7 rounds of tankey spray
    roundsIncluded: 7,
    tankeySizeIncluded: 'Full Seasonal Tankey Quota',
    isPopular: true,
    features: [
      'Guaranteed tractor dispatch within 24 hours after rainfall events',
      'Covers all 7 critical phenological stages (Dormant to Pre-Harvest)',
      'Over 20% seasonal savings compared to individual per-tankey bookings',
      'Dedicated pipe-laying crew for terraced hill orchards',
      'Verified Digital Orchard Spray Ledger for Mandi export buyers',
      'Pre-spray tree inspection and HTP pressure calibration'
    ]
  },
  {
    id: 'PASS-ESTATE-LEDGER',
    planName: 'Orchard Estate Pass',
    tagline: 'Multi-tankey high-capacity seasonal management',
    targetAudience: 'Large family orchards (20+ Kanals) & grower co-operatives',
    pricePerTankeyOrKanal: 14000, // ₹14,000 per estate block
    roundsIncluded: 9,
    tankeySizeIncluded: '2,000L High-Capacity Tankey',
    features: [
      'Dual spray guns operating simultaneously for rapid coverage',
      '300-meter reinforced high-pressure hose rollout',
      'Nutrient, bio-stimulant & stop-drop specialty rounds included',
      'Export residue compliance and spray history certificate',
      'Guaranteed same-day emergency outbreak mobilization'
    ]
  }
];

export const INITIAL_GROWER_RECORDS: GrowerOrchardRecord[] = [
  {
    id: 'REC-101',
    growerName: 'Ghulam Mohammad Dar',
    farmName: 'Dar Heritage Apple Orchards',
    village: 'Keller (Main Town & Tehsil HQ)',
    totalKanals: 14,
    totalTrees: 240,
    tankeyCapacity: '1,500 Liter Trolley Tankey',
    subscriptionPlan: 'Full Season 7-Round Apple Tankey Pass',
    seasonYear: 2026,
    completedRounds: 5,
    nextScheduledRound: 'Pre-Harvest Calcium & Stop-Drop (Round 6)',
    lastChemicalUsed: 'Luna Sensation (Fungicide) + Solubor Boron',
    scabInfestationScore: 'Clean (0%)'
  },
  {
    id: 'REC-102',
    growerName: 'Tariq Ahmad Lone',
    farmName: 'Lone High-Density Gala Orchard',
    village: 'Kathohalan (Kathu Hallan)',
    totalKanals: 10,
    totalTrees: 450,
    tankeyCapacity: '1,000 Liter Trolley Tankey',
    subscriptionPlan: 'Full Season 7-Round Apple Tankey Pass',
    seasonYear: 2026,
    completedRounds: 6,
    nextScheduledRound: 'Final Color Enhancer (Round 7)',
    lastChemicalUsed: 'Foliar Calcium Chloride 300g/100L',
    scabInfestationScore: 'Clean (0%)'
  },
  {
    id: 'REC-103',
    growerName: 'Bashir Ahmad Khan',
    farmName: 'Valley Sun Apple Estate',
    village: 'Devpora (Doompora)',
    totalKanals: 20,
    totalTrees: 360,
    tankeyCapacity: '2,000 Liter Trolley Tankey',
    subscriptionPlan: 'Orchard Estate Pass',
    seasonYear: 2026,
    completedRounds: 7,
    nextScheduledRound: 'Post-Harvest Dormant Copper Wash',
    lastChemicalUsed: 'Captan 200g/100L + Micronutrients',
    scabInfestationScore: 'Clean (0%)'
  },
  {
    id: 'REC-104',
    growerName: 'Mushtaq Ahmad Wani',
    farmName: 'Wani Red Royal Orchard',
    village: 'Barthipora (Berthi Pora)',
    totalKanals: 8,
    totalTrees: 150,
    tankeyCapacity: '1,500 Liter Trolley Tankey',
    subscriptionPlan: 'Single-Tankey On-Demand',
    seasonYear: 2026,
    completedRounds: 3,
    nextScheduledRound: 'Apple Scab Protective Fungicide',
    lastChemicalUsed: 'Captan 50% WP + Non-Ionic Sticker',
    scabInfestationScore: 'Clean (0%)'
  },
  {
    id: 'REC-105',
    growerName: 'Farooq Ahmad Mir',
    farmName: 'Mir Organic Apple Slopes',
    village: 'Moshwara (Meshwar)',
    totalKanals: 10,
    totalTrees: 220,
    tankeyCapacity: '1,500 Liter Trolley Tankey',
    subscriptionPlan: 'Full Season 7-Round Apple Tankey Pass',
    seasonYear: 2026,
    completedRounds: 4,
    nextScheduledRound: 'Codling Moth & Mite Protection',
    lastChemicalUsed: 'Dithane M-45 + Non-Ionic Sticker',
    scabInfestationScore: 'Clean (0%)'
  },
  {
    id: 'REC-106',
    growerName: 'Showkat Ali Shah',
    farmName: 'Shah Family Orchard Block',
    village: 'Batmuran Wanpora',
    totalKanals: 14,
    totalTrees: 250,
    tankeyCapacity: '1,500 Liter Trolley Tankey',
    subscriptionPlan: 'Orchard Estate Pass',
    seasonYear: 2026,
    completedRounds: 6,
    nextScheduledRound: 'Pre-Harvest Stop-Drop Spray',
    lastChemicalUsed: 'Mancozeb 75% WP',
    scabInfestationScore: 'Clean (0%)'
  },
  {
    id: 'REC-107',
    growerName: 'Nisar Ahmad Soofi',
    farmName: 'Soofi Delicious Orchard',
    village: 'Gatipora (Goti Pora)',
    totalKanals: 8,
    totalTrees: 360,
    tankeyCapacity: '1,000 Liter Trolley Tankey',
    subscriptionPlan: 'Single-Tankey On-Demand',
    seasonYear: 2026,
    completedRounds: 2,
    nextScheduledRound: 'Foliar Calcium Chloride Wash',
    lastChemicalUsed: 'Calcium Chloride 300g/100L',
    scabInfestationScore: 'Clean (0%)'
  }
];

const SEED_APPLE_JOBS: SprayJob[] = [
  {
    id: 'JOB-301',
    clientName: 'Ghulam Mohammad Dar',
    farmName: 'Dar Heritage Apple Orchards',
    phone: '+91 94191 55667',
    email: 'ghulam.dar@appleorchard.in',
    villageName: 'Central Village Apple Orchards',
    distanceKm: 0.8,
    location: 'Central Village Orchard Road',
    appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    appleStage: 'Fruit Development (Pea to Walnut Size)',
    appleVariety: 'Red Delicious & Kulu Delicious',
    kanals: 14,
    acreage: 1.75,
    treeCount: 240,
    tankeySizeLiters: 1500,
    tankeysRequired: 3,
    hosePipeLengthMeters: 250,
    treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-10-15',
    preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
    slotNumber: 1,
    status: 'Advance Paid & Scheduled',
    estimatedCost: 4800, // ₹1,550 * 3 + ₹150 hose pipe rollout = ₹4,800
    currency: 'INR',
    paymentStatus: 'Advance Deposit Paid (30%)',
    advanceAmountPaid: 1500,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-99120',
    paymentTimestamp: '2026-10-11T18:00:00Z',
    assignedDriverId: 'DRV-01',
    assignedDriverName: 'Bilal Ahmad Wani',
    assignedDriverPhone: '+91 94190 88214',
    tractorModel: '1,500L Standard Orchard Rig',
    trolleyNumber: 'JK-03-TR-4421 (1,500L Tankey)',
    chemicalProduct: 'Mancozeb 75% WP (250g per 100L water)',
    dosagePer100Liters: '250 grams / 100 Liters',
    sprayGunType: 'Dual Ceramic High-Pressure Orchard Gun (35 Bar)',
    weatherSnapshot: {
      windSpeedMph: 4.5,
      windDirection: 'NW',
      temperatureF: 66,
      humidityPercent: 62,
      deltaT: 4.0,
      driftRisk: 'Optimal',
      advisory: 'Calm morning conditions. Optimal for high-pressure tree canopy misting.'
    },
    notes: 'Tractor stays on village road. 250m hose pipe reaches upper terraced rows.',
    createdAt: '2026-10-11T12:00:00Z',
    applicatorLicenseId: 'VIL-COMM-APPL-77',
    notificationSent: true,
    notificationMessage: 'Confirmed Slot #1 of 4 for 2026-10-15'
  },
  {
    id: 'JOB-304',
    clientName: 'Mushtaq Ahmad Wani',
    farmName: 'Wani Red Royal Orchard',
    phone: '+91 94190 43288',
    email: 'mushtaq.wani@appleorchard.in',
    villageName: 'Central Village Apple Orchards',
    distanceKm: 0.8,
    location: 'Central Village Main Road',
    appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    appleStage: 'Fruit Development (Pea to Walnut Size)',
    appleVariety: 'Red Delicious',
    kanals: 8,
    acreage: 1.0,
    treeCount: 150,
    tankeySizeLiters: 1500,
    tankeysRequired: 2,
    hosePipeLengthMeters: 200,
    treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-10-15',
    preferredTimeSlot: 'Mid Morning (09:00 - 12:00)',
    slotNumber: 2,
    status: 'Advance Paid & Scheduled',
    estimatedCost: 3250, // ₹1,550 * 2 + ₹150 hose = ₹3,250
    currency: 'INR',
    paymentStatus: 'Advance Deposit Paid (30%)',
    advanceAmountPaid: 1000,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-99124',
    assignedDriverId: 'DRV-01',
    assignedDriverName: 'Bilal Ahmad Wani',
    assignedDriverPhone: '+91 94190 88214',
    tractorModel: '1,500L Standard Orchard Rig',
    trolleyNumber: 'JK-03-TR-4421 (1,500L Tankey)',
    chemicalProduct: 'Captan 50% WP + Non-Ionic Sticker',
    dosagePer100Liters: '200 grams / 100 Liters',
    sprayGunType: 'Dual High-Pressure Orchard Guns',
    notes: 'Neighboring Dar orchard. Quick tractor turnaround.',
    createdAt: '2026-10-11T13:00:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-305',
    clientName: 'Abdul Rashid Bhat',
    farmName: 'Bhat Terraced Hill Orchard',
    phone: '+91 97971 67199',
    email: '',
    villageName: 'Upper Hill Apple Terraces',
    distanceKm: 1.9,
    appleTreeType: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
    appleStage: 'Fruit Development (Pea to Walnut Size)',
    appleVariety: 'Gala & Golden Delicious',
    kanals: 12,
    acreage: 1.5,
    treeCount: 280,
    tankeySizeLiters: 1500,
    tankeysRequired: 2,
    hosePipeLengthMeters: 200,
    treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-10-15',
    preferredTimeSlot: 'Afternoon (13:00 - 16:00)',
    slotNumber: 3,
    status: 'Booking Requested & Confirmed',
    estimatedCost: 3250,
    currency: 'INR',
    paymentStatus: 'Unpaid',
    advanceAmountPaid: 0,
    assignedDriverId: 'DRV-02',
    assignedDriverName: 'Ghulam Hassan Mir',
    assignedDriverPhone: '+91 97970 33190',
    chemicalProduct: 'Calcium Chloride (300g/100L)',
    dosagePer100Liters: '300 grams / 100 Liters',
    sprayGunType: 'Dual Ceramic Spray Gun',
    notes: 'Slot 3 of 4 on Oct 15. Only 1 slot left for this date!',
    createdAt: '2026-10-11T13:30:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-302',
    clientName: 'Tariq Ahmad Lone',
    farmName: 'Lone High-Density Gala Orchard',
    phone: '+91 97970 84390',
    email: 'tariq.lone@appleorchard.in',
    villageName: 'Upper Hill Apple Terraces',
    distanceKm: 1.9,
    location: 'Upper Hill Terrace Path',
    appleTreeType: 'High-Density Trellis Apple Orchards (Dense Rows, 8-12 ft)',
    appleStage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
    appleVariety: 'Gala & Honeycrisp',
    kanals: 10,
    acreage: 1.25,
    treeCount: 450,
    tankeySizeLiters: 1000,
    tankeysRequired: 2,
    hosePipeLengthMeters: 200,
    treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-10-16',
    preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
    slotNumber: 1,
    status: 'Tankey Filling & En Route',
    estimatedCost: 2350, // ₹1,100 * 2 + ₹150 hose = ₹2,350
    currency: 'INR',
    paymentStatus: 'Fully Paid in Advance (100%)',
    advanceAmountPaid: 2350,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-99121',
    paymentTimestamp: '2026-10-11T20:30:00Z',
    assignedDriverId: 'DRV-02',
    assignedDriverName: 'Ghulam Hassan Mir',
    assignedDriverPhone: '+91 97970 33190',
    tractorModel: '1,000L Compact Village Rig',
    trolleyNumber: 'JK-03-TR-8910 (1000L Narrow Rig)',
    chemicalProduct: 'Calcium Chloride (300g/100L) + Stop-Drop',
    dosagePer100Liters: '300 grams / 100 Liters',
    sprayGunType: 'Fine Atomizing High-Pressure Spray Gun',
    weatherSnapshot: {
      windSpeedMph: 5.0,
      windDirection: 'W',
      temperatureF: 65,
      humidityPercent: 65,
      deltaT: 3.8,
      driftRisk: 'Optimal',
      advisory: 'High-pressure mist covers outer apple skin completely.'
    },
    notes: 'Hose pipe rolled across 4 terraces. Water tender filled from mountain stream canal.',
    createdAt: '2026-10-11T14:00:00Z',
    applicatorLicenseId: 'VIL-COMM-APPL-77',
    notificationSent: true
  },
  {
    id: 'JOB-306',
    clientName: 'Farooq Ahmad Mir',
    farmName: 'Mir Organic Apple Slopes',
    phone: '+91 99061 77211',
    email: '',
    villageName: 'Riverbend Valley Orchard Basin',
    distanceKm: 2.8,
    appleTreeType: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
    appleStage: 'Fruit Development (Pea to Walnut Size)',
    appleVariety: 'Honeycrisp',
    kanals: 10,
    acreage: 1.25,
    treeCount: 220,
    tankeySizeLiters: 1500,
    tankeysRequired: 2,
    hosePipeLengthMeters: 200,
    treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-10-16',
    preferredTimeSlot: 'Mid Morning (09:00 - 12:00)',
    slotNumber: 2,
    status: 'Advance Paid & Scheduled',
    estimatedCost: 3250,
    currency: 'INR',
    paymentStatus: 'Advance Deposit Paid (50%)',
    advanceAmountPaid: 1600,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-99126',
    assignedDriverId: 'DRV-03',
    assignedDriverName: 'Mushtaq Ahmad Lone',
    assignedDriverPhone: '+91 99060 11452',
    chemicalProduct: 'Dithane M-45 + Non-Ionic Sticker',
    dosagePer100Liters: '250 grams / 100 Liters',
    sprayGunType: 'Dual High-Pressure Guns',
    notes: 'Slot 2 of 4 on Oct 16.',
    createdAt: '2026-10-11T15:00:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-307',
    clientName: 'Showkat Ali Shah',
    farmName: 'Shah Family Orchard Block',
    phone: '+91 94192 88122',
    email: '',
    villageName: 'East Ridge Fruit Belt',
    distanceKm: 3.7,
    appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    appleStage: 'Fruit Development (Pea to Walnut Size)',
    appleVariety: 'Kulu Delicious',
    kanals: 14,
    acreage: 1.75,
    treeCount: 250,
    tankeySizeLiters: 1500,
    tankeysRequired: 3,
    hosePipeLengthMeters: 300,
    treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-10-16',
    preferredTimeSlot: 'Afternoon (13:00 - 16:00)',
    slotNumber: 3,
    status: 'Advance Paid & Scheduled',
    estimatedCost: 4950, // ₹1,550 * 3 + ₹300 (300m terraced hose) = ₹4,950
    currency: 'INR',
    paymentStatus: 'Advance Deposit Paid (30%)',
    advanceAmountPaid: 1500,
    paymentMethod: 'Cash Advance Voucher',
    paymentReceiptNumber: 'ADV-INR-99127',
    assignedDriverId: 'DRV-03',
    assignedDriverName: 'Mushtaq Ahmad Lone',
    assignedDriverPhone: '+91 99060 11452',
    chemicalProduct: 'Mancozeb 75% WP',
    dosagePer100Liters: '250 grams / 100 Liters',
    sprayGunType: 'Dual High-Pressure Guns',
    notes: 'Slot 3 of 4 on Oct 16.',
    createdAt: '2026-10-11T16:00:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-308',
    clientName: 'Nisar Ahmad Soofi',
    farmName: 'Soofi Delicious Orchard',
    phone: '+91 94190 99133',
    email: '',
    villageName: 'Central Village Apple Orchards',
    distanceKm: 0.8,
    appleTreeType: 'High-Density Trellis Apple Orchards (Dense Rows, 8-12 ft)',
    appleStage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
    appleVariety: 'Gala',
    kanals: 8,
    acreage: 1.0,
    treeCount: 360,
    tankeySizeLiters: 1000,
    tankeysRequired: 2,
    hosePipeLengthMeters: 100,
    treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-10-16',
    preferredTimeSlot: 'Late Afternoon (16:00 - 19:00)',
    slotNumber: 4,
    status: 'Booking Requested & Confirmed',
    estimatedCost: 2200, // ₹1,100 * 2 = ₹2,200
    currency: 'INR',
    paymentStatus: 'Fully Paid in Advance (100%)',
    advanceAmountPaid: 2200,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-99128',
    assignedDriverId: 'DRV-01',
    assignedDriverName: 'Bilal Ahmad Wani',
    assignedDriverPhone: '+91 94190 88214',
    chemicalProduct: 'Calcium Chloride 300g/100L',
    dosagePer100Liters: '300 grams / 100 Liters',
    sprayGunType: 'Fine Mist Spray Gun',
    notes: 'Slot 4 of 4 on Oct 16. FULL CAPACITY REACHED for Oct 16!',
    createdAt: '2026-10-11T17:00:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-303',
    clientName: 'Bashir Ahmad Khan',
    farmName: 'Valley Sun Apple Estate',
    phone: '+91 97970 91233',
    email: 'bashir.khan@appleorchard.in',
    villageName: 'Riverbend Valley Orchard Basin',
    distanceKm: 2.8,
    location: 'Riverbend Valley Basin Road',
    appleTreeType: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
    appleStage: 'Fruit Development (Pea to Walnut Size)',
    appleVariety: 'Golden Delicious & Granny Smith',
    kanals: 18,
    acreage: 2.25,
    treeCount: 360,
    tankeySizeLiters: 1500,
    tankeysRequired: 4,
    hosePipeLengthMeters: 200,
    treatmentType: 'Codling Moth & Red Spider Mite High-Pressure Spray',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-10-17',
    preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
    slotNumber: 1,
    status: 'Quote Pending',
    estimatedCost: 6350, // ₹1,550 * 4 + ₹150 hose = ₹6,350
    currency: 'INR',
    paymentStatus: 'Unpaid',
    advanceAmountPaid: 0,
    assignedDriverId: 'DRV-02',
    assignedDriverName: 'Ghulam Hassan Mir',
    assignedDriverPhone: '+91 97970 33190',
    chemicalProduct: 'Intrepid 2F + Mite Ovicidal Wash',
    dosagePer100Liters: '100 ml / 100 Liters',
    sprayGunType: 'Dual High-Pressure Orchard Spray Guns',
    notes: 'Riverbank orchard. Tractor stays at irrigation pump staging site.',
    createdAt: '2026-10-11T22:00:00Z',
    applicatorLicenseId: 'VIL-APPL-77',
    notificationSent: true
  },
  {
    id: 'JOB-295',
    clientName: 'Ghulam Mohammad Dar',
    farmName: 'Dar Heritage Apple Orchards',
    phone: '+91 94191 55667',
    email: 'grower@orchard.in',
    villageName: 'Keller (Main Town & Tehsil HQ)',
    distanceKm: 0.5,
    location: 'Keller Main Orchard Road',
    appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    appleStage: 'Dormant Stage (Tree Wash / Horticultural Oil)',
    appleVariety: 'Red Delicious & Kulu Delicious',
    kanals: 14,
    acreage: 1.75,
    treeCount: 240,
    tankeySizeLiters: 1500,
    tankeysRequired: 3,
    hosePipeLengthMeters: 250,
    treatmentType: 'Horticultural Mineral Oil (San Jose Scale & Mite Wash)',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-03-18',
    preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
    slotNumber: 1,
    status: 'Completed',
    estimatedCost: 6900,
    currency: 'INR',
    paymentStatus: 'Fully Paid in Advance (100%)',
    advanceAmountPaid: 6900,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-88101',
    paymentTimestamp: '2026-03-17T18:00:00Z',
    assignedDriverId: 'DRV-01',
    assignedDriverName: 'Bilal Ahmad Wani',
    assignedDriverPhone: '+91 94190 88214',
    tractorModel: '1,500L Standard Orchard Rig',
    trolleyNumber: 'JK-03-TR-4421 (1,500L Tankey)',
    chemicalProduct: 'Horticultural Mineral Oil (2L / 100L water)',
    dosagePer100Liters: '2000 ml / 100 Liters',
    sprayGunType: 'Dual Ceramic High-Pressure Orchard Gun (35 Bar)',
    notes: 'Dormant winter scale wash completed cleanly.',
    driverNotes: 'Full trunk and bark drench completed across 14 kanals before bud swell.',
    createdAt: '2026-03-17T10:00:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-296',
    clientName: 'Ghulam Mohammad Dar',
    farmName: 'Dar Heritage Apple Orchards',
    phone: '+91 94191 55667',
    email: 'grower@orchard.in',
    villageName: 'Keller (Main Town & Tehsil HQ)',
    distanceKm: 0.5,
    location: 'Keller Main Orchard Road',
    appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    appleStage: 'Pink Bud Stage (Pre-Bloom Apple Scab Wash)',
    appleVariety: 'Red Delicious & Kulu Delicious',
    kanals: 14,
    acreage: 1.75,
    treeCount: 240,
    tankeySizeLiters: 1500,
    tankeysRequired: 2,
    hosePipeLengthMeters: 200,
    treatmentType: 'Pre-Bloom Flower & Pollination Booster',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-04-22',
    preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
    slotNumber: 2,
    status: 'Completed',
    estimatedCost: 4650,
    currency: 'INR',
    paymentStatus: 'Fully Paid in Advance (100%)',
    advanceAmountPaid: 4650,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-89210',
    paymentTimestamp: '2026-04-21T16:00:00Z',
    assignedDriverId: 'DRV-02',
    assignedDriverName: 'Ghulam Hassan Mir',
    assignedDriverPhone: '+91 97970 33190',
    tractorModel: '1,000L Compact Village Rig',
    trolleyNumber: 'JK-03-TR-8910 (1000L Narrow Rig)',
    chemicalProduct: 'Solubor Boron (100g/100L) + Zinc Chelate',
    dosagePer100Liters: '100 grams / 100 Liters',
    sprayGunType: 'Fine Atomizing High-Pressure Spray Gun',
    notes: 'Pink bud flower cluster boost prior to bee activity.',
    driverNotes: 'Zero drift in early morning calm window. Uniform flower cluster coverage.',
    createdAt: '2026-04-21T09:00:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-297',
    clientName: 'Ghulam Mohammad Dar',
    farmName: 'Dar Heritage Apple Orchards',
    phone: '+91 94191 55667',
    email: 'grower@orchard.in',
    villageName: 'Keller (Main Town & Tehsil HQ)',
    distanceKm: 0.5,
    location: 'Keller Main Orchard Road',
    appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    appleStage: 'Petal Fall (Calyx Stage)',
    appleVariety: 'Red Delicious & Kulu Delicious',
    kanals: 14,
    acreage: 1.75,
    treeCount: 240,
    tankeySizeLiters: 1500,
    tankeysRequired: 3,
    hosePipeLengthMeters: 250,
    treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-05-19',
    preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
    slotNumber: 1,
    status: 'Completed',
    estimatedCost: 6900,
    currency: 'INR',
    paymentStatus: 'Fully Paid in Advance (100%)',
    advanceAmountPaid: 6900,
    paymentMethod: 'Cash Advance Voucher',
    paymentReceiptNumber: 'ADV-INR-90455',
    paymentTimestamp: '2026-05-18T17:00:00Z',
    assignedDriverId: 'DRV-01',
    assignedDriverName: 'Bilal Ahmad Wani',
    assignedDriverPhone: '+91 94190 88214',
    tractorModel: '1,500L Standard Orchard Rig',
    trolleyNumber: 'JK-03-TR-4421 (1,500L Tankey)',
    chemicalProduct: 'Captan 50% WP (200g/100L) + Non-Ionic Sticker',
    dosagePer100Liters: '200 grams / 100 Liters',
    sprayGunType: 'Dual Ceramic High-Pressure Orchard Gun (35 Bar)',
    notes: 'Post-rain petal fall protective wash.',
    driverNotes: 'Post-rain petal fall protective wash completed within 24 hours.',
    createdAt: '2026-05-18T11:30:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-298',
    clientName: 'Ghulam Mohammad Dar',
    farmName: 'Dar Heritage Apple Orchards',
    phone: '+91 94191 55667',
    email: 'grower@orchard.in',
    villageName: 'Keller (Main Town & Tehsil HQ)',
    distanceKm: 0.5,
    location: 'Keller Main Orchard Road',
    appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    appleStage: 'Fruit Development (Pea to Walnut Size)',
    appleVariety: 'Red Delicious & Kulu Delicious',
    kanals: 14,
    acreage: 1.75,
    treeCount: 240,
    tankeySizeLiters: 1500,
    tankeysRequired: 4,
    hosePipeLengthMeters: 300,
    treatmentType: 'Codling Moth & Red Spider Mite High-Pressure Spray',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-07-08',
    preferredTimeSlot: 'Early Morning (06:00 - 09:00)',
    slotNumber: 1,
    status: 'Completed',
    estimatedCost: 9300,
    currency: 'INR',
    paymentStatus: 'Fully Paid in Advance (100%)',
    advanceAmountPaid: 9300,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-93812',
    paymentTimestamp: '2026-07-07T19:00:00Z',
    assignedDriverId: 'DRV-03',
    assignedDriverName: 'Mushtaq Ahmad Lone',
    assignedDriverPhone: '+91 99060 11452',
    tractorModel: '2,000L Heavy Estate Rig',
    trolleyNumber: 'JK-03-TR-6532 (2000L Heavy Tankey)',
    chemicalProduct: 'Intrepid 2F + Abamectin Mite Ovicidal Spray',
    dosagePer100Liters: '100 ml / 100 Liters',
    sprayGunType: 'Dual High-Pressure Orchard Spray Guns',
    notes: 'Summer codling moth and European red mite control.',
    driverNotes: '300m terraced hose rollout along upper ridge. Thorough underside leaf coverage.',
    createdAt: '2026-07-07T12:00:00Z',
    notificationSent: true
  },
  {
    id: 'JOB-299',
    clientName: 'Ghulam Mohammad Dar',
    farmName: 'Dar Heritage Apple Orchards',
    phone: '+91 94191 55667',
    email: 'grower@orchard.in',
    villageName: 'Keller (Main Town & Tehsil HQ)',
    distanceKm: 0.5,
    location: 'Keller Main Orchard Road',
    appleTreeType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    appleStage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
    appleVariety: 'Red Delicious & Kulu Delicious',
    kanals: 14,
    acreage: 1.75,
    treeCount: 240,
    tankeySizeLiters: 1500,
    tankeysRequired: 3,
    hosePipeLengthMeters: 200,
    treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
    equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
    targetDate: '2026-09-12',
    preferredTimeSlot: 'Late Afternoon (16:00 - 19:00)',
    slotNumber: 4,
    status: 'Invoiced & Fully Paid',
    estimatedCost: 6900,
    currency: 'INR',
    paymentStatus: 'Fully Paid in Advance (100%)',
    advanceAmountPaid: 6900,
    paymentMethod: 'UPI / Instant Bank Pay',
    paymentReceiptNumber: 'ADV-INR-97440',
    paymentTimestamp: '2026-09-11T16:30:00Z',
    assignedDriverId: 'DRV-02',
    assignedDriverName: 'Ghulam Hassan Mir',
    assignedDriverPhone: '+91 97970 33190',
    tractorModel: '1,000L Compact Village Rig',
    trolleyNumber: 'JK-03-TR-8910 (1000L Narrow Rig)',
    chemicalProduct: 'Calcium Chloride (300g/100L) + Boron',
    dosagePer100Liters: '300 grams / 100 Liters',
    sprayGunType: 'Fine Atomizing High-Pressure Spray Gun',
    notes: 'Pre-harvest bitter pit prevention & crisp skin wash.',
    driverNotes: 'Pre-harvest fruit skin firmness wash completed cleanly in cool evening air.',
    createdAt: '2026-09-11T10:15:00Z',
    notificationSent: true
  }
];

export const INITIAL_NOTIFICATIONS: GrowerNotification[] = [
  {
    id: 'NOTIF-801',
    jobId: 'JOB-301',
    growerName: 'Ghulam Mohammad Dar',
    phone: '+91 94191 55667',
    villageName: 'Keller (Main Town & Tehsil HQ)',
    targetDate: '2026-10-15',
    timeSlot: 'Early Morning (06:00 - 09:00)',
    isAvailable: true,
    slotNumber: 1,
    message: '✅ G&M Agrotech Solutions - Spray Slot Reserved! Hello Ghulam Mohammad Dar, your booking for 2026-10-15 (Early Morning) at Keller (14 Kanals) is AVAILABLE & CONFIRMED. Daily Slot #1 of 4 is locked for tractor trolley dispatch.',
    status: 'Confirmed Available',
    timestamp: '2026-10-11T18:05:00Z',
    read: false
  },
  {
    id: 'NOTIF-802',
    jobId: 'JOB-308',
    growerName: 'Nisar Ahmad Soofi',
    phone: '+91 94190 99133',
    villageName: 'Gatipora (Goti Pora)',
    targetDate: '2026-10-16',
    timeSlot: 'Late Afternoon (16:00 - 19:00)',
    isAvailable: true,
    slotNumber: 4,
    message: '✅ G&M Agrotech Solutions - Spray Slot Reserved! Hello Nisar Ahmad Soofi, your booking for 2026-10-16 (Late Afternoon) is AVAILABLE & CONFIRMED. Daily Slot #4 of 4 is locked (Capacity reached for Oct 16).',
    status: 'Confirmed Available',
    timestamp: '2026-10-11T17:05:00Z',
    read: false
  },
  {
    id: 'NOTIF-803',
    jobId: 'JOB-304',
    growerName: 'Mushtaq Ahmad Wani',
    phone: '+91 94190 43288',
    villageName: 'Barthipora (Berthi Pora)',
    targetDate: '2026-10-15',
    timeSlot: 'Mid Morning (09:00 - 12:00)',
    isAvailable: true,
    slotNumber: 2,
    message: '✅ Slot #2 confirmed for Wani Red Royal Orchard (8 Kanals). Captan 50% WP formulation scheduled with 200m hose rollout.',
    status: 'Confirmed Available',
    timestamp: '2026-10-11T15:30:00Z',
    read: true
  },
  {
    id: 'NOTIF-804',
    jobId: 'JOB-302',
    growerName: 'Tariq Ahmad Lone',
    phone: '+91 97970 84390',
    villageName: 'Kathohalan (Kathu Hallan)',
    targetDate: '2026-10-16',
    timeSlot: 'Early Morning (06:00 - 09:00)',
    isAvailable: true,
    slotNumber: 1,
    message: '🚜 Rig En Route: Ghulam Hassan Mir is filling 1,000L tankey for Lone High-Density Gala Orchard.',
    status: 'Confirmed Available',
    timestamp: '2026-10-11T14:20:00Z',
    read: true
  },
  {
    id: 'NOTIF-805',
    jobId: 'JOB-306',
    growerName: 'Farooq Ahmad Mir',
    phone: '+91 99061 77211',
    villageName: 'Moshwara (Meshwar)',
    targetDate: '2026-10-16',
    timeSlot: 'Mid Morning (09:00 - 12:00)',
    isAvailable: true,
    slotNumber: 2,
    message: '✅ Booking Confirmed: 10 Kanals at Moshwara scheduled for Dithane M-45 fungicide wash. Advance deposit verified.',
    status: 'Confirmed Available',
    timestamp: '2026-10-11T13:10:00Z',
    read: true
  }
];

export const INITIAL_ORCHARD_BLOCKS: OrchardBlock[] = [
  {
    id: 'BLK-A1',
    code: 'BLK-A1',
    name: 'North Ridge Red Delicious',
    sector: 'Sector A · Upper North',
    orchardName: 'Dar Heritage Apple Orchards',
    villageName: 'Keller (Main Town & Tehsil HQ)',
    variety: 'Red Delicious & Kulu',
    canopyType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    kanals: 5.5,
    trees: 98,
    elevationMeters: 1940,
    hoseRequiredMeters: 250,
    currentStatus: 'Completed',
    lastSprayedDate: '2026-11-18',
    nextRecommendedStage: 'Post-Harvest Copper Wash',
    assignedDriver: 'Bilal Ahmad Wani',
    scabRisk: 'Protected',
    polygon: [[70, 55], [320, 48], [345, 210], [210, 235], [65, 200]],
    centroid: [200, 145],
    history: [
      {
        id: 'H-A1-05',
        date: '2026-11-18',
        stage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
        treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
        chemicalProduct: 'Calcium Chloride 300g/100L + Solubor Boron',
        dosage: '300g / 100L water',
        tankeysUsed: 2,
        pressureBar: 34.5,
        driverName: 'Bilal Ahmad Wani',
        windMph: 4.2,
        humidityPct: 64,
        notes: 'Upper canopy leader drenched cleanly with 250m reinforced hose.',
        status: 'Completed'
      },
      {
        id: 'H-A1-04',
        date: '2026-08-14',
        stage: 'Fruit Development (Pea to Walnut Size)',
        treatmentType: 'Codling Moth & Red Spider Mite High-Pressure Spray',
        chemicalProduct: 'Intrepid 2F + Abamectin Mite Ovicidal',
        dosage: '100ml / 100L water',
        tankeysUsed: 2,
        pressureBar: 35.0,
        driverName: 'Bilal Ahmad Wani',
        windMph: 3.8,
        humidityPct: 61,
        notes: 'Zero leaf curl or mite webbing detected post-run.',
        status: 'Completed'
      },
      {
        id: 'H-A1-03',
        date: '2026-05-19',
        stage: 'Petal Fall (Calyx Stage)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Captan 50% WP + Non-Ionic Sticker',
        dosage: '200g / 100L water',
        tankeysUsed: 2,
        pressureBar: 34.0,
        driverName: 'Bilal Ahmad Wani',
        windMph: 4.5,
        humidityPct: 66,
        notes: 'Post-rain protective coverage completed within 18 hours.',
        status: 'Completed'
      },
      {
        id: 'H-A1-02',
        date: '2026-04-22',
        stage: 'Pink Bud Stage (Pre-Bloom Apple Scab Wash)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Mancozeb 75% WP',
        dosage: '250g / 100L water',
        tankeysUsed: 2,
        pressureBar: 34.0,
        driverName: 'Ghulam Hassan Mir',
        windMph: 4.0,
        humidityPct: 58,
        status: 'Completed'
      },
      {
        id: 'H-A1-01',
        date: '2026-03-18',
        stage: 'Dormant Stage (Tree Wash / Horticultural Oil)',
        treatmentType: 'Horticultural Mineral Oil (San Jose Scale & Mite Wash)',
        chemicalProduct: 'Horticultural Mineral Oil (2L/100L)',
        dosage: '2000ml / 100L water',
        tankeysUsed: 2,
        pressureBar: 35.0,
        driverName: 'Bilal Ahmad Wani',
        windMph: 3.1,
        humidityPct: 68,
        notes: 'Full winter trunk & bark drench.',
        status: 'Completed'
      }
    ]
  },
  {
    id: 'BLK-A2',
    code: 'BLK-A2',
    name: 'Upper Terrace Gala Block',
    sector: 'Sector A · Upper North',
    orchardName: 'Lone High-Density Gala Orchard',
    villageName: 'Kathohalan (Kathu Hallan)',
    variety: 'Gala & Honeycrisp',
    canopyType: 'High-Density Trellis Apple Orchards (Dense Rows, 8-12 ft)',
    kanals: 4.5,
    trees: 195,
    elevationMeters: 1965,
    hoseRequiredMeters: 200,
    currentStatus: 'In Progress',
    lastSprayedDate: '2026-10-08',
    nextRecommendedStage: 'Pre-Harvest Color & Stop-Drop Wash',
    scheduledDate: '2026-11-22',
    assignedDriver: 'Ghulam Hassan Mir',
    scabRisk: 'Monitor',
    polygon: [[340, 48], [625, 58], [610, 225], [360, 212]],
    centroid: [485, 136],
    history: [
      {
        id: 'H-A2-05',
        date: '2026-11-22',
        stage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
        treatmentType: 'Harvest Color Enhancer & Stop-Drop Spray',
        chemicalProduct: 'Calcium Chloride + Potassium Foliar Spray',
        dosage: '300g / 100L water',
        tankeysUsed: 2,
        pressureBar: 32.0,
        driverName: 'Ghulam Hassan Mir',
        windMph: 4.8,
        humidityPct: 62,
        notes: 'Tractor staged on upper bend; 200m hose rolled across trellis rows 1–14.',
        status: 'En Route'
      },
      {
        id: 'H-A2-04',
        date: '2026-10-08',
        stage: 'Fruit Development (Pea to Walnut Size)',
        treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
        chemicalProduct: 'Calcium Chloride + Solubor Boron',
        dosage: '250g / 100L water',
        tankeysUsed: 2,
        pressureBar: 31.5,
        driverName: 'Ghulam Hassan Mir',
        status: 'Completed'
      },
      {
        id: 'H-A2-03',
        date: '2026-06-14',
        stage: 'Petal Fall (Calyx Stage)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Luna Sensation + Captan 50% WP',
        dosage: '180g / 100L water',
        tankeysUsed: 2,
        pressureBar: 32.0,
        driverName: 'Ghulam Hassan Mir',
        status: 'Completed'
      },
      {
        id: 'H-A2-02',
        date: '2026-04-02',
        stage: 'Silver Tip & Green Tip',
        treatmentType: 'Horticultural Mineral Oil (San Jose Scale & Mite Wash)',
        chemicalProduct: 'Horticultural Mineral Oil + Copper Oxychloride',
        dosage: '1500ml / 100L water',
        tankeysUsed: 2,
        pressureBar: 33.0,
        driverName: 'Bilal Ahmad Wani',
        status: 'Completed'
      }
    ]
  },
  {
    id: 'BLK-A3',
    code: 'BLK-A3',
    name: 'East Slope Golden Block',
    sector: 'Sector A · East Ridge',
    orchardName: 'Valley Sun Apple Estate',
    villageName: 'Devpora (Doompora)',
    variety: 'Golden Delicious',
    canopyType: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
    kanals: 6.0,
    trees: 145,
    elevationMeters: 1925,
    hoseRequiredMeters: 250,
    currentStatus: 'Spray Due',
    lastSprayedDate: '2026-09-29',
    nextRecommendedStage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
    assignedDriver: 'Mushtaq Ahmad Lone',
    scabRisk: 'Elevated',
    polygon: [[642, 62], [935, 95], [918, 255], [625, 228]],
    centroid: [780, 160],
    history: [
      {
        id: 'H-A3-03',
        date: '2026-09-29',
        stage: 'Fruit Development (Pea to Walnut Size)',
        treatmentType: 'Codling Moth & Red Spider Mite High-Pressure Spray',
        chemicalProduct: 'Intrepid 2F + Micronutrients',
        dosage: '100ml / 100L water',
        tankeysUsed: 3,
        pressureBar: 34.0,
        driverName: 'Mushtaq Ahmad Lone',
        status: 'Completed'
      },
      {
        id: 'H-A3-02',
        date: '2026-05-24',
        stage: 'Petal Fall (Calyx Stage)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Mancozeb 75% WP + Sticker',
        dosage: '250g / 100L water',
        tankeysUsed: 3,
        pressureBar: 33.5,
        driverName: 'Mushtaq Ahmad Lone',
        status: 'Completed'
      }
    ]
  },
  {
    id: 'BLK-B1',
    code: 'BLK-B1',
    name: 'Central Road Kulu Block',
    sector: 'Sector B · Core Road',
    orchardName: 'Dar Heritage Apple Orchards',
    villageName: 'Keller (Main Town & Tehsil HQ)',
    variety: 'Kulu Delicious',
    canopyType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    kanals: 8.5,
    trees: 142,
    elevationMeters: 1890,
    hoseRequiredMeters: 150,
    currentStatus: 'Completed',
    lastSprayedDate: '2026-11-20',
    nextRecommendedStage: 'Dormant Clean-up Inspection',
    assignedDriver: 'Bilal Ahmad Wani',
    scabRisk: 'Protected',
    polygon: [[65, 222], [350, 232], [335, 412], [60, 395]],
    centroid: [205, 315],
    history: [
      {
        id: 'H-B1-04',
        date: '2026-11-20',
        stage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
        treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
        chemicalProduct: 'Calcium Chloride 300g/100L + Boron',
        dosage: '300g / 100L water',
        tankeysUsed: 3,
        pressureBar: 35.0,
        driverName: 'Bilal Ahmad Wani',
        windMph: 3.9,
        humidityPct: 65,
        notes: 'Direct roadside staging beside tractor main lane. Fastest turnaround.',
        status: 'Completed'
      },
      {
        id: 'H-B1-03',
        date: '2026-07-19',
        stage: 'Fruit Development (Pea to Walnut Size)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Dithane M-45 + Sticker',
        dosage: '250g / 100L water',
        tankeysUsed: 3,
        pressureBar: 34.0,
        driverName: 'Bilal Ahmad Wani',
        status: 'Completed'
      },
      {
        id: 'H-B1-02',
        date: '2026-04-28',
        stage: 'Pink Bud Stage (Pre-Bloom Apple Scab Wash)',
        treatmentType: 'Pre-Bloom Flower & Pollination Booster',
        chemicalProduct: 'Solubor Boron + Ziram',
        dosage: '150g / 100L water',
        tankeysUsed: 3,
        pressureBar: 33.5,
        driverName: 'Bilal Ahmad Wani',
        status: 'Completed'
      },
      {
        id: 'H-B1-01',
        date: '2026-03-14',
        stage: 'Dormant Stage (Tree Wash / Horticultural Oil)',
        treatmentType: 'Horticultural Mineral Oil (San Jose Scale & Mite Wash)',
        chemicalProduct: 'Horticultural Mineral Oil (2L/100L)',
        dosage: '2000ml / 100L water',
        tankeysUsed: 3,
        pressureBar: 35.0,
        driverName: 'Bilal Ahmad Wani',
        status: 'Completed'
      }
    ]
  },
  {
    id: 'BLK-B2',
    code: 'BLK-B2',
    name: 'Spring Basin Semi-Dwarf',
    sector: 'Sector B · Canal Belt',
    orchardName: 'Wani Red Royal Orchard',
    villageName: 'Barthipora (Berthi Pora)',
    variety: 'Red Velox & Scarlett',
    canopyType: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
    kanals: 5.0,
    trees: 120,
    elevationMeters: 1882,
    hoseRequiredMeters: 200,
    currentStatus: 'Scheduled',
    lastSprayedDate: '2026-10-12',
    nextRecommendedStage: 'Pre-Harvest Color & Stop-Drop Spray',
    scheduledDate: '2026-11-24',
    assignedDriver: 'Bilal Ahmad Wani',
    scabRisk: 'Protected',
    polygon: [[368, 232], [608, 245], [592, 412], [352, 412]],
    centroid: [480, 325],
    history: [
      {
        id: 'H-B2-03',
        date: '2026-11-24',
        stage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
        treatmentType: 'Harvest Color Enhancer & Stop-Drop Spray',
        chemicalProduct: 'Potassium Nitrate + Boron Foliar',
        dosage: '200g / 100L water',
        tankeysUsed: 2,
        pressureBar: 33.0,
        driverName: 'Bilal Ahmad Wani',
        notes: 'Slot #1 confirmed; spring water intake beside parcel border.',
        status: 'Scheduled'
      },
      {
        id: 'H-B2-02',
        date: '2026-10-12',
        stage: 'Fruit Development (Pea to Walnut Size)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Captan 50% WP + Sticker',
        dosage: '200g / 100L water',
        tankeysUsed: 2,
        pressureBar: 34.0,
        driverName: 'Bilal Ahmad Wani',
        status: 'Completed'
      },
      {
        id: 'H-B2-01',
        date: '2026-04-16',
        stage: 'Silver Tip & Green Tip',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Copper Oxychloride 50% WP',
        dosage: '300g / 100L water',
        tankeysUsed: 2,
        pressureBar: 34.0,
        driverName: 'Ghulam Hassan Mir',
        status: 'Completed'
      }
    ]
  },
  {
    id: 'BLK-B3',
    code: 'BLK-B3',
    name: 'High-Density Trellis Spur',
    sector: 'Sector B · South Canal',
    orchardName: 'Valley Sun Apple Estate',
    villageName: 'Devpora (Doompora)',
    variety: 'Jeromine & Gala',
    canopyType: 'High-Density Trellis Apple Orchards (Dense Rows, 8-12 ft)',
    kanals: 7.0,
    trees: 315,
    elevationMeters: 1898,
    hoseRequiredMeters: 200,
    currentStatus: 'Scheduled',
    lastSprayedDate: '2026-10-19',
    nextRecommendedStage: 'Foliar Calcium & Boron Finishing Wash',
    scheduledDate: '2026-11-23',
    assignedDriver: 'Mushtaq Ahmad Lone',
    scabRisk: 'Monitor',
    polygon: [[624, 248], [916, 274], [898, 434], [610, 412]],
    centroid: [762, 342],
    history: [
      {
        id: 'H-B3-04',
        date: '2026-11-23',
        stage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
        treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
        chemicalProduct: 'Calcium Chloride 300g/100L',
        dosage: '300g / 100L water',
        tankeysUsed: 2,
        pressureBar: 31.0,
        driverName: 'Mushtaq Ahmad Lone',
        status: 'Scheduled'
      },
      {
        id: 'H-B3-03',
        date: '2026-10-19',
        stage: 'Fruit Development (Pea to Walnut Size)',
        treatmentType: 'Codling Moth & Red Spider Mite High-Pressure Spray',
        chemicalProduct: 'Intrepid 2F + Abamectin',
        dosage: '100ml / 100L water',
        tankeysUsed: 2,
        pressureBar: 32.0,
        driverName: 'Mushtaq Ahmad Lone',
        status: 'Completed'
      },
      {
        id: 'H-B3-02',
        date: '2026-06-02',
        stage: 'Petal Fall (Calyx Stage)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Dodine 65% WP',
        dosage: '100g / 100L water',
        tankeysUsed: 2,
        pressureBar: 31.5,
        driverName: 'Mushtaq Ahmad Lone',
        status: 'Completed'
      }
    ]
  },
  {
    id: 'BLK-C1',
    code: 'BLK-C1',
    name: 'Lower Valley Wind Corridor',
    sector: 'Sector C · South Basin',
    orchardName: 'Mir Organic Apple Slopes',
    villageName: 'Moshwara (Meshwar)',
    variety: 'Ambri & American',
    canopyType: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
    kanals: 4.5,
    trees: 112,
    elevationMeters: 1865,
    hoseRequiredMeters: 250,
    currentStatus: 'Weather Hold',
    lastSprayedDate: '2026-10-03',
    nextRecommendedStage: 'Evening Calm Window Calcium Wash',
    assignedDriver: 'Ghulam Hassan Mir',
    scabRisk: 'Monitor',
    polygon: [[75, 434], [472, 444], [456, 575], [88, 558]],
    centroid: [270, 505],
    history: [
      {
        id: 'H-C1-02',
        date: '2026-10-03',
        stage: 'Fruit Development (Pea to Walnut Size)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Mancozeb 75% WP + Sticker',
        dosage: '250g / 100L water',
        tankeysUsed: 2,
        pressureBar: 33.5,
        driverName: 'Ghulam Hassan Mir',
        windMph: 8.6,
        humidityPct: 54,
        notes: 'Afternoon valley gusts > 8 MPH; follow-up run held for early morning window.',
        status: 'Completed'
      }
    ]
  },
  {
    id: 'BLK-C2',
    code: 'BLK-C2',
    name: 'Perimeter Grafted Annex',
    sector: 'Sector C · South Perimeter',
    orchardName: 'Shah Family Orchard Block',
    villageName: 'Batmuran Wanpora',
    variety: 'Red Chief & Delicious',
    canopyType: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
    kanals: 6.5,
    trees: 118,
    elevationMeters: 1874,
    hoseRequiredMeters: 300,
    currentStatus: 'Spray Due',
    lastSprayedDate: '2026-09-18',
    nextRecommendedStage: 'Dormant Copper & Mineral Oil Wash',
    assignedDriver: 'Mushtaq Ahmad Lone',
    scabRisk: 'Elevated',
    polygon: [[495, 444], [892, 456], [865, 578], [482, 575]],
    centroid: [685, 512],
    history: [
      {
        id: 'H-C2-02',
        date: '2026-09-18',
        stage: 'Pre-Harvest Color & Bitter Pit Calcium Wash',
        treatmentType: 'Foliar Calcium & Micronutrient Penetrating Wash',
        chemicalProduct: 'Calcium Chloride 300g/100L',
        dosage: '300g / 100L water',
        tankeysUsed: 3,
        pressureBar: 35.0,
        driverName: 'Mushtaq Ahmad Lone',
        notes: 'Requires 300m terraced pipe rollout from lower culvert.',
        status: 'Completed'
      },
      {
        id: 'H-C2-01',
        date: '2026-05-12',
        stage: 'Petal Fall (Calyx Stage)',
        treatmentType: 'Apple Scab & Black Rot Protective Fungicide',
        chemicalProduct: 'Captan 50% WP',
        dosage: '200g / 100L water',
        tankeysUsed: 3,
        pressureBar: 34.0,
        driverName: 'Mushtaq Ahmad Lone',
        status: 'Completed'
      }
    ]
  }
];

@Injectable({
  providedIn: 'root'
})
export class SprayData {
  private platformId = inject(PLATFORM_ID);
  api = inject(ApiService);

  // Authentication & Dynamic Roles
  currentUser = signal<UserAccount | null>(null);
  isLoggedIn = computed(() => this.currentUser() !== null);
  registeredUsers = signal<UserAccount[]>(this.loadInitialRegisteredUsers());
  dynamicRoles = signal<string[]>(this.loadInitialDynamicRoles());

  // Dynamic RBAC Role
  currentUserRole = computed<AppRole>(() => {
    const user = this.currentUser();
    return user ? user.role : 'GROWER';
  });

  activeDriverId = signal<string>('DRV-01');
  availableDrivers = signal<DriverProfile[]>([]);
  driverLogs = signal<DriverSprayLog[]>([]);
  rateCard = signal<RateCard>(this.loadInitialRateCard());

  jobs = signal<SprayJob[]>([]);
  orchards = signal<GrowerOrchard[]>([]);
  feedbacks = signal<GrowerFeedback[]>([]);
  growerRecords = signal<GrowerOrchardRecord[]>(this.loadInitialRecords());
  notifications = signal<GrowerNotification[]>([]);
  orchardBlocks = signal<OrchardBlock[]>(this.loadInitialOrchardBlocks());
  activeNotificationModal = signal<GrowerNotification | null>(null);

  // OpenWeatherMap Real-Time Telemetry & Drift Safety Service
  liveWeather = signal<WeatherCondition>(this.getInitialWeather());
  weatherLoading = signal<boolean>(false);
  weatherError = signal<string | null>(null);
  weatherLocation = signal<string>('Keller (Main Town & Tehsil HQ)');
  weatherLastRefreshed = signal<Date | null>(new Date());
  private availabilityByDate = signal<Record<string, { bookedCount: number; maxCapacity: number; remainingSlots: number; isAvailable: boolean }>>({});

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchRealtimeWeather(this.weatherLocation());
      void this.loadPublicBackendData();
      void this.restoreBackendSession();
    }
  }

  private async loadPublicBackendData(): Promise<void> {
    const [ratesResult, driversResult] = await Promise.allSettled([
      firstValueFrom(this.api.getRateCard()),
      firstValueFrom(this.api.getDrivers())
    ]);

    if (ratesResult.status === 'fulfilled') {
      this.rateCard.set({ ...DEFAULT_RATE_CARD, ...ratesResult.value.rateCard });
    }
    if (driversResult.status === 'fulfilled') {
      this.availableDrivers.set(driversResult.value.drivers.map((raw) => {
        const driver = raw as unknown as Record<string, unknown>;
        return {
          id: String(driver['id'] || ''),
          name: String(driver['name'] || ''),
          phone: String(driver['phone'] || ''),
          tractorModel: String(driver['rigLabel'] || ''),
          trolleyNumber: String(driver['trolleyNumber'] || ''),
          experienceYears: Number(driver['experienceYears'] || 0),
          assignedZone: String(driver['assignedZone'] || ''),
          status: (driver['status'] || 'AVAILABLE') as DriverProfile['status'],
          rating: Number(driver['rating'] || 0),
          completedJobsCount: Number(driver['completedJobsCount'] || 0)
        };
      }));
    }
    try {
      const { feedbacks } = await firstValueFrom(this.api.getFeedbacks());
      this.feedbacks.set(feedbacks.map((item) => this.mapBackendFeedback(item)));
    } catch {
      this.feedbacks.set([]);
    }
    void this.refreshUpcomingAvailability(14);
  }

  private async refreshUpcomingAvailability(daysCount: number): Promise<void> {
    const base = new Date();
    const dates = Array.from({ length: daysCount }, (_, index) => {
      const date = new Date(base);
      date.setDate(base.getDate() + index);
      return date.toISOString().substring(0, 10);
    });
    await Promise.all(dates.map((date) => this.refreshDateAvailability(date)));
  }

  async refreshDateAvailability(date: string): Promise<void> {
    try {
      const response = await firstValueFrom(this.api.checkAvailability(date));
      const availability = response.availability as Record<string, unknown>;
      this.availabilityByDate.update((current) => ({
        ...current,
        [date]: {
          bookedCount: Number(availability['bookedCount'] || 0),
          maxCapacity: Number(availability['maxCapacity'] || this.MAX_DAILY_BOOKINGS),
          remainingSlots: Number(availability['remainingSlots'] || 0),
          isAvailable: Boolean(availability['isAvailable'])
        }
      }));
    } catch {
      // Keep local display fallback when the availability endpoint is unavailable.
    }
  }

  private async restoreBackendSession(): Promise<void> {
    if (!this.api.hasAuthToken()) return;
    try {
      const { user } = await firstValueFrom(this.api.getCurrentUser());
      this.setCurrentUser(user);
      await this.loadAuthenticatedBackendData();
    } catch {
      this.api.setAuthToken(null);
      if (typeof window !== 'undefined') localStorage.removeItem(STORAGE_KEY_USER);
    }
  }

  private async loadAuthenticatedBackendData(): Promise<void> {
    const user = this.currentUser();
    if (!user) return;

    const requests = [
      firstValueFrom(this.api.getBookings(user.role, undefined, undefined, { pageSize: 100 })),
      firstValueFrom(this.api.getNotifications(undefined, { pageSize: 100 })),
      ...(user.role === 'ADMIN' || user.role === 'DRIVER'
        ? [firstValueFrom(this.api.getDriverLogs(user.driverId, { pageSize: 100 }))]
        : []),
      ...(user.role === 'ADMIN'
        ? [firstValueFrom(this.api.getUsers({ pageSize: 100 })), firstValueFrom(this.api.getRoles({ pageSize: 100 }))]
        : []),
      ...(user.role === 'GROWER' ? [firstValueFrom(this.api.getOrchards({ pageSize: 100 }))] : [])
    ];
    const results = await Promise.allSettled(requests);
    const bookingsResult = results[0];
    if (bookingsResult?.status === 'fulfilled') {
      const response = bookingsResult.value as { bookings: unknown[] };
      this.jobs.set(response.bookings.map((item) => this.mapBackendBooking(item)));
    }
    const notificationsResult = results[1];
    if (notificationsResult?.status === 'fulfilled') {
      const response = notificationsResult.value as { notifications: unknown[] };
      this.notifications.set(response.notifications.map((item) => this.mapBackendNotification(item)));
    }
    let resultIndex = 2;
    if (user.role === 'ADMIN' || user.role === 'DRIVER') {
      const logsResult = results[resultIndex++];
      if (logsResult?.status === 'fulfilled') {
        const response = logsResult.value as { logs: unknown[] };
        this.driverLogs.set(response.logs.map((item) => this.mapBackendDriverLog(item)));
      }
    }
    if (user.role === 'ADMIN') {
      const usersResult = results[resultIndex++];
      if (usersResult?.status === 'fulfilled') {
        this.registeredUsers.set((usersResult.value as { users: UserAccount[] }).users);
      }
      const rolesResult = results[resultIndex];
      if (rolesResult?.status === 'fulfilled') {
        this.dynamicRoles.set((rolesResult.value as { roles: string[] }).roles);
      }
    }
    if (user.role === 'GROWER') {
      const orchardsResult = results[2];
      if (orchardsResult?.status === 'fulfilled') {
        const response = orchardsResult.value as { orchards: unknown[] };
        this.orchards.set(response.orchards.map((orchard) => this.mapBackendOrchard(orchard)));
      }
    }
  }

  private mapBackendOrchard(value: unknown): GrowerOrchard {
    const orchard = value as Record<string, unknown>;
    const treeTypes: Record<string, AppleTreeType> = {
      TRADITIONAL_TALL: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
      SEMI_DWARF: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
      HIGH_DENSITY_TRELLIS: 'High-Density Trellis Apple Orchards (Dense Rows, 8-12 ft)'
    };
    return {
      id: String(orchard['id'] || ''),
      name: String(orchard['name'] || ''),
      villageName: String(orchard['villageName'] || ''),
      areaKanals: Number(orchard['areaKanals'] || 0),
      treeCount: Number(orchard['treeCount'] || 0),
      appleTreeType: treeTypes[String(orchard['appleTreeType'])] || treeTypes['TRADITIONAL_TALL'],
      appleVariety: String(orchard['appleVariety'] || ''),
      createdAt: String(orchard['createdAt'] || '')
    };
  }

  mapBackendBooking(value: unknown): SprayJob {
    const booking = value as Record<string, unknown>;
    const assigned = booking['assignedDriver'] as Record<string, unknown> | null;
    const assignedUser = assigned?.['user'] as Record<string, unknown> | undefined;
    const statusLabels: Record<string, JobStatus> = {
      QUOTE_PENDING: 'Quote Pending',
      BOOKING_REQUESTED_AND_CONFIRMED: 'Booking Requested & Confirmed',
      ADVANCE_PAID_AND_SCHEDULED: 'Advance Paid & Scheduled',
      TANKEY_FILLING_AND_EN_ROUTE: 'Tankey Filling & En Route',
      COMPLETED: 'Completed',
      INVOICED_AND_FULLY_PAID: 'Invoiced & Fully Paid',
      WAITLIST_CAPACITY_FULL: 'Waitlist (Capacity Full)',
      CANCELLED: 'Cancelled'
    };
    const paymentLabels: Record<string, PaymentStatus> = {
      UNPAID: 'Unpaid',
      ADVANCE_DEPOSIT_30_PERCENT: 'Advance Deposit Paid (30%)',
      ADVANCE_DEPOSIT_50_PERCENT: 'Advance Deposit Paid (50%)',
      FULLY_PAID_100_PERCENT: 'Fully Paid in Advance (100%)'
    };
    const treeTypes: Record<string, AppleTreeType> = {
      TRADITIONAL_TALL: 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)',
      SEMI_DWARF: 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)',
      HIGH_DENSITY_TRELLIS: 'High-Density Trellis Apple Orchards (Dense Rows, 8-12 ft)'
    };
    const kanals = Number(booking['kanals'] || 0);
    return {
      id: String(booking['id'] || ''),
      bookingNumber: String(booking['bookingNumber'] || booking['id'] || ''),
      isVerified: Boolean(booking['isVerified']),
      isApproved: Boolean(booking['isApproved']),
      orchardId: String(booking['orchardId'] || '') || undefined,
      clientName: String(booking['growerName'] || ''),
      farmName: String(booking['farmName'] || ''),
      phone: String(booking['phone'] || ''),
      email: String(booking['email'] || ''),
      villageName: String(booking['villageName'] || ''),
      distanceKm: Number(booking['distanceKm'] || 0),
      appleTreeType: treeTypes[String(booking['appleTreeType'])] || treeTypes['TRADITIONAL_TALL'],
      appleStage: String(booking['appleStage'] || '') as AppleStage,
      appleVariety: String(booking['appleVariety'] || ''),
      kanals,
      acreage: kanals / 8,
      treeCount: Number(booking['treeCount'] || 0),
      tankeySizeLiters: Number(booking['tankeySizeLiters'] || 1500),
      tankeysRequired: Number(booking['tankeysRequired'] || 0),
      sprayServiceOption: booking['sprayServiceOption'] === 'OPERATOR_SPRAY' ? 'operator_spray' : 'self_spray',
      hosePipeLengthMeters: Number(booking['hosePipeLengthMeters'] || 0),
      treatmentType: String(booking['treatmentType'] || '') as TreatmentType,
      equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
      targetDate: String(booking['targetDate'] || ''),
      preferredTimeSlot: String(booking['preferredTimeSlot'] || ''),
      slotNumber: Number(booking['slotNumber']) || undefined,
      status: statusLabels[String(booking['status'])] || 'Booking Requested & Confirmed',
      estimatedCost: Number(booking['estimatedCostInr'] || 0),
      currency: String(booking['currency'] || 'INR'),
      paymentStatus: paymentLabels[String(booking['paymentStatus'])] || 'Unpaid',
      advanceAmountPaid: Number(booking['advanceAmountPaidInr'] || 0),
      paymentMethod: booking['paymentMethod'] as SprayJob['paymentMethod'],
      paymentReceiptNumber: String(booking['receiptNumber'] || ''),
      assignedDriverId: String(booking['assignedDriverId'] || ''),
      assignedDriverName: String(assignedUser?.['fullName'] || ''),
      assignedDriverPhone: String(assignedUser?.['phone'] || ''),
      driverNotes: String(booking['driverNotes'] || ''),
      chemicalProduct: String(booking['chemicalProduct'] || ''),
      dosagePer100Liters: String(booking['dosagePer100Liters'] || ''),
      sprayGunType: String(booking['sprayGunType'] || ''),
      notes: String(booking['growerRemarks'] || ''),
      createdAt: String(booking['createdAt'] || '')
    };
  }

  mapBackendNotification(value: unknown): GrowerNotification {
    const item = value as Record<string, unknown>;
    const booking = this.jobs().find((job) => job.id === item['bookingId']);
    const isAvailable = Boolean(item['isAvailable']);
    return {
      id: String(item['id'] || ''),
      jobId: String(item['bookingId'] || ''),
      growerName: String(item['recipient'] || booking?.clientName || ''),
      phone: String(item['phone'] || ''),
      villageName: booking?.villageName || '',
      targetDate: String(item['targetDate'] || ''),
      timeSlot: booking?.preferredTimeSlot || '',
      isAvailable,
      slotNumber: Number(item['slotNumber']) || undefined,
      message: String(item['message'] || ''),
      status: isAvailable ? 'Confirmed Available' : 'Waitlist (Date Full)',
      timestamp: String(item['createdAt'] || ''),
      read: Boolean(item['read'])
    };
  }

  mapBackendDriverLog(value: unknown): DriverSprayLog {
    const item = value as Record<string, unknown>;
    const driver = item['driver'] as Record<string, unknown> | undefined;
    const driverUser = driver?.['user'] as Record<string, unknown> | undefined;
    return {
      id: String(item['id'] || ''),
      jobId: String(item['bookingId'] || ''),
      driverId: String(item['driverId'] || ''),
      driverName: String(driverUser?.['fullName'] || ''),
      actualTankeysPumped: Number(item['actualTankeysPumped'] || 0),
      operatingBarPressure: Number(item['operatingBarPressure'] || 0),
      hoseLengthDeployedMeters: Number(item['hoseLengthDeployedMeters'] || 0),
      dieselConsumedLitres: Number(item['dieselConsumedLitres'] || 0),
      chemicalsAppliedSummary: String(item['chemicalsAppliedSummary'] || ''),
      loggedAt: String(item['completedAt'] || ''),
      notes: String(item['notes'] || '')
    };
  }

  mapBackendFeedback(value: unknown): GrowerFeedback {
    const item = value as Record<string, unknown>;
    return {
      id: String(item['id'] || ''),
      growerName: String(item['growerName'] || ''),
      villageName: String(item['villageName'] || ''),
      rating: Number(item['rating'] || 0),
      reviewText: String(item['reviewText'] || ''),
      treatmentDone: String(item['treatmentDone'] || ''),
      tankeyCount: Number(item['tankeyCount'] || 0),
      sprayDate: String(item['createdAt'] || ''),
      distanceKm: 0,
      appleVariety: '',
      yieldImprovementNotes: '',
      verifiedBookingId: ''
    };
  }

  // Global Booking Dialog State (opens on-demand instead of page redirection)
  bookingModalOpen = signal<boolean>(false);
  bookingPrefill = signal<{
    treatmentType?: TreatmentType;
    targetDate?: string;
    tankeySizeLiters?: number;
    sprayServiceOption?: SprayServiceOption;
    orchardId?: string;
  } | null>(null);
  loginPromptReason = signal<string>('');

  openBookingModal(prefill?: {
    treatmentType?: TreatmentType;
    targetDate?: string;
    tankeySizeLiters?: number;
    sprayServiceOption?: SprayServiceOption;
    orchardId?: string;
  }): void {
    // Strictly restrict bookings to logged-in growers (no public bookings allowed)
    if (!this.isLoggedIn()) {
      this.bookingPrefill.set(prefill || null);
      this.loginPromptReason.set(
        'Orchard spray bookings are restricted to registered growers. Please sign in or register to book a spray run.'
      );
      this.activeTab.set('login');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    if (this.currentUserRole() !== 'GROWER' && this.currentUserRole() !== 'ADMIN') {
      this.loginPromptReason.set(
        'Driver accounts cannot place grower bookings. Please sign in with a registered Grower account.'
      );
      this.activeTab.set('login');
      return;
    }

    this.bookingPrefill.set(prefill || null);
    this.bookingModalOpen.set(true);
  }

  closeBookingModal(): void {
    this.bookingModalOpen.set(false);
    this.bookingPrefill.set(null);
  }

  // Active Navigation Tab: default 'home' before login
  activeTab = signal<string>(this.determineInitialTab());

  villages = signal<VillageLocation[]>(VILLAGE_LOCATIONS);
  subscriptionPlans = signal<OrchardSubscriptionPlan[]>(SUBSCRIPTION_PLANS);

  // Daily capacity constant: Up to 4 bookings in a day for tractor & trolley tankey rig
  readonly MAX_DAILY_BOOKINGS = 4;

  // Active driver computed
  currentDriver = computed(() => {
    const list = this.availableDrivers();
    const u = this.currentUser();
    const id = u?.driverId || this.activeDriverId();
    return list.find(d => d.id === id) || list[0];
  });

  // Bookings specifically for the currently logged-in Grower
  growerBookings = computed(() => {
    const u = this.currentUser();
    const all = this.jobs();
    if (!u) return all.slice(0, 3);
    const qName = (u.name || '').toLowerCase().trim();
    const qPhone = (u.phone || '').trim();
    const qEmail = (u.email || '').toLowerCase().trim();

    const matches = all.filter(j => {
      const jName = (j.clientName || '').toLowerCase();
      const jPhone = (j.phone || '');
      const jEmail = (j.email || '').toLowerCase();
      return (qName && (jName.includes(qName) || qName.includes(jName))) ||
             (qPhone && jPhone.includes(qPhone)) ||
             (qEmail && jEmail === qEmail);
    });

    if (u.role === 'GROWER') {
      return matches;
    }
    return matches.length > 0 ? matches : all;
  });

  // Bookings assigned to Driver
  driverAssignedJobs = computed(() => {
    const u = this.currentUser();
    const dId = u?.driverId || this.activeDriverId();
    const all = this.jobs();
    const filtered = all.filter(j => j.assignedDriverId === dId);
    return filtered.length > 0 ? filtered : all.slice(0, 3);
  });

  // Computed metrics
  totalScheduledKanals = computed(() => {
    return this.jobs().reduce((acc, job) => acc + (job.status !== 'Completed' && job.status !== 'Waitlist (Capacity Full)' && job.status !== 'Cancelled' ? job.kanals : 0), 0);
  });

  totalScheduledAcres = computed(() => {
    return this.totalScheduledKanals() / 8.0;
  });

  totalScheduledTankeys = computed(() => {
    return this.jobs().reduce((acc, job) => acc + (job.status !== 'Completed' && job.status !== 'Waitlist (Capacity Full)' && job.status !== 'Cancelled' ? job.tankeysRequired : 0), 0);
  });

  totalCompletedJobs = computed(() => {
    return this.jobs().filter(job => job.status === 'Completed').length;
  });

  pendingQuotesCount = computed(() => {
    return this.jobs().filter(job => job.status === 'Quote Pending').length;
  });

  activeFleetJobsCount = computed(() => {
    return this.jobs().filter(job =>
      job.status === 'Advance Paid & Scheduled' ||
      job.status === 'Booking Requested & Confirmed' ||
      job.status === 'Tankey Filling & En Route'
    ).length;
  });

  adminBookingFilter = signal<{ status: 'All' | 'ACTIVE' | 'COMPLETED'; paymentStatus: 'ALL' | 'PAID' | 'UNPAID' }>({
    status: 'ACTIVE',
    paymentStatus: 'ALL',
  });

  openAdminBookingsWithFilter(status: 'All' | 'ACTIVE' | 'COMPLETED', paymentStatus: 'ALL' | 'PAID' | 'UNPAID' = 'ALL'): void {
    this.adminBookingFilter.set({ status, paymentStatus });
    this.activeTab.set('dispatch-bookings');
  }

  advancePaidTotalAmount = computed(() => {
    return this.jobs()
      .filter((job) => job.status !== 'Cancelled')
      .reduce((acc, job) => acc + (job.advanceAmountPaid || 0), 0);
  });

  totalRevenueInr = computed(() => {
    return this.jobs()
      .filter((job) => job.status !== 'Cancelled')
      .reduce((acc, job) => acc + (job.estimatedCost || 0), 0);
  });

  totalUnpaidInr = computed(() => {
    return Math.max(0, this.totalRevenueInr() - this.advancePaidTotalAmount());
  });

  averageRating = computed(() => {
    const list = this.feedbacks();
    if (list.length === 0) return 5.0;
    const sum = list.reduce((acc, f) => acc + f.rating, 0);
    return Math.round((sum / list.length) * 10) / 10;
  });

  unreadNotificationCount = computed(() => {
    return this.notifications().filter(n => !n.read).length;
  });

  // Role and RBAC Management
  getAllKnownUsers(): UserAccount[] {
    return this.registeredUsers();
  }

  async login(email: string, password?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await firstValueFrom(this.api.login({ email: email.trim(), password: password || '' }));
      if (!response.success || !response.user || !response.token) {
        return { success: false, error: response.error || 'The server did not create an authenticated session.' };
      }
      this.api.setAuthToken(response.token);
      this.setCurrentUser(response.user);
      await this.loadAuthenticatedBackendData();
      if (this.bookingPrefill() && (response.user.role === 'GROWER' || response.user.role === 'ADMIN')) {
      const prefill = this.bookingPrefill();
      setTimeout(() => {
        this.openBookingModal(prefill || undefined);
      }, 50);
      }
      return { success: true };
    } catch (error) {
      const responseError = (error as { error?: { error?: string } }).error?.error;
      return { success: false, error: responseError || 'Unable to sign in. Check your credentials and backend connection.' };
    }
  }

  setCurrentUser(user: UserAccount): void {
    this.currentUser.set(user);
    if (user.driverId) {
      this.activeDriverId.set(user.driverId);
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
      } catch (e) {
        console.warn('Failed to save user', e);
      }
    }

    // Direct them to their primary bookings view!
    if (user.role === 'DRIVER') {
      this.activeTab.set('driver-bookings');
    } else if (user.role === 'ADMIN') {
      this.activeTab.set('dispatch');
    } else {
      this.activeTab.set('grower-bookings');
    }
  }

  /**
   * Public Self-Registration strictly for Apple Growers & Orchardists
   */
  async registerGrower(data: {
    name: string;
    email: string;
    password?: string;
    phone: string;
    villageName?: string;
    farmName?: string;
  }): Promise<{ success: boolean; user?: UserAccount; error?: string }> {
    try {
      const response = await firstValueFrom(this.api.register({
        ...data,
        name: data.name.trim(),
        email: data.email.toLowerCase().trim(),
        phone: data.phone.trim(),
        password: data.password || ''
      }));
      if (!response.success || !response.user || !response.token) {
        return { success: false, error: response.error || 'The server did not create an authenticated session.' };
      }
      this.api.setAuthToken(response.token);
      this.setCurrentUser(response.user);
      await this.loadAuthenticatedBackendData();
      return { success: true, user: response.user };
    } catch (error) {
      const responseError = (error as { error?: { error?: string } }).error?.error;
      return { success: false, error: responseError || 'Unable to register. Check your details and backend connection.' };
    }
  }

  registerUser(userData: {
    name: string;
    email: string;
    password?: string;
    role: string;
    phone: string;
    villageName?: string;
    farmName?: string;
    tractorModel?: string;
    trolleyNumber?: string;
  }): Promise<{ success: boolean; user?: UserAccount; error?: string }> {
    const normRole = (userData.role || 'GROWER').trim().toUpperCase();
    if (normRole !== 'GROWER') {
      return Promise.resolve({
        success: false,
        error: 'Public self-registration is restricted to Apple Growers. Staff, driver, and supervisor accounts must be registered by a system administrator.'
      });
    }
    return this.registerGrower(userData);
  }

  /**
   * Administrator Staff Onboarding: Admin can create and provision accounts
   * for Drivers, Supervisors, Agronomists, or any system staff role.
   */
  adminRegisterStaff(staffData: {
    name: string;
    email: string;
    password?: string;
    role: string;
    phone: string;
    villageName?: string;
    farmName?: string;
    tractorModel?: string;
    trolleyNumber?: string;
    tankeyCapacity?: number;
    assignedZone?: string;
  }): Promise<{ success: boolean; user?: UserAccount; error?: string }> {
    if (this.currentUserRole() !== 'ADMIN') {
      return Promise.resolve({ success: false, error: 'Permission denied: Only administrators can onboard or register staff accounts.' });
    }
    const normRole = staffData.role.trim().toUpperCase();
    if (!normRole) {
      return Promise.resolve({ success: false, error: 'Please specify an operational role for the staff member.' });
    }
    return firstValueFrom(this.api.createUser({
      name: staffData.name.trim(),
      email: staffData.email.toLowerCase().trim(),
      password: staffData.password || '',
      role: normRole,
      phone: staffData.phone.trim(),
      villageName: staffData.villageName,
      farmName: staffData.farmName,
      rigLabel: staffData.tractorModel,
      trolleyNumber: staffData.trolleyNumber,
      tankeyCapacity: staffData.tankeyCapacity,
      assignedZone: staffData.assignedZone
    })).then(async ({ user }) => {
      this.registeredUsers.update((users) => [user, ...users.filter((item) => item.id !== user.id)]);
      await this.loadPublicBackendData();
      return { success: true, user };
    }).catch((error: unknown) => {
      const responseError = (error as { error?: { error?: string } }).error?.error;
      return { success: false, error: responseError || 'Unable to create staff account.' };
    });
  }

  /**
   * Administrator Remove User Account
   */
  async adminDeleteUser(userId: string): Promise<{ success: boolean; error?: string }> {
    if (this.currentUserRole() !== 'ADMIN') {
      return { success: false, error: 'Permission denied: Only administrators can delete user accounts.' };
    }
    try {
      await firstValueFrom(this.api.deleteUser(userId));
      this.registeredUsers.update((users) => users.filter((user) => user.id !== userId));
      return { success: true };
    } catch (error) {
      const responseError = (error as { error?: { error?: string } }).error?.error;
      return { success: false, error: responseError || 'Unable to delete user account.' };
    }
  }

  /**
   * Administrator Update User Role
   */
  adminUpdateUserRole(userId: string, newRole: string): { success: boolean; error?: string } {
    if (this.currentUserRole() !== 'ADMIN') {
      return { success: false, error: 'Permission denied: Only administrators can modify roles.' };
    }

    const cleanRole = newRole.trim().toUpperCase();
    this.registeredUsers.update(users => users.map(u => {
      if (u.id === userId) {
        return { ...u, role: cleanRole };
      }
      return u;
    }));
    this.persistRegisteredUsers();

    return { success: true };
  }

  logout(): void {
    this.currentUser.set(null);
    this.api.setAuthToken(null);
    this.bookingModalOpen.set(false);
    this.bookingPrefill.set(null);
    this.loginPromptReason.set('');
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.removeItem(STORAGE_KEY_USER);
      } catch (e) {
        console.warn('Failed to remove user', e);
      }
    }
    this.activeTab.set('home');
  }

  async addDynamicRole(newRole: string): Promise<{ success: boolean; error?: string }> {
    if (this.currentUserRole() !== 'ADMIN') {
      return { success: false, error: 'Permission denied: Only administrators can define new system roles.' };
    }
    const roleClean = newRole.trim().toUpperCase();
    if (!roleClean) return { success: false, error: 'Role name cannot be empty.' };
    if (roleClean === 'ADMIN') return { success: false, error: 'Admin role already exists.' };

    if (this.dynamicRoles().includes(roleClean)) {
      return { success: false, error: `Role '${roleClean}' already exists in the system.` };
    }

    try {
      const { roles } = await firstValueFrom(this.api.createRole(roleClean));
      this.dynamicRoles.set(roles);
      return { success: true };
    } catch (error) {
      const responseError = (error as { error?: { error?: string } }).error?.error;
      return { success: false, error: responseError || 'Unable to create role.' };
    }
  }

  setActiveDriver(id: string): void {
    this.activeDriverId.set(id);
  }

  async updateRateCard(newCard: RateCard): Promise<void> {
    const response = await firstValueFrom(this.api.updateRateCard(
      newCard,
      this.currentUserRole(),
      this.currentUser()?.name || 'Admin'
    ));
    this.rateCard.set({ ...DEFAULT_RATE_CARD, ...response.rateCard });
  }

  async assignDriverToJob(jobId: string, driverId: string): Promise<SprayJob> {
    const response = await firstValueFrom(this.api.assignDriver(jobId, driverId));
    const updated = this.mapBackendBooking(response.booking);
    this.jobs.update((jobs) => jobs.map((job) => job.id === jobId ? updated : job));
    const notification = this.mapBackendNotification(response.notification);
    this.notifications.update((items) => [notification, ...items.filter((item) => item.id !== notification.id)]);
    return updated;
  }

  async updateBookingReview(jobId: string, patch: { isVerified?: boolean; isApproved?: boolean }): Promise<SprayJob> {
    const response = await firstValueFrom(this.api.updateBookingReview(jobId, patch));
    const updated = this.mapBackendBooking(response.booking);
    this.jobs.update((jobs) => jobs.map((job) => job.id === jobId ? updated : job));
    if (response.notification) {
      const notification = this.mapBackendNotification(response.notification);
      this.notifications.update((items) => [notification, ...items.filter((item) => item.id !== notification.id)]);
    }
    return updated;
  }

  readonly companyUpiId = 'gmagrotech@upi';
  readonly companyUpiName = 'G&M Agrotech Solutions';

  buildUpiPayUrl(job: SprayJob, amountInr?: number): string {
    const due = Math.max(1, Math.round(amountInr ?? (job.estimatedCost - job.advanceAmountPaid || job.estimatedCost)));
    const note = `Spray ${job.bookingNumber || job.id} ${job.farmName}`.slice(0, 50);
    const params = new URLSearchParams({
      pa: this.companyUpiId,
      pn: this.companyUpiName,
      am: String(due),
      cu: 'INR',
      tn: note,
    });
    return `upi://pay?${params.toString()}`;
  }

  async updateBookingPayment(jobId: string, patch: { paid: boolean; amountPaid?: number; paymentMethod?: string; receiptNumber?: string }): Promise<SprayJob> {
    const response = await firstValueFrom(this.api.updateBookingPayment(jobId, patch));
    const updated = this.mapBackendBooking(response.booking);
    this.jobs.update((jobs) => jobs.map((job) => job.id === jobId ? updated : job));
    if (response.notification) {
      const notification = this.mapBackendNotification(response.notification);
      this.notifications.update((items) => [notification, ...items.filter((item) => item.id !== notification.id)]);
    }
    return updated;
  }

  async submitGrowerUpiPayment(jobId: string, payload: { utrNumber: string; amountPaid?: number }): Promise<SprayJob> {
    const response = await firstValueFrom(this.api.submitGrowerUpiPayment(jobId, payload));
    const updated = this.mapBackendBooking(response.booking);
    this.jobs.update((jobs) => jobs.map((job) => job.id === jobId ? updated : job));
    if (response.notification) {
      const notification = this.mapBackendNotification(response.notification);
      this.notifications.update((items) => [notification, ...items.filter((item) => item.id !== notification.id)]);
    }
    return updated;
  }

  initiatePayuPayment(jobId: string): Promise<{ success: boolean; actionUrl: string; params: Record<string, string> }> {
    return firstValueFrom(this.api.initiatePayuPayment(jobId));
  }

  async updateJobStatusByDriver(jobId: string, status: JobStatus, notes?: string): Promise<void> {
    const backendStatuses: Record<JobStatus, string> = {
      'Quote Pending': 'QUOTE_PENDING',
      'Booking Requested & Confirmed': 'BOOKING_REQUESTED_AND_CONFIRMED',
      'Advance Paid & Scheduled': 'ADVANCE_PAID_AND_SCHEDULED',
      'Tankey Filling & En Route': 'TANKEY_FILLING_AND_EN_ROUTE',
      Completed: 'COMPLETED',
      'Invoiced & Fully Paid': 'INVOICED_AND_FULLY_PAID',
      'Waitlist (Capacity Full)': 'WAITLIST_CAPACITY_FULL',
      Cancelled: 'CANCELLED'
    };
    const response = await firstValueFrom(this.api.updateBookingStatus(
      jobId,
      backendStatuses[status],
      notes,
      this.currentUserRole()
    ));
    const updated = this.mapBackendBooking(response.booking);
    this.jobs.update((jobs) => jobs.map((job) => job.id === jobId ? updated : job));
    const notification = this.mapBackendNotification(response.notification);
    this.notifications.update((items) => [notification, ...items.filter((item) => item.id !== notification.id)]);
  }

  async submitDriverLog(log: Omit<DriverSprayLog, 'id' | 'loggedAt'>): Promise<void> {
    await firstValueFrom(this.api.createDriverLog({
      bookingId: log.jobId,
      driverId: log.driverId,
      actualTankeysPumped: log.actualTankeysPumped,
      operatingBarPressure: log.operatingBarPressure,
      hoseLengthDeployedMeters: log.hoseLengthDeployedMeters,
      dieselConsumedLitres: log.dieselConsumedLitres,
      chemicalsAppliedSummary: log.chemicalsAppliedSummary,
      notes: log.notes
    }, this.currentUserRole()));
    await this.loadAuthenticatedBackendData();
  }

  updateOrchardBlockStatus(blockId: string, status: BlockSprayStatus, note?: string): void {
    this.orchardBlocks.update(blocks =>
      blocks.map(b => {
        if (b.id !== blockId) return b;
        const nextScabRisk: OrchardBlock['scabRisk'] =
          status === 'Completed' ? 'Protected' : status === 'Spray Due' || status === 'Weather Hold' ? 'Elevated' : 'Monitor';
        return {
          ...b,
          currentStatus: status,
          scabRisk: nextScabRisk,
          lastSprayedDate: status === 'Completed' ? new Date().toISOString().substring(0, 10) : b.lastSprayedDate,
          history: note && b.history.length > 0
            ? [{ ...b.history[0], notes: note }, ...b.history.slice(1)]
            : b.history
        };
      })
    );
    this.persistOrchardBlocks();
  }

  logBlockSprayEvent(blockId: string, entry: Omit<OrchardBlockHistoryEntry, 'id'>): void {
    const historyEntry: OrchardBlockHistoryEntry = {
      ...entry,
      id: `H-${blockId}-${Math.floor(100 + Math.random() * 900)}`
    };
    const nextBlockStatus: BlockSprayStatus =
      entry.status === 'Completed' ? 'Completed' : entry.status === 'En Route' ? 'In Progress' : 'Scheduled';

    this.orchardBlocks.update(blocks =>
      blocks.map(b => {
        if (b.id !== blockId) return b;
        return {
          ...b,
          currentStatus: nextBlockStatus,
          scabRisk: nextBlockStatus === 'Completed' ? 'Protected' : 'Monitor',
          lastSprayedDate: entry.status === 'Completed' ? entry.date : b.lastSprayedDate,
          scheduledDate: entry.status === 'Scheduled' ? entry.date : b.scheduledDate,
          assignedDriver: entry.driverName || b.assignedDriver,
          history: [historyEntry, ...b.history]
        };
      })
    );
    this.persistOrchardBlocks();
  }

  private loadInitialOrchardBlocks(): OrchardBlock[] {
    if (isPlatformBrowser(this.platformId) && typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_ORCHARD_BLOCKS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.warn('Could not read orchard blocks', e);
      }
    }
    return INITIAL_ORCHARD_BLOCKS;
  }

  private persistOrchardBlocks(): void {
    if (isPlatformBrowser(this.platformId) && typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(STORAGE_KEY_ORCHARD_BLOCKS, JSON.stringify(this.orchardBlocks()));
      } catch (e) {
        console.warn('Could not persist orchard blocks', e);
      }
    }
  }

  formatInr(val: number | undefined | null): string {
    const num = Math.round(val || 0);
    return `₹${num.toLocaleString('en-IN')}`;
  }

  private determineInitialTab(): string {
    return 'home';
  }

  private loadInitialRegisteredUsers(): UserAccount[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_REGISTERED_USERS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (e) {
        console.warn('Could not read registered users', e);
      }
    }
    return [];
  }

  private loadInitialDynamicRoles(): string[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_DYNAMIC_ROLES);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.warn('Could not read dynamic roles', e);
      }
    }
    return ['ADMIN', 'DRIVER', 'GROWER', 'SUPERVISOR', 'AGRONOMIST'];
  }

  private persistRegisteredUsers(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(STORAGE_KEY_REGISTERED_USERS, JSON.stringify(this.registeredUsers()));
      } catch (e) {
        console.warn('Could not persist registered users', e);
      }
    }
  }

  private persistDynamicRoles(roles: string[]): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(STORAGE_KEY_DYNAMIC_ROLES, JSON.stringify(roles));
      } catch (e) {
        console.warn('Could not persist dynamic roles', e);
      }
    }
  }

  private loadInitialRateCard(): RateCard {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_RATE_CARD);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (
            parsed &&
            typeof parsed.operatorRatePerLiterInr === 'number' &&
            parsed.operatorRatePerLiterInr > 0 &&
            typeof parsed.ratePerLiterInr === 'number' &&
            parsed.ratePerLiterInr > 0
          ) {
            return { ...DEFAULT_RATE_CARD, ...parsed };
          }
        }
      } catch (e) {
        console.warn('Could not read rate card', e);
      }
    }
    return DEFAULT_RATE_CARD;
  }

  getPerLiterRate(option: SprayServiceOption = 'self_spray'): number {
    const rc = this.rateCard();
    return option === 'operator_spray'
      ? (rc.operatorRatePerLiterInr || 3.00)
      : (rc.ratePerLiterInr || 1.75);
  }

  getTankeyRate(tankeySizeLiters: number, option: SprayServiceOption = 'self_spray'): number {
    const rc = this.rateCard();
    if (option === 'operator_spray') {
      if (tankeySizeLiters <= 1000) return rc.operatorRatePer1000LTankeyInr || 3000;
      if (tankeySizeLiters >= 2000) return rc.operatorRatePer2000LTankeyInr || 6000;
      return rc.operatorRatePer1500LTankeyInr || 4500;
    }
    if (tankeySizeLiters <= 1000) return rc.ratePer1000LTankeyInr || 1750;
    if (tankeySizeLiters >= 2000) return rc.ratePer2000LTankeyInr || 3500;
    return rc.ratePer1500LTankeyInr || 2625;
  }

  getSprayOptionLabel(option: SprayServiceOption = 'self_spray'): string {
    return option === 'operator_spray' ? 'Our Person Spraying' : 'Self Spray';
  }

  private loadInitialDriverLogs(): DriverSprayLog[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_DRIVER_LOGS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.warn('Could not read driver logs', e);
      }
    }
    return INITIAL_DRIVER_LOGS;
  }

  private loadInitialJobs(): SprayJob[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_JOBS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.warn('Could not read jobs from storage', e);
      }
    }
    return SEED_APPLE_JOBS;
  }

  private loadInitialFeedbacks(): GrowerFeedback[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_FEEDBACKS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.warn('Could not read feedbacks from storage', e);
      }
    }
    return INITIAL_FEEDBACKS;
  }

  private loadInitialRecords(): GrowerOrchardRecord[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_SUBSCRIPTIONS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.warn('Could not read records from storage', e);
      }
    }
    return INITIAL_GROWER_RECORDS;
  }

  private loadInitialNotifications(): GrowerNotification[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        console.warn('Could not read notifications from storage', e);
      }
    }
    return INITIAL_NOTIFICATIONS;
  }

  private persistAll(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(STORAGE_KEY_JOBS, JSON.stringify(this.jobs()));
        localStorage.setItem(STORAGE_KEY_FEEDBACKS, JSON.stringify(this.feedbacks()));
        localStorage.setItem(STORAGE_KEY_SUBSCRIPTIONS, JSON.stringify(this.growerRecords()));
        localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, JSON.stringify(this.notifications()));
        localStorage.setItem(STORAGE_KEY_RATE_CARD, JSON.stringify(this.rateCard()));
        localStorage.setItem(STORAGE_KEY_DRIVER_LOGS, JSON.stringify(this.driverLogs()));
        localStorage.setItem(STORAGE_KEY_ROLE, this.currentUserRole());
      } catch (e) {
        console.warn('Could not persist data', e);
      }
    }
  }

  /**
   * Daily Capacity & Availability Management (Max 4 Bookings / Day)
   */
  getBookingsForDate(dateStr: string): SprayJob[] {
    return this.jobs().filter(j =>
      j.targetDate === dateStr &&
      j.status !== 'Completed' &&
      j.status !== 'Waitlist (Capacity Full)' &&
      j.status !== 'Cancelled'
    );
  }

  getBookingsCountForDate(dateStr: string): number {
    return this.availabilityByDate()[dateStr]?.bookedCount ?? this.getBookingsForDate(dateStr).length;
  }

  getRemainingSlotsForDate(dateStr: string): number {
    const availability = this.availabilityByDate()[dateStr];
    return availability?.remainingSlots ?? Math.max(0, this.dailyBookingCapacity() - this.getBookingsCountForDate(dateStr));
  }

  isDateAvailable(dateStr: string): boolean {
    const availability = this.availabilityByDate()[dateStr];
    return availability?.isAvailable ?? this.getBookingsCountForDate(dateStr) < this.dailyBookingCapacity();
  }

  dailyBookingCapacity(): number {
    return this.rateCard().maxDailyBookingsLimit || this.MAX_DAILY_BOOKINGS;
  }

  getDateAvailability(dateStr: string): DailyDateAvailability {
    const booked = this.getBookingsForDate(dateStr);
    const availability = this.availabilityByDate()[dateStr];
    const count = availability?.bookedCount ?? booked.length;
    const maxCapacity = availability?.maxCapacity ?? this.dailyBookingCapacity();
    const parts = dateStr.split('-');
    const year = Number(parts[0]) || 2026;
    const month = (Number(parts[1]) || 1) - 1;
    const day = Number(parts[2]) || 1;
    const d = new Date(year, month, day);

    const dayOfWeek = d.toLocaleDateString('en-US', { weekday: 'short' });
    const dateFormatted = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });
    const todayStr = new Date().toISOString().substring(0, 10);

    return {
      date: dateStr,
      dateFormatted,
      dayOfWeek,
      bookedCount: count,
      maxCapacity,
      remainingSlots: availability?.remainingSlots ?? Math.max(0, maxCapacity - count),
      isAvailable: availability?.isAvailable ?? count < maxCapacity,
      isToday: dateStr === todayStr,
      bookedJobs: booked
    };
  }

  getUpcomingDatesAvailability(daysCount = 14): DailyDateAvailability[] {
    const list: DailyDateAvailability[] = [];
    const base = new Date();
    for (let i = 0; i < daysCount; i++) {
      const cur = new Date(base);
      cur.setDate(base.getDate() + i);
      const str = cur.toISOString().substring(0, 10);
      list.push(this.getDateAvailability(str));
    }
    return list;
  }

  getNextAvailableDates(afterDateStr: string, count = 3): string[] {
    const result: string[] = [];
    const [year, month, day] = afterDateStr.split('-').map(Number);
    const base = new Date(year || new Date().getFullYear(), (month || 1) - 1, day || 1);
    for (let offset = 1; offset <= 30 && result.length < count; offset++) {
      const date = new Date(base);
      date.setDate(base.getDate() + offset);
      const dateString = date.toISOString().substring(0, 10);
      const availability = this.availabilityByDate()[dateString];
      if (availability?.isAvailable) {
        result.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' }));
      }
    }
    return result;
  }

  async createBookingRequest(data: {
    clientName: string;
    farmName: string;
    phone: string;
    email?: string;
    villageName: string;
    kanals: number;
    appleTreeType: AppleTreeType;
    appleStage: AppleStage;
    appleVariety: string;
    treatmentType: TreatmentType;
    tankeySizeLiters: number;
    sprayServiceOption?: SprayServiceOption;
    hosePipeLengthMeters: number;
    targetDate: string;
    preferredTimeSlot?: string;
    chemicalProduct: string;
    notes?: string;
    advancePaid?: number;
    paymentMethod?: 'UPI / Instant Bank Pay' | 'Credit/Debit Card' | 'Cash Advance Voucher';
    orchardId?: string;
  }): Promise<{ job: SprayJob; notification: GrowerNotification; isAvailable: boolean }> {
    if (!this.isLoggedIn()) throw new Error('Sign in before creating a booking.');

    const village = this.villages().find((item) => item.name === data.villageName);
    const response = await firstValueFrom(this.api.createBooking({
      growerName: data.clientName,
      farmName: data.farmName,
      phone: data.phone,
      email: data.email || this.currentUser()?.email,
      villageName: data.villageName,
      distanceKm: village?.distanceKm ?? 1,
      appleTreeType: data.appleTreeType,
      appleStage: data.appleStage,
      appleVariety: data.appleVariety,
      kanals: data.kanals,
      tankeySizeLiters: data.tankeySizeLiters,
      sprayServiceOption: data.sprayServiceOption || 'self_spray',
      hosePipeLengthMeters: data.hosePipeLengthMeters,
      treatmentType: data.treatmentType,
      targetDate: data.targetDate,
      preferredTimeSlot: data.preferredTimeSlot,
      chemicalProduct: data.chemicalProduct,
      advancePaid: data.advancePaid,
      paymentMethod: data.paymentMethod,
      growerRemarks: data.notes,
      orchardId: data.orchardId
    }));

    const job = this.mapBackendBooking(response.booking);
    this.jobs.update((jobs) => [job, ...jobs.filter((item) => item.id !== job.id)]);
    const rawNotification = response.notification as unknown as Record<string, unknown>;
    const notification = this.mapBackendNotification({
      ...rawNotification,
      recipient: data.clientName,
      bookingId: job.id,
      villageName: data.villageName,
      preferredTimeSlot: data.preferredTimeSlot
    });
    this.notifications.update((items) => [notification, ...items.filter((item) => item.id !== notification.id)]);
    void this.refreshDateAvailability(data.targetDate);
    return { job, notification, isAvailable: response.isAvailable };
  }

  async createOrchard(data: Omit<GrowerOrchard, 'id' | 'createdAt'>): Promise<GrowerOrchard> {
    const { orchard } = await firstValueFrom(this.api.createOrchard(data));
    const created = this.mapBackendOrchard(orchard);
    this.orchards.update((orchards) => [created, ...orchards]);
    return created;
  }

  async deleteOrchard(id: string): Promise<void> {
    await firstValueFrom(this.api.deleteOrchard(id));
    this.orchards.update((orchards) => orchards.filter((orchard) => orchard.id !== id));
  }

  /**
   * Submit Orchard Booking Request with Instant Availability & Notification
   */
  submitBookingRequest(data: {
    clientName: string;
    farmName: string;
    phone: string;
    email?: string;
    villageName: string;
    kanals: number;
    appleTreeType: AppleTreeType;
    appleStage: AppleStage;
    appleVariety: string;
    treatmentType: TreatmentType;
    tankeySizeLiters: number;
    sprayServiceOption?: SprayServiceOption;
    hosePipeLengthMeters: number;
    targetDate: string;
    preferredTimeSlot?: string;
    chemicalProduct: string;
    notes?: string;
    advancePaid?: number;
    paymentMethod?: 'UPI / Instant Bank Pay' | 'Credit/Debit Card' | 'Cash Advance Voucher';
  }): { job: SprayJob; notification: GrowerNotification; isAvailable: boolean } {
    if (!this.isLoggedIn()) {
      throw new Error('Authentication required: Only logged-in growers can submit spray run bookings.');
    }

    const currentBookings = this.getBookingsForDate(data.targetDate);
    const bookedCount = currentBookings.length;
    const isAvailable = bookedCount < this.MAX_DAILY_BOOKINGS;

    const matchVil = this.villages().find(v => v.name === data.villageName);
    const dist = matchVil ? matchVil.distanceKm : 1.5;
    const kanals = data.kanals || 10;
    const acreage = kanals / 8.0;
    const tankeysReq = Math.max(1, Math.ceil(kanals / 4.5));
    const sprayOption: SprayServiceOption = data.sprayServiceOption || 'self_spray';

    const rc = this.rateCard();
    const ratePerTankey = this.getTankeyRate(data.tankeySizeLiters, sprayOption);

    const baseCost = tankeysReq * ratePerTankey;
    let hoseFee = 0;
    if (data.hosePipeLengthMeters >= 300) hoseFee = rc.pipeLabor300mInr;
    else if (data.hosePipeLengthMeters >= 200) hoseFee = rc.pipeLabor200mInr;

    const mobFee = dist > rc.freeZoneRadiusKm
      ? Math.round((dist - rc.freeZoneRadiusKm) * rc.mobilizationPerKmBeyond4Km)
      : 0;

    const estimatedCost = Math.round(baseCost + hoseFee + mobFee);
    const advancePaid = Math.max(0, Number(data.advancePaid) || 0);
    const timeSlot = data.preferredTimeSlot || 'Early Morning (06:00 - 09:00)';

    let slotNumber: number | undefined;
    let jobStatus: JobStatus;
    let notifStatus: 'Confirmed Available' | 'Waitlist (Date Full)';
    let notifMessage: string;

    const receiptNum = `ADV-INR-${Math.floor(99130 + Math.random() * 9000)}`;
    const currentW = this.liveWeather();
    const weatherNotice = `\n🌦️ Weather Check (${data.villageName}): Wind ${currentW.windSpeedMph} MPH (${currentW.windDirection}), RH ${currentW.humidityPercent}%, ΔT ${currentW.deltaT}°C — Condition: ${currentW.driftRisk}. ${currentW.driftRisk === 'Optimal' ? 'Optimal droplet canopy absorption.' : 'Caution advised: switch to solid stream ceramic nozzles.'}`;

    if (isAvailable) {
      slotNumber = bookedCount + 1;
      jobStatus = advancePaid > 0 ? 'Advance Paid & Scheduled' : 'Booking Requested & Confirmed';
      notifStatus = 'Confirmed Available';
      notifMessage = `✅ G&M Agrotech Solutions - Spray Slot Reserved! Hello ${data.clientName}, your booking for ${data.targetDate} (${timeSlot}) at ${data.villageName} (${kanals} Kanals) is AVAILABLE and CONFIRMED. Daily Slot #${slotNumber} of 4 is locked for our tractor trolley tankey sprayer rig.${weatherNotice}${advancePaid > 0 ? ` Advance receipt: ${receiptNum}.` : ''}`;
    } else {
      jobStatus = 'Waitlist (Capacity Full)';
      notifStatus = 'Waitlist (Date Full)';
      const nextDates = this.getNextAvailableDates(data.targetDate, 2);
      notifMessage = `⚠️ G&M Agrotech Solutions - Date ${data.targetDate} is FULLY BOOKED (4/4 daily tractor capacity reached). Hello ${data.clientName}, your request for ${kanals} Kanals at ${data.villageName} has been received and placed on Priority Standby. Nearest open dates: ${nextDates.join(', ')}.${weatherNotice}`;
    }

    const openDriver = this.availableDrivers().find(d => d.status === 'AVAILABLE') || this.availableDrivers()[0];

    const bookingDatePrefix = data.targetDate.split('-').reverse().join('-');
    const sameDateCount = this.jobs().filter((job) => job.id.startsWith(`${bookingDatePrefix}-`)).length;
    const newJob: SprayJob = {
      id: `${bookingDatePrefix}-${String(sameDateCount + 1).padStart(3, '0')}`,
      bookingNumber: `${bookingDatePrefix}-${String(sameDateCount + 1).padStart(3, '0')}`,
      clientName: data.clientName,
      farmName: data.farmName,
      phone: data.phone,
      email: data.email || '',
      villageName: data.villageName,
      distanceKm: dist,
      location: data.villageName,
      appleTreeType: data.appleTreeType,
      appleStage: data.appleStage,
      appleVariety: data.appleVariety,
      kanals,
      acreage,
      treeCount: kanals * 22,
      tankeySizeLiters: data.tankeySizeLiters,
      tankeysRequired: tankeysReq,
      sprayServiceOption: sprayOption,
      hosePipeLengthMeters: data.hosePipeLengthMeters,
      treatmentType: data.treatmentType,
      equipmentType: 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)',
      targetDate: data.targetDate,
      preferredTimeSlot: timeSlot,
      slotNumber,
      status: jobStatus,
      estimatedCost,
      currency: 'INR',
      paymentStatus: advancePaid >= estimatedCost
        ? 'Fully Paid in Advance (100%)'
        : advancePaid > 0
          ? 'Advance Deposit Paid (30%)'
          : 'Unpaid',
      advanceAmountPaid: advancePaid,
      paymentMethod: data.paymentMethod || 'UPI / Instant Bank Pay',
      paymentReceiptNumber: advancePaid > 0 ? receiptNum : undefined,
      paymentTimestamp: advancePaid > 0 ? new Date().toISOString() : undefined,
      assignedDriverId: openDriver ? openDriver.id : undefined,
      assignedDriverName: openDriver ? openDriver.name : undefined,
      assignedDriverPhone: openDriver ? openDriver.phone : undefined,
      tractorModel: openDriver ? openDriver.tractorModel : undefined,
      trolleyNumber: openDriver ? openDriver.trolleyNumber : undefined,
      chemicalProduct: data.chemicalProduct || 'Apple Scab & Canopy Wash',
      dosagePer100Liters: '250g / 100L water',
      sprayGunType: 'Dual High-Pressure Ceramic Guns (35 Bar)',
      weatherSnapshot: currentW,
      notes: data.notes || `Booking via Grower Portal. Slot: ${slotNumber || 'Waitlist'}.`,
      createdAt: new Date().toISOString(),
      applicatorLicenseId: 'VIL-COMM-APPL-77',
      notificationSent: true,
      notificationMessage: notifMessage
    };

    const newNotif: GrowerNotification = {
      id: `NOTIF-${Math.floor(810 + Math.random() * 9000)}`,
      jobId: newJob.id,
      growerName: data.clientName,
      phone: data.phone,
      villageName: data.villageName,
      targetDate: data.targetDate,
      timeSlot,
      isAvailable,
      slotNumber,
      message: notifMessage,
      status: notifStatus,
      timestamp: new Date().toISOString(),
      read: false
    };

    this.jobs.update(prev => [newJob, ...prev]);
    this.notifications.update(prev => [newNotif, ...prev]);
    this.persistAll();

    return { job: newJob, notification: newNotif, isAvailable };
  }

  async markNotificationAsRead(id: string): Promise<void> {
    try {
      await firstValueFrom(this.api.markNotificationRead(id));
      this.notifications.update((items) => items.map((item) => item.id === id ? { ...item, read: true } : item));
    } catch (error) {
      console.warn('Could not update notification status', error);
    }
  }

  async markAllNotificationsAsRead(): Promise<void> {
    try {
      await firstValueFrom(this.api.markAllNotificationsRead());
      this.notifications.update((items) => items.map((item) => ({ ...item, read: true })));
    } catch (error) {
      console.warn('Could not update notifications', error);
    }
  }

  async refreshNotifications(): Promise<void> {
    if (!this.isLoggedIn()) return;
    try {
      const response = await firstValueFrom(this.api.getNotifications(undefined, { pageSize: 100 }));
      this.notifications.set(response.notifications.map((item) => this.mapBackendNotification(item)));
    } catch (error) {
      console.warn('Could not refresh notifications', error);
    }
  }

  receiveRealtimeNotification(value: unknown): void {
    const notification = this.mapBackendNotification(value);
    this.notifications.update((items) => [notification, ...items.filter((item) => item.id !== notification.id)]);
  }

  openNotificationModal(notif: GrowerNotification): void {
    this.activeNotificationModal.set(notif);
    this.markNotificationAsRead(notif.id);
  }

  closeNotificationModal(): void {
    this.activeNotificationModal.set(null);
  }

  generateWhatsAppUrl(notif: GrowerNotification): string {
    const phoneClean = notif.phone.replace(/[^0-9]/g, '');
    const encoded = encodeURIComponent(notif.message);
    return phoneClean.length >= 10
      ? `https://api.whatsapp.com/send?phone=${phoneClean}&text=${encoded}`
      : `https://api.whatsapp.com/send?text=${encoded}`;
  }

  updateJobStatus(id: string, status: JobStatus): Promise<void> {
    return this.updateJobStatusByDriver(id, status);
  }

  async deleteJob(id: string): Promise<void> {
    await firstValueFrom(this.api.deleteBooking(id));
    this.jobs.update((jobs) => jobs.filter((job) => job.id !== id));
  }

  async cancelGrowerBooking(id: string): Promise<void> {
    const response = await firstValueFrom(this.api.cancelGrowerBooking(id));
    const booking = this.mapBackendBooking(response.booking);
    this.jobs.update((jobs) => jobs.map((job) => job.id === id ? booking : job));
    void this.refreshDateAvailability(booking.targetDate);
  }

  async addFeedback(feedbackData: Omit<GrowerFeedback, 'id' | 'sprayDate'>): Promise<GrowerFeedback> {
    const { feedback } = await firstValueFrom(this.api.createFeedback({
      growerName: feedbackData.growerName,
      villageName: feedbackData.villageName,
      rating: feedbackData.rating,
      reviewText: feedbackData.reviewText,
      treatmentDone: feedbackData.treatmentDone,
      tankeyCount: feedbackData.tankeyCount
    }));
    const newFb = this.mapBackendFeedback(feedback);
    this.feedbacks.update(prev => [newFb, ...prev]);
    return newFb;
  }

  addGrowerSubscriptionRecord(rec: Omit<GrowerOrchardRecord, 'id'>): void {
    const id = `REC-${Math.floor(104 + Math.random() * 900)}`;
    this.growerRecords.update(prev => [{ ...rec, id }, ...prev]);
    this.persistAll();
  }

  /**
   * Field-Calibrated Tractor & Trolley Tankey Sprayer Mathematics
   */
  computeTankeyCalculation(inputs: TankeyCalcInputs): TankeyCalcResults {
    const {
      kanals,
      treeCount,
      appleTreeType,
      tankeyCapacityLiters,
      chemicalDosePer100L,
      chemicalUnit,
      hosePipeLengthMeters,
      operatingPressureBar
    } = inputs;

    const safeKanals = Math.max(1, kanals);
    const safeTankeyCap = Math.max(500, tankeyCapacityLiters);

    // Realistic water volume per tree based on canopy height and maturity
    let waterPerTreeLiters = 22; // Traditional 25ft trees need 20-25L to drench dense canopy
    let estimatedTreesPerKanal = 18;

    if (appleTreeType.includes('High-Density')) {
      waterPerTreeLiters = 7;
      estimatedTreesPerKanal = 45;
    } else if (appleTreeType.includes('Semi-Dwarf')) {
      waterPerTreeLiters = 14;
      estimatedTreesPerKanal = 24;
    }

    const calculatedTrees = treeCount > 0 ? treeCount : safeKanals * estimatedTreesPerKanal;
    const totalWaterNeededLiters = Math.round(calculatedTrees * waterPerTreeLiters);

    // Number of Tankeys needed
    const tankeysRequired = Math.max(1, Math.ceil(totalWaterNeededLiters / safeTankeyCap));
    const fullTankeys = Math.floor(totalWaterNeededLiters / safeTankeyCap);
    const partialTankeyLiters = totalWaterNeededLiters % safeTankeyCap;
    const hasPartialTankey = partialTankeyLiters > 50;

    // Chemical required: Dose per 100 Liters of water
    const totalChemicalRequired = Math.round(((totalWaterNeededLiters / 100) * chemicalDosePer100L) * 100) / 100;
    let totalChemicalDisplay = `${totalChemicalRequired} ${chemicalUnit}`;
    if (chemicalUnit === 'grams' && totalChemicalRequired >= 1000) {
      totalChemicalDisplay += ` (${(totalChemicalRequired / 1000).toFixed(2)} kg)`;
    } else if (chemicalUnit === 'ml' && totalChemicalRequired >= 1000) {
      totalChemicalDisplay += ` (${(totalChemicalRequired / 1000).toFixed(2)} L)`;
    }

    // Chemical per full Tankey
    const chemicalPerFullTankey = Math.round(((safeTankeyCap / 100) * chemicalDosePer100L) * 100) / 100;
    let chemicalPerFullTankeyDisplay = `${chemicalPerFullTankey} ${chemicalUnit}`;
    if (chemicalUnit === 'grams' && chemicalPerFullTankey >= 1000) {
      chemicalPerFullTankeyDisplay += ` (${(chemicalPerFullTankey / 1000).toFixed(2)} kg)`;
    } else if (chemicalUnit === 'ml' && chemicalPerFullTankey >= 1000) {
      chemicalPerFullTankeyDisplay += ` (${(chemicalPerFullTankey / 1000).toFixed(2)} L)`;
    }

    // Chemical per partial Tankey
    const chemicalPerPartialTankey = hasPartialTankey ? Math.round(((partialTankeyLiters / 100) * chemicalDosePer100L) * 100) / 100 : 0;
    let chemicalPerPartialTankeyDisplay = `${chemicalPerPartialTankey} ${chemicalUnit}`;
    if (chemicalUnit === 'grams' && chemicalPerPartialTankey >= 1000) {
      chemicalPerPartialTankeyDisplay += ` (${(chemicalPerPartialTankey / 1000).toFixed(2)} kg)`;
    } else if (chemicalUnit === 'ml' && chemicalPerPartialTankey >= 1000) {
      chemicalPerPartialTankeyDisplay += ` (${(chemicalPerPartialTankey / 1000).toFixed(2)} L)`;
    }

    // Typical dual-gun spray discharge rate is ~20 to 25 Liters/min at 30-35 Bar
    const dischargeRateLitersPerMin = 22;
    const sprayGunSprayTimeHours = Math.round((totalWaterNeededLiters / (dischargeRateLitersPerMin * 60)) * 10) / 10;

    let hosePressureLossNotes = `Optimal pressure (${operatingPressureBar} Bar). Pipe length: ${hosePipeLengthMeters}m.`;
    if (hosePipeLengthMeters >= 250) {
      hosePressureLossNotes = `Long pipe roll (${hosePipeLengthMeters}m). Keep HTP pump pressure at 35-40 Bar to overcome 3-4 Bar friction loss.`;
    }

    return {
      totalWaterNeededLiters,
      waterPerTreeLiters,
      tankeysRequired,
      fullTankeys,
      hasPartialTankey,
      partialTankeyLiters,
      totalChemicalRequired,
      totalChemicalDisplay,
      chemicalPerFullTankey,
      chemicalPerFullTankeyDisplay,
      chemicalPerPartialTankey,
      chemicalPerPartialTankeyDisplay,
      sprayGunSprayTimeHours,
      hosePressureLossNotes
    };
  }

  /**
   * Transparent Apple Orchard Pricing Engine per Tankey / per Kanal
   */
  computeQuote(inputs: QuoteInputs): QuoteBreakdown {
    const {
      kanals,
      appleTreeType,
      tankeyCapacityLiters,
      sprayServiceOption,
      urgency,
      includeWaterSourceFilling,
      hosePipeLengthMeters,
      villageDistanceKm
    } = inputs;

    const safeKanals = Math.max(1, kanals);
    const safeTankeyCap = Math.max(500, tankeyCapacityLiters);
    const activeOption: SprayServiceOption = sprayServiceOption || 'self_spray';

    // Approximate water needed per kanal
    let litersPerKanal = 380; // Traditional tall tree orchard takes ~350-400L per kanal
    if (appleTreeType.includes('High-Density')) {
      litersPerKanal = 280;
    } else if (appleTreeType.includes('Semi-Dwarf')) {
      litersPerKanal = 330;
    }

    const totalLiters = safeKanals * litersPerKanal;
    const tankeysEstimated = Math.max(1, Math.ceil(totalLiters / safeTankeyCap));

    // Base charge per Tankey in INR from active rate card and spray service option
    const rc = this.rateCard();
    const ratePerTankey = this.getTankeyRate(safeTankeyCap, activeOption);

    const baseTankeyTotal = tankeysEstimated * ratePerTankey;

    // Long pipe laying labor fee if > 150m into deep terraces
    let pipeLayingLaborFee = 0;
    if (hosePipeLengthMeters >= 300) {
      pipeLayingLaborFee = rc.pipeLabor300mInr;
    } else if (hosePipeLengthMeters >= 200) {
      pipeLayingLaborFee = rc.pipeLabor200mInr;
    }

    // Water source assistance
    const waterSourceAssistanceFee = includeWaterSourceFilling ? rc.waterAssistanceInr : 0;

    // 0-4 km village radius check: FREE tractor trolley mobilization under 4.0 km!
    let mobilizationFee = 0;
    if (villageDistanceKm > rc.freeZoneRadiusKm) {
      mobilizationFee = Math.round((villageDistanceKm - rc.freeZoneRadiusKm) * rc.mobilizationPerKmBeyond4Km);
    }

    // Urgency surcharge
    let urgencySurcharge = 0;
    if (urgency.includes('Priority')) urgencySurcharge = Math.round(baseTankeyTotal * 0.15);
    if (urgency.includes('Immediate')) urgencySurcharge = Math.round(baseTankeyTotal * 0.30);

    const totalEstimatedQuote = Math.round(baseTankeyTotal + pipeLayingLaborFee + waterSourceAssistanceFee + mobilizationFee + urgencySurcharge);
    const advanceDepositRequired = Math.round(totalEstimatedQuote * (rc.advanceDepositPercent / 100)); // 30% advance deposit to lock tractor
    const effectiveRatePerKanal = Math.round((totalEstimatedQuote / safeKanals) * 10) / 10;

    return {
      tankeysEstimated,
      ratePerTankey,
      baseTankeyTotal,
      pipeLayingLaborFee,
      waterSourceAssistanceFee,
      mobilizationFee,
      urgencySurcharge,
      totalEstimatedQuote,
      advanceDepositRequired,
      effectiveRatePerKanal
    };
  }

  private getInitialWeather(): WeatherCondition {
    return {
      windSpeedMph: 4.8,
      windSpeedKmh: 7.7,
      windSpeedMs: 2.1,
      windDirection: 'NW',
      windDeg: 310,
      temperatureF: 64,
      temperatureC: 17.8,
      humidityPercent: 62,
      pressureHpa: 1018,
      deltaT: 4.1,
      driftRisk: 'Optimal',
      advisory: 'Weather conditions are optimal for high-pressure apple canopy wash. Safe droplet deposition.',
      isLive: true,
      source: 'meteorological-simulation',
      locationName: 'Orchard Service Depot',
      lastUpdated: new Date().toISOString(),
      weatherDescription: 'Clear mountain valley air',
      gustMph: 6.2
    };
  }

  fetchRealtimeWeatherStream(village?: string, lat?: number, lon?: number): Observable<WeatherCondition> {
    const loc = village || this.weatherLocation();
    if (!isPlatformBrowser(this.platformId)) {
      return of(this.liveWeather());
    }
    this.weatherLoading.set(true);
    this.weatherError.set(null);
    if (village) {
      this.weatherLocation.set(village);
    }

    return this.api.getWeather({ village: loc, lat, lon }).pipe(
      map((res) => {
        if (!res?.success || !res.weather) throw new Error('Invalid weather telemetry payload');
        return res.weather;
      }),
      tap((weather) => {
        this.liveWeather.set(weather);
        this.weatherLastRefreshed.set(new Date());
      }),
      catchError((err: unknown) => {
        console.warn('Real-time weather fetch failed, utilizing Keller telemetry fallback:', err);
        this.weatherError.set('Satellite update delayed. Using local meteorological telemetry.');
        const fallback = this.evaluateWeather(4.8, 64, 62);
        fallback.locationName = loc;
        fallback.source = 'meteorological-simulation';
        this.liveWeather.set(fallback);
        return of(fallback);
      }),
      finalize(() => this.weatherLoading.set(false))
    );
  }

  fetchRealtimeWeather(village?: string, lat?: number, lon?: number): Promise<WeatherCondition> {
    return firstValueFrom(this.fetchRealtimeWeatherStream(village, lat, lon));
  }

  evaluateWeather(windMph: number, tempF: number, humidityPct: number): WeatherCondition {
    const tempC = Math.round(((tempF - 32) * (5 / 9)) * 10) / 10;
    const deltaTApprox = Math.round((tempC * (1 - humidityPct / 100) * 0.95) * 10) / 10;

    let driftRisk: 'Optimal' | 'Caution' | 'Unsafe' = 'Optimal';
    let advisory = 'Weather conditions are optimal for high-pressure apple tree wash. Low drift risk.';

    if (windMph > 10) {
      driftRisk = 'Unsafe';
      advisory = 'UNSAFE: Sustained wind exceeds 10 MPH (16 km/h). High-pressure spray gun mist will drift into neighbor orchards. Pause spray.';
    } else if (windMph > 7) {
      driftRisk = 'Caution';
      advisory = 'CAUTION: Wind 7-10 MPH. Use solid stream ceramic nozzle setting rather than wide cone mist to reach top branches.';
    } else if (windMph < 2) {
      driftRisk = 'Caution';
      advisory = 'CAUTION: Very still air (<2 MPH). Inversion trap possible in low-lying valley orchard hollows.';
    } else if (deltaTApprox > 8) {
      driftRisk = 'Caution';
      advisory = 'CAUTION: High Delta-T (>8°C). Fine mist evaporates quickly in hot/dry air. Spray in early morning.';
    } else if (humidityPct < 35) {
      driftRisk = 'Caution';
      advisory = 'CAUTION: Low ambient humidity (<35%). Chemical droplets may crystallize before leaf absorption.';
    }

    const windSpeedKmh = Math.round(windMph * 1.60934 * 10) / 10;
    const windSpeedMs = Math.round(windMph * 0.44704 * 10) / 10;

    return {
      windSpeedMph: windMph,
      windSpeedKmh,
      windSpeedMs,
      windDirection: 'NW',
      windDeg: 310,
      temperatureF: tempF,
      temperatureC: tempC,
      humidityPercent: humidityPct,
      pressureHpa: 1018,
      deltaT: deltaTApprox,
      driftRisk,
      advisory,
      isLive: false,
      source: 'meteorological-simulation',
      locationName: this.weatherLocation ? this.weatherLocation() : 'Orchard Service Depot',
      lastUpdated: new Date().toISOString(),
      weatherDescription: 'Field simulation',
      gustMph: Math.round(windMph * 1.3 * 10) / 10
    };
  }

  async queryAgronomist(params: {
    crop: string;
    targetPest: string;
    chemicals: string;
    applicationMethod: string;
    acreage: number;
  }): Promise<AgronomistAdvisorResponse> {
    const response = await firstValueFrom(this.api.queryAgronomist(params));
    return response.data;
  }
}
