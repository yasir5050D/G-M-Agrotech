/**
 * Domain Models & Type Definitions for AgriSpray ApplePro Server
 */

export type AppRole = 'ADMIN' | 'DRIVER' | 'GROWER' | string;

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: AppRole;
  phone: string;
  villageName?: string;
  farmName?: string;
  driverId?: string;
  tractorModel?: string;
  trolleyNumber?: string;
  createdAt: string;
}

export type BookingStatus =
  | 'Quote Pending'
  | 'Booking Requested & Confirmed'
  | 'Advance Paid & Scheduled'
  | 'Tankey Filling & En Route'
  | 'Completed'
  | 'Invoiced & Fully Paid'
  | 'Waitlist (Capacity Full)';

export interface RateCardData {
  currency: 'INR';
  currencySymbol: '₹';
  ratePerLiterInr?: number;
  ratePer1000LTankeyInr: number;
  ratePer1500LTankeyInr: number;
  ratePer2000LTankeyInr: number;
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
  maxDailyBookingsLimit: number;
  updatedAt: string;
  updatedBy?: string;
}

export interface DriverData {
  id: string;
  name: string;
  phone: string;
  tractorModel: string;
  trolleyNumber: string;
  tankeyCapacity: number;
  pumpType: string;
  experienceYears: number;
  assignedZone: string;
  status: 'AVAILABLE' | 'ON_SPRAY_RUN' | 'OFF_DUTY';
  rating: number;
  completedJobsCount: number;
}

export interface BookingData {
  id: string;
  bookingNumber: string;
  growerName: string;
  farmName: string;
  phone: string;
  email?: string;
  villageName: string;
  distanceKm: number;
  appleTreeType: string;
  appleStage: string;
  appleVariety: string;
  kanals: number;
  treeCount: number;
  tankeySizeLiters: number;
  tankeysRequired: number;
  hosePipeLengthMeters: number;
  treatmentType: string;
  targetDate: string; // YYYY-MM-DD
  preferredTimeSlot: string;
  slotNumber?: number; // 1 to 4 daily slots
  status: BookingStatus;
  currency: 'INR';
  estimatedCostInr: number;
  advanceAmountPaidInr: number;
  paymentStatus: string;
  paymentMethod?: string;
  receiptNumber?: string;
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  tractorModel?: string;
  trolleyNumber?: string;
  chemicalProduct: string;
  dosagePer100Liters: string;
  sprayGunType: string;
  driverNotes?: string;
  growerRemarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DriverSprayLogData {
  id: string;
  bookingId: string;
  driverId: string;
  driverName: string;
  actualTankeysPumped: number;
  operatingBarPressure: number; // Target: 30-35 Bar HTP
  hoseLengthDeployedMeters: number;
  dieselConsumedLitres?: number;
  chemicalsAppliedSummary?: string;
  notes?: string;
  completedAt: string;
}

export interface NotificationData {
  id: string;
  bookingId?: string;
  recipient: string;
  phone: string;
  targetDate: string;
  slotNumber?: number;
  isAvailable: boolean;
  title: string;
  message: string;
  status: string;
  read: boolean;
  createdAt: string;
}

export interface AgronomistAdvisorResponse {
  recommendationSummary: string;
  tankMixingOrder: string[];
  driftAndWeatherRules: string;
  reentryAndPreharvestSafety: string;
  efficacyTips: string[];
}
