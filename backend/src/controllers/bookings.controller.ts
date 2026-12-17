import { AppleTreeType, JobStatus, PaymentStatus, SprayServiceOption } from '@prisma/client';
import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

export const createBookingSchema = z.object({
  growerName: z.string().trim().min(2).max(120), farmName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(7).max(30), email: z.string().trim().email().max(160).optional(),
  villageName: z.string().trim().min(2).max(140), distanceKm: z.number().min(0).max(200).optional().default(1.0),
  appleTreeType: z.string().trim().max(120).optional(), appleStage: z.string().trim().min(2).max(140),
  appleVariety: z.string().trim().min(2).max(140), kanals: z.number().positive().max(1000).default(10),
  treeCount: z.number().int().positive().max(100000).optional(),
  tankeySizeLiters: z.number().int().refine((v) => [1000, 1500, 2000].includes(v), { message: 'Tankey size must be 1000, 1500, or 2000 litres' }).default(1500),
  sprayServiceOption: z.enum(['self_spray', 'operator_spray']).default('self_spray'),
  hosePipeLengthMeters: z.number().int().min(50).max(500).default(200),
  treatmentType: z.string().trim().min(2).max(180), targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  preferredTimeSlot: z.string().trim().max(80).default('Early Morning (06:00 - 09:00)'),
  chemicalProduct: z.string().trim().min(2).max(180), advancePaid: z.number().min(0).max(500000).optional(),
  paymentMethod: z.string().trim().max(80).optional(), growerRemarks: z.string().trim().max(500).optional(),
  orchardId: z.string().min(1).optional(),
});

export const statusUpdateSchema = z.object({ status: z.nativeEnum(JobStatus), driverNotes: z.string().trim().max(500).optional() });

function mapTreeType(raw?: string): AppleTreeType {
  const s = (raw || '').toLowerCase();
  if (s.includes('high') || s.includes('trellis')) return AppleTreeType.HIGH_DENSITY_TRELLIS;
  if (s.includes('semi') || s.includes('dwarf')) return AppleTreeType.SEMI_DWARF;
  return AppleTreeType.TRADITIONAL_TALL;
}

export async function getAvailability(req: Request, res: Response) {
  const dateParam = typeof req.query['date'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query['date'])
    ? req.query['date'] : new Date().toISOString().substring(0, 10);
  try {
    const rateCard = await prisma.rateCard.upsert({ where: { id: 'current_rates' }, update: {}, create: { id: 'current_rates' } });
    const booked = await prisma.booking.findMany({
      where: { targetDate: dateParam, status: { notIn: [JobStatus.COMPLETED, JobStatus.WAITLIST_CAPACITY_FULL, JobStatus.CANCELLED] } },
      select: { slotNumber: true, preferredTimeSlot: true, villageName: true, status: true },
      orderBy: { slotNumber: 'asc' },
    });
    const max = rateCard.maxDailyBookingsLimit || 4;
    return res.json({ success: true, availability: {
      date: dateParam, bookedCount: booked.length, maxCapacity: max,
      remainingSlots: Math.max(0, max - booked.length), isAvailable: booked.length < max, slots: booked,
    } });
  } catch (err) {
    console.error('Availability check failed:', err);
    return res.status(500).json({ error: 'Failed to check slot availability' });
  }
}

export async function listBookings(req: AuthenticatedRequest, res: Response) {
  const role = req.auth!.role.toUpperCase();
  try {
    const where = role === 'ADMIN' || role === 'SUPERVISOR' ? {}
      : role === 'DRIVER' && req.auth!.driverId ? { assignedDriverId: req.auth!.driverId }
      : { OR: [{ growerUserId: req.auth!.sub }, { email: req.auth!.email }] };
    const bookings = await prisma.booking.findMany({
      where,
      include: { assignedDriver: { include: { user: { select: { fullName: true, phone: true } } } } },
      orderBy: { createdAt: 'desc' }, take: 100,
    });
    return res.json({ success: true, bookings, role });
  } catch (err) {
    console.error('Failed to list bookings:', err);
    return res.status(500).json({ error: 'Failed to load bookings' });
  }
}

export async function createBooking(req: AuthenticatedRequest, res: Response) {
  const parsed = createBookingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid booking payload', details: parsed.error.flatten() });
  let data = parsed.data;
  try {
    if (data.orchardId) {
      const orchard = await prisma.orchard.findFirst({
        where: { id: data.orchardId, growerUserId: req.auth!.sub },
      });
      if (!orchard) return res.status(404).json({ error: 'Orchard not found for this grower' });
      data = {
        ...data,
        farmName: orchard.name,
        villageName: orchard.villageName,
        kanals: orchard.areaKanals,
        treeCount: orchard.treeCount,
        appleTreeType: orchard.appleTreeType,
        appleVariety: orchard.appleVariety,
      };
    }
    const rateCard = await prisma.rateCard.upsert({ where: { id: 'current_rates' }, update: {}, create: { id: 'current_rates' } });
    const bookedCount = await prisma.booking.count({ where: { targetDate: data.targetDate, status: { notIn: [JobStatus.COMPLETED, JobStatus.WAITLIST_CAPACITY_FULL, JobStatus.CANCELLED] } } });
    const maxCapacity = rateCard.maxDailyBookingsLimit || 4;
    const isAvailable = bookedCount < maxCapacity;
    const slotNumber = isAvailable ? bookedCount + 1 : null;
    const tankeysRequired = Math.max(1, Math.ceil(data.kanals / 4.5));
    const isOperator = data.sprayServiceOption === 'operator_spray';
    let tankeyRate = isOperator ? rateCard.operatorRatePer1500LTankeyInr : rateCard.ratePer1500LTankeyInr;
    if (data.tankeySizeLiters === 1000) tankeyRate = isOperator ? rateCard.operatorRatePer1000LTankeyInr : rateCard.ratePer1000LTankeyInr;
    else if (data.tankeySizeLiters === 2000) tankeyRate = isOperator ? rateCard.operatorRatePer2000LTankeyInr : rateCard.ratePer2000LTankeyInr;
    const hoseFee = data.hosePipeLengthMeters >= 300 ? rateCard.pipeLabor300mInr : data.hosePipeLengthMeters >= 200 ? rateCard.pipeLabor200mInr : 0;
    const mobFee = data.distanceKm > rateCard.freeZoneRadiusKm ? (data.distanceKm - rateCard.freeZoneRadiusKm) * rateCard.mobilizationPerKmBeyond4Km : 0;
    const estimatedCostInr = Math.round(tankeysRequired * tankeyRate + hoseFee + mobFee);
    const advanceAmountPaidInr = data.advancePaid ?? Math.round(estimatedCostInr * (rateCard.advanceDepositPercent / 100));
    const openDriver = isAvailable ? await prisma.driverProfile.findFirst({ where: { status: 'AVAILABLE' } }) : null;
    const bookingNumber = `JOB-${Math.floor(310 + Math.random() * 90000)}`;
    const receiptNumber = `ADV-INR-${Math.floor(10000 + Math.random() * 89999)}`;
    const paymentStatus = advanceAmountPaidInr >= estimatedCostInr ? PaymentStatus.FULLY_PAID_100_PERCENT : advanceAmountPaidInr > 0 ? PaymentStatus.ADVANCE_DEPOSIT_30_PERCENT : PaymentStatus.UNPAID;
    const status = isAvailable ? advanceAmountPaidInr > 0 ? JobStatus.ADVANCE_PAID_AND_SCHEDULED : JobStatus.BOOKING_REQUESTED_AND_CONFIRMED : JobStatus.WAITLIST_CAPACITY_FULL;

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.create({ data: {
        bookingNumber, growerUserId: req.auth!.sub, orchardId: data.orchardId, growerName: data.growerName, farmName: data.farmName,
        phone: data.phone, email: data.email || req.auth!.email, villageName: data.villageName, distanceKm: data.distanceKm,
        appleTreeType: mapTreeType(data.appleTreeType), appleStage: data.appleStage, appleVariety: data.appleVariety,
        kanals: data.kanals, treeCount: data.treeCount ?? Math.round(data.kanals * 20), tankeySizeLiters: data.tankeySizeLiters,
        tankeysRequired, sprayServiceOption: isOperator ? SprayServiceOption.OPERATOR_SPRAY : SprayServiceOption.SELF_SPRAY,
        hosePipeLengthMeters: data.hosePipeLengthMeters, treatmentType: data.treatmentType, targetDate: data.targetDate,
        preferredTimeSlot: data.preferredTimeSlot, slotNumber, status, currency: 'INR', estimatedCostInr,
        advanceAmountPaidInr, paymentStatus, paymentMethod: data.paymentMethod || 'UPI / Instant Bank Pay', receiptNumber,
        assignedDriverId: openDriver?.id, chemicalProduct: data.chemicalProduct, growerRemarks: data.growerRemarks,
      } });
      const notification = await tx.notification.create({ data: {
        bookingId: booking.id, recipient: data.growerName, phone: data.phone, targetDate: data.targetDate, slotNumber,
        isAvailable, title: isAvailable ? 'Booking Confirmed' : 'Date Full - Standby',
        message: isAvailable
          ? `Spray slot #${slotNumber} of ${maxCapacity} confirmed for ${data.targetDate} (${data.preferredTimeSlot}). Ref: ${receiptNumber}.`
          : `Date ${data.targetDate} has reached daily capacity (${maxCapacity}/${maxCapacity}). Added to priority waitlist.`,
        status: isAvailable ? 'Confirmed Available' : 'Waitlist (Date Full)',
      } });
      return { booking, notification };
    });
    return res.status(201).json({ success: true, ...result, isAvailable });
  } catch (err) {
    console.error('Create booking failed:', err);
    return res.status(500).json({ error: 'Failed to create spray booking' });
  }
}

export async function assignDriver(req: AuthenticatedRequest, res: Response) {
  const parsed = z.object({ driverId: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'driverId is required' });
  const bookingId = String(req.params['id'] || '');
  try {
    const driver = await prisma.driverProfile.findUnique({ where: { id: parsed.data.driverId } });
    if (!driver) return res.status(404).json({ error: 'Driver profile not found' });
    const updated = await prisma.booking.update({
      where: { id: bookingId }, data: { assignedDriverId: driver.id },
      include: { assignedDriver: { include: { user: { select: { fullName: true, phone: true } } } } },
    });
    return res.json({ success: true, booking: updated });
  } catch (err) {
    console.error('Assign driver failed:', err);
    return res.status(404).json({ error: 'Booking not found' });
  }
}

export async function updateBookingStatus(req: AuthenticatedRequest, res: Response) {
  const parsed = statusUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid booking status is required' });
  const bookingId = String(req.params['id'] || '');
  try {
    const existing = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!existing) return res.status(404).json({ error: 'Booking not found' });
    if (req.auth!.role === 'DRIVER' && existing.assignedDriverId !== req.auth!.driverId) return res.status(403).json({ error: 'Drivers may only update bookings assigned to them' });
    const isComplete = parsed.data.status === JobStatus.COMPLETED;
    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: parsed.data.status,
        driverNotes: parsed.data.driverNotes ?? existing.driverNotes,
        ...(isComplete ? { paymentStatus: PaymentStatus.FULLY_PAID_100_PERCENT, advanceAmountPaidInr: existing.estimatedCostInr } : {}),
      },
    });
    return res.json({ success: true, booking: updated });
  } catch (err) {
    console.error('Update booking status failed:', err);
    return res.status(500).json({ error: 'Failed to update booking status' });
  }
}

export async function deleteBooking(req: AuthenticatedRequest, res: Response) {
  const bookingId = String(req.params['id'] || '');
  if (!bookingId) return res.status(400).json({ error: 'Booking ID is required' });
  try {
    await prisma.booking.delete({ where: { id: bookingId } });
    return res.json({ success: true, deletedId: bookingId });
  } catch (err) {
    console.error('Delete booking failed:', err);
    return res.status(404).json({ error: 'Booking not found' });
  }
}

export async function cancelGrowerBooking(req: AuthenticatedRequest, res: Response) {
  const bookingId = String(req.params['id'] || '');
  try {
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, growerUserId: req.auth!.sub },
    });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    const cancellable: JobStatus[] = [
      JobStatus.QUOTE_PENDING,
      JobStatus.BOOKING_REQUESTED_AND_CONFIRMED,
      JobStatus.ADVANCE_PAID_AND_SCHEDULED,
    ];
    if (!cancellable.includes(booking.status)) {
      return res.status(409).json({ error: 'This spray run can no longer be cancelled online' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const cancelled = await tx.booking.update({
        where: { id: bookingId },
        data: { status: JobStatus.CANCELLED },
      });
      await tx.notification.updateMany({
        where: { bookingId },
        data: { title: 'Booking Cancelled', status: 'Cancelled', message: `Booking ${booking.bookingNumber} for ${booking.targetDate} was cancelled by the grower.` },
      });
      return cancelled;
    });
    return res.json({ success: true, booking: updated });
  } catch (err) {
    console.error('Cancel grower booking failed:', err);
    return res.status(500).json({ error: 'Failed to cancel booking' });
  }
}
