export type AppleTreeType =
  | 'Traditional Tall Apple Trees (Large Canopy, 25-30 ft)'
  | 'Semi-Dwarf Apple Trees (Medium Canopy, 12-18 ft)'
  | 'High-Density Trellis Apple Orchards (Dense Rows, 8-12 ft)';

export type AppleStage =
  | 'Dormant Stage (Tree Wash / Horticultural Oil)'
  | 'Silver Tip & Green Tip'
  | 'Pink Bud Stage (Pre-Bloom Apple Scab Wash)'
  | 'Petal Fall (Calyx Stage)'
  | 'Fruit Development (Pea to Walnut Size)'
  | 'Pre-Harvest Color & Bitter Pit Calcium Wash';

export type TreatmentType =
  | 'Apple Scab & Black Rot Protective Fungicide'
  | 'Horticultural Mineral Oil (San Jose Scale & Mite Wash)'
  | 'Codling Moth & Red Spider Mite High-Pressure Spray'
  | 'Foliar Calcium & Micronutrient Penetrating Wash'
  | 'Pre-Bloom Flower & Pollination Booster'
  | 'Harvest Color Enhancer & Stop-Drop Spray';

export type EquipmentType =
  | 'Tractor & Trolley-Mounted Tankey Sprayer (HTP High-Pressure Pump & Long Hose Pipes)';

export type AppRole = 'ADMIN' | 'DRIVER' | 'GROWER' | string;

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: string; // Dynamic role: 'ADMIN' | 'DRIVER' | 'GROWER' or any dynamic custom role
  phone: string;
  villageName?: string;
  farmName?: string;
  driverId?: string;
  tractorModel?: string;
  trolleyNumber?: string;
  password?: string;
  createdAt: string;
}

export interface GrowerOrchard {
  id: string;
  name: string;
  villageName: string;
  areaKanals: number;
  treeCount: number;
  appleTreeType: AppleTreeType;
  appleVariety: string;
  createdAt: string;
}

export interface DriverProfile {
  id: string;
  name: string;
  phone: string;
  tractorModel: string;
  trolleyNumber: string;
  experienceYears: number;
  assignedZone: string;
  status: 'AVAILABLE' | 'ON_SPRAY_RUN' | 'OFF_DUTY';
  avatarUrl?: string;
  rating: number;
  completedJobsCount: number;
}

export interface DriverSprayLog {
  id: string;
  jobId: string;
  driverId: string;
  driverName: string;
  actualTankeysPumped: number;
  operatingBarPressure: number; // Target: 30-35 Bar HTP
  hoseLengthDeployedMeters: number; // e.g. 200m
  dieselConsumedLitres?: number;
  chemicalsAppliedSummary?: string;
  loggedAt: string;
  notes?: string;
}

export type SprayServiceOption = 'self_spray' | 'operator_spray';

export interface RateCard {
  currency: 'INR';
  currencySymbol: '₹';
  ratePerLiterInr: number; // Self Spray: ₹1.75 / Litre
  ratePer1000LTankeyInr: number;
  ratePer1500LTankeyInr: number;
  ratePer2000LTankeyInr: number;
  operatorRatePerLiterInr: number; // Our Person Spraying: ₹3.00 / Litre
  operatorRatePer1000LTankeyInr: number;
  operatorRatePer1500LTankeyInr: number;
  operatorRatePer2000LTankeyInr: number;
  ratePerTraditionalTreeInr: number;
  ratePerSemiDwarfTreeInr: number;
  ratePerHighDensityTreeInr: number;
  ratePerKanalInr: number;
  pipeLabor200mInr: number;
  pipeLabor300mInr: number;
  waterAssistanceInr: number;
  freeZoneRadiusKm: number;
  mobilizationPerKmBeyond4Km: number;
  advanceDepositPercent: number;
  maxDailyBookingsLimit?: number;
}

export type JobStatus =
  | 'Quote Pending'
  | 'Booking Requested & Confirmed'
  | 'Advance Paid & Scheduled'
  | 'Tankey Filling & En Route'
  | 'Completed'
  | 'Invoiced & Fully Paid'
  | 'Waitlist (Capacity Full)'
  | 'Cancelled';

export type PaymentStatus =
  | 'Unpaid'
  | 'Advance Deposit Paid (30%)'
  | 'Advance Deposit Paid (50%)'
  | 'Fully Paid in Advance (100%)';

export interface WeatherCondition {
  windSpeedMph: number;
  windSpeedKmh?: number;
  windSpeedMs?: number;
  windDirection: string;
  windDeg?: number;
  temperatureF: number;
  temperatureC?: number;
  humidityPercent: number;
  pressureHpa?: number;
  deltaT: number;
  driftRisk: 'Optimal' | 'Caution' | 'Unsafe';
  advisory: string;
  isLive?: boolean;
  source?: 'openweathermap' | 'meteorological-simulation';
  locationName?: string;
  lastUpdated?: string;
  weatherDescription?: string;
  gustMph?: number;
}

export interface VillageLocation {
  id: string;
  name: string;
  distanceKm: number;
  orchardAreaApprox: string;
  isWithinCurrentZone: boolean; // <= 4.0 km
}

export interface SprayJob {
  id: string;
  bookingNumber?: string;
  isVerified?: boolean;
  isApproved?: boolean;
  orchardId?: string;
  clientName: string;
  farmName: string;
  phone: string;
  email: string;
  villageName: string;
  distanceKm: number;
  location?: string;
  appleTreeType: AppleTreeType;
  appleStage: AppleStage;
  appleVariety: string;
  kanals: number;
  acreage: number;
  treeCount: number;
  tankeySizeLiters: number; // 1,000L, 1,500L, or 2,000L
  tankeysRequired: number;
  sprayServiceOption?: SprayServiceOption;
  hosePipeLengthMeters: number; // e.g. 100m, 200m, 300m pipe roll
  treatmentType: TreatmentType;
  equipmentType: EquipmentType;
  targetDate: string;
  status: JobStatus;
  estimatedCost: number;
  // Advance Payment
  paymentStatus: PaymentStatus;
  advanceAmountPaid: number;
  paymentMethod?: 'UPI / Instant Bank Pay' | 'Credit/Debit Card' | 'Cash Advance Voucher';
  paymentReceiptNumber?: string;
  paymentTimestamp?: string;
  // Tech Specs
  chemicalProduct: string;
  dosagePer100Liters: string;
  sprayGunType: string;
  weatherSnapshot?: WeatherCondition;
  notes: string;
  createdAt: string;
  applicatorLicenseId?: string;
  cropType?: string;
  epaRegNumber?: string;
  applicationRateGPA?: number;
  dosagePerAcre?: string;
  nozzleType?: string;
  preferredTimeSlot?: string;
  slotNumber?: number; // 1, 2, 3, or 4 of daily limit
  notificationSent?: boolean;
  notificationMessage?: string;
  // Driver Assignment & Execution
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  tractorModel?: string;
  trolleyNumber?: string;
  driverNotes?: string;
  currency?: string;
}

export interface GrowerNotification {
  id: string;
  jobId: string;
  growerName: string;
  phone: string;
  villageName: string;
  targetDate: string;
  timeSlot: string;
  isAvailable: boolean;
  slotNumber?: number; // 1 to 4
  message: string;
  status: 'Confirmed Available' | 'Waitlist (Date Full)';
  timestamp: string;
  read: boolean;
}

export interface DailyDateAvailability {
  date: string; // YYYY-MM-DD
  dateFormatted: string; // e.g. "Wed, Oct 15"
  dayOfWeek: string;
  bookedCount: number; // 0 to 4
  maxCapacity: number; // 4
  remainingSlots: number; // 4 - bookedCount
  isAvailable: boolean; // bookedCount < 4
  isToday: boolean;
  bookedJobs: SprayJob[];
}

export interface GrowerFeedback {
  id: string;
  growerName: string;
  villageName: string;
  distanceKm: number;
  appleVariety: string;
  rating: number; // 1-5
  treatmentDone: string;
  tankeyCount: number;
  sprayDate: string;
  reviewText: string;
  yieldImprovementNotes: string;
  verifiedBookingId: string;
}

export interface OrchardSubscriptionPlan {
  id: string;
  planName: string;
  tagline: string;
  targetAudience: string;
  pricePerTankeyOrKanal: number;
  pricePerKanalOrAcre?: number;
  roundsIncluded: number;
  tankeySizeIncluded: string;
  features: string[];
  isPopular?: boolean;
}

export interface GrowerOrchardRecord {
  id: string;
  growerName: string;
  farmName: string;
  village: string;
  totalKanals: number;
  totalTrees: number;
  tankeyCapacity: string;
  subscriptionPlan: string;
  seasonYear: number;
  completedRounds: number;
  nextScheduledRound: string;
  lastChemicalUsed: string;
  scabInfestationScore: 'Clean (0%)' | 'Trace (<1%)' | 'Mild (2-5%)';
}

export interface TankeyCalcInputs {
  kanals: number;
  treeCount: number;
  appleTreeType: AppleTreeType;
  tankeyCapacityLiters: number; // 1000, 1500, or 2000 Liters
  chemicalDosePer100L: number; // e.g. 200 grams / 200 ml per 100 Liters water
  chemicalUnit: 'grams' | 'ml' | 'kg' | 'liters';
  hosePipeLengthMeters: number; // 100, 200, or 300m
  operatingPressureBar: number; // 25-40 Bar HTP pump
}

export interface TankeyCalcResults {
  totalWaterNeededLiters: number;
  waterPerTreeLiters: number;
  tankeysRequired: number;
  fullTankeys: number;
  hasPartialTankey: boolean;
  partialTankeyLiters: number;
  totalChemicalRequired: number;
  totalChemicalDisplay: string;
  chemicalPerFullTankey: number;
  chemicalPerFullTankeyDisplay: string;
  chemicalPerPartialTankey: number;
  chemicalPerPartialTankeyDisplay: string;
  sprayGunSprayTimeHours: number;
  hosePressureLossNotes: string;
}

export interface QuoteInputs {
  kanals: number;
  appleTreeType: AppleTreeType;
  tankeyCapacityLiters: number;
  sprayServiceOption?: SprayServiceOption;
  treatmentType: TreatmentType;
  urgency: 'Standard (3-5 days)' | 'Pre-Rain Priority (24-48 hrs)' | 'Immediate Outbreak (Same-day)';
  includeWaterSourceFilling: boolean;
  hosePipeLengthMeters: number;
  villageDistanceKm: number;
}

export interface QuoteBreakdown {
  tankeysEstimated: number;
  ratePerTankey: number;
  baseTankeyTotal: number;
  pipeLayingLaborFee: number;
  waterSourceAssistanceFee: number;
  mobilizationFee: number;
  urgencySurcharge: number;
  totalEstimatedQuote: number;
  advanceDepositRequired: number;
  effectiveRatePerKanal: number;
}

export interface AgronomistAdvisorResponse {
  recommendationSummary: string;
  tankMixingOrder: string[];
  driftAndWeatherRules: string;
  reentryAndPreharvestSafety: string;
  efficacyTips: string[];
}

export type BlockSprayStatus =
  | 'Completed'
  | 'In Progress'
  | 'Scheduled'
  | 'Spray Due'
  | 'Weather Hold';

export interface OrchardBlockHistoryEntry {
  id: string;
  date: string;
  stage: string;
  treatmentType: string;
  chemicalProduct: string;
  dosage: string;
  tankeysUsed: number;
  pressureBar: number;
  driverName: string;
  windMph?: number;
  humidityPct?: number;
  notes?: string;
  status: 'Completed' | 'Scheduled' | 'En Route';
}

export interface OrchardBlock {
  id: string;
  code: string;
  name: string;
  sector: string;
  orchardName: string;
  villageName: string;
  variety: string;
  canopyType: AppleTreeType;
  kanals: number;
  trees: number;
  elevationMeters: number;
  hoseRequiredMeters: number;
  currentStatus: BlockSprayStatus;
  lastSprayedDate: string;
  nextRecommendedStage: string;
  scheduledDate?: string;
  assignedDriver?: string;
  scabRisk: 'Protected' | 'Monitor' | 'Elevated';
  polygon: [number, number][];
  centroid: [number, number];
  history: OrchardBlockHistoryEntry[];
}

