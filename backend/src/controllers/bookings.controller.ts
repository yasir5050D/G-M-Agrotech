import { AppleTreeType, JobStatus, PaymentStatus, SprayServiceOption } from '@prisma/client';
import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { pageMeta, readListQuery } from '../lib/list-query.js';
import { publishNotification } from '../lib/notification-stream.js';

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
const bookingReviewSchema = z.object({ isVerified: z.boolean().optional(), isApproved: z.boolean().optional() })
  .refine((value) => value.isVerified !== undefined || value.isApproved !== undefined, { message: 'A review status is required' });
const bookingPaymentSchema = z.object({
  paid: z.boolean(),
  amountPaid: z.number().min(0).max(1000000).optional(),
  paymentMethod: z.string().trim().max(80).optional(),
  receiptNumber: z.string().trim().max(80).optional(),
});
const growerUpiSchema = z.object({
  utrNumber: z.string().trim().min(6).max(60),
  amountPaid: z.number().positive().max(1000000).optional(),
});

function mapTreeType(raw?: string): AppleTreeType {
  const s = (raw || '').toLowerCase();
  if (s.includes('high') || s.includes('trellis')) return AppleTreeType.HIGH_DENSITY_TRELLIS;
  if (s.includes('semi') || s.includes('dwarf')) return AppleTreeType.SEMI_DWARF;
  return AppleTreeType.TRADITIONAL_TALL;
}

async function readableBookingNumber(booking: { id: string; targetDate: string; createdAt: Date }): Promise<string> {
  const sequence = await prisma.booking.count({
    where: {
      targetDate: booking.targetDate,
      OR: [
        { createdAt: { lt: booking.createdAt } },
        { createdAt: booking.createdAt, id: { lte: booking.id } },
      ],
    },
  });
  const datePrefix = booking.targetDate.split('-').reverse().join('-');
  return `${datePrefix}-${String(sequence).padStart(3, '0')}`;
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
  const query = readListQuery(req);
  const statusMap: Record<string, JobStatus> = {
    'Quote Pending': JobStatus.QUOTE_PENDING,
    'Booking Requested & Confirmed': JobStatus.BOOKING_REQUESTED_AND_CONFIRMED,
    'Advance Paid & Scheduled': JobStatus.ADVANCE_PAID_AND_SCHEDULED,
    'Tankey Filling & En Route': JobStatus.TANKEY_FILLING_AND_EN_ROUTE,
    'Completed': JobStatus.COMPLETED,
    'Invoiced & Fully Paid': JobStatus.INVOICED_AND_FULLY_PAID,
    'Waitlist (Capacity Full)': JobStatus.WAITLIST_CAPACITY_FULL,
    'Cancelled': JobStatus.CANCELLED,
  };
  try {
    const scope = role === 'ADMIN' || role === 'SUPERVISOR' ? {}
      : role === 'DRIVER' && req.auth!.driverId ? { assignedDriverId: req.auth!.driverId }
      : { OR: [{ growerUserId: req.auth!.sub }, { email: req.auth!.email }] };
    const searchWhere = query.search ? { OR: [
      { bookingNumber: { contains: query.search, mode: 'insensitive' as const } },
      { farmName: { contains: query.search, mode: 'insensitive' as const } },
      { growerName: { contains: query.search, mode: 'insensitive' as const } },
      { villageName: { contains: query.search, mode: 'insensitive' as const } },
      { phone: { contains: query.search, mode: 'insensitive' as const } },
      { treatmentType: { contains: query.search, mode: 'insensitive' as const } },
      { chemicalProduct: { contains: query.search, mode: 'insensitive' as const } },
    ] } : {};
    const requestedStatus = typeof req.query['status'] === 'string' ? req.query['status'] : '';
    const requestedPayment = typeof req.query['paymentStatus'] === 'string' ? req.query['paymentStatus'].toUpperCase() : '';
    const where = {
      ...scope,
      ...(requestedStatus === 'ACTIVE' ? { status: { notIn: [JobStatus.COMPLETED, JobStatus.INVOICED_AND_FULLY_PAID, JobStatus.CANCELLED] } } : {}),
      ...(requestedStatus === 'COMPLETED' ? { status: { in: [JobStatus.COMPLETED, JobStatus.INVOICED_AND_FULLY_PAID] } } : {}),
      ...(requestedStatus && requestedStatus !== 'All' && statusMap[requestedStatus] ? { status: statusMap[requestedStatus] } : {}),
      ...(requestedPayment === 'PAID' ? { paymentStatus: PaymentStatus.FULLY_PAID_100_PERCENT } : {}),
      ...(requestedPayment === 'UNPAID' ? { paymentStatus: { not: PaymentStatus.FULLY_PAID_100_PERCENT }, status: { not: JobStatus.CANCELLED } } : {}),
      ...(role !== 'DRIVER' && typeof req.query['driverId'] === 'string' && req.query['driverId'] !== 'ALL' ? { assignedDriverId: req.query['driverId'] } : {}),
      ...(typeof req.query['village'] === 'string' && req.query['village'] !== 'All' ? { villageName: req.query['village'] } : {}),
      ...(typeof req.query['treatment'] === 'string' && req.query['treatment'] !== 'All' ? { treatmentType: req.query['treatment'] } : {}),
      ...(query.search ? { AND: [searchWhere] } : {}),
    };
    const sortKey = typeof req.query['sort'] === 'string' ? req.query['sort'] : 'date-desc';
    const orderBy = sortKey === 'date-asc' ? { targetDate: 'asc' as const }
      : sortKey === 'kanals-desc' ? { kanals: 'desc' as const }
      : sortKey === 'cost-desc' ? { estimatedCostInr: 'desc' as const }
      : { targetDate: 'desc' as const };
    const total = await prisma.booking.count({ where });
    const bookings = await prisma.booking.findMany({
      where,
      include: { assignedDriver: { include: { user: { select: { fullName: true, phone: true } } } } },
      orderBy, skip: query.skip, take: query.pageSize,
    });
    const bookingsWithReadableNumbers = await Promise.all(bookings.map(async (booking) => ({
      ...booking,
      bookingNumber: booking.bookingNumber || await readableBookingNumber(booking),
    })));
    const values = await prisma.booking.groupBy({ by: ['status'], _count: { _all: true }, where: scope });
    const statuses = Object.fromEntries(values.map((item) => [item.status, item._count._all]));
    const activeScope = { ...scope, status: { not: JobStatus.CANCELLED } };
    const [revenueAgg, paidCount, unpaidCount] = await Promise.all([
      prisma.booking.aggregate({
        where: activeScope,
        _sum: { estimatedCostInr: true, advanceAmountPaidInr: true },
        _count: { _all: true },
      }),
      prisma.booking.count({ where: { ...activeScope, paymentStatus: PaymentStatus.FULLY_PAID_100_PERCENT } }),
      prisma.booking.count({ where: { ...activeScope, paymentStatus: { not: PaymentStatus.FULLY_PAID_100_PERCENT } } }),
    ]);
    const totalRevenueInr = Math.round(revenueAgg._sum.estimatedCostInr || 0);
    const totalPaidInr = Math.round(revenueAgg._sum.advanceAmountPaidInr || 0);
    const totalUnpaidInr = Math.max(0, totalRevenueInr - totalPaidInr);
    const [villages, treatments] = role === 'ADMIN' || role === 'SUPERVISOR'
      ? await Promise.all([
        prisma.booking.findMany({ distinct: ['villageName'], select: { villageName: true }, orderBy: { villageName: 'asc' } }),
        prisma.booking.findMany({ distinct: ['treatmentType'], select: { treatmentType: true }, orderBy: { treatmentType: 'asc' } }),
      ])
      : [[], []];
    return res.json({
      success: true,
      bookings: bookingsWithReadableNumbers,
      role,
      pagination: pageMeta(query.page, query.pageSize, total),
      statusCounts: statuses,
      revenueSummary: {
        totalRevenueInr,
        totalPaidInr,
        totalUnpaidInr,
        totalBookings: revenueAgg._count._all,
        paidCount,
        unpaidCount,
      },
      filters: { villages: villages.map((item) => item.villageName), treatments: treatments.map((item) => item.treatmentType) },
    });
  } catch (err) {
    console.error('Failed to list bookings:', err);
    return res.status(500).json({ error: 'Failed to load bookings' });
  }
}

export async function listGrowerTreatmentSummary(req: AuthenticatedRequest, res: Response) {
  const query = readListQuery(req);
  try {
    const groups = await prisma.booking.groupBy({
      by: ['treatmentType', 'chemicalProduct', 'status', 'tankeySizeLiters'],
      where: { growerUserId: req.auth!.sub },
      _count: { _all: true },
      _sum: { tankeysRequired: true },
    });
    const summary = new Map<string, { type: string; count: number; completed: number; upcoming: number; litres: number; chemicals: Set<string> }>();
    for (const group of groups) {
      const type = group.treatmentType || 'Spray';
      const row = summary.get(type) || { type, count: 0, completed: 0, upcoming: 0, litres: 0, chemicals: new Set<string>() };
      row.count += group._count._all;
      if (group.status === JobStatus.COMPLETED || group.status === JobStatus.INVOICED_AND_FULLY_PAID) row.completed += group._count._all;
      else if (group.status !== JobStatus.CANCELLED) row.upcoming += group._count._all;
      row.litres += (group._sum.tankeysRequired || 0) * group.tankeySizeLiters;
      if (group.chemicalProduct) row.chemicals.add(group.chemicalProduct);
      summary.set(type, row);
    }
    const search = query.search.toLowerCase();
    const filtered = [...summary.values()]
      .map((row) => ({ ...row, chemicals: [...row.chemicals].join(', ') }))
      .filter((row) => !search || `${row.type} ${row.chemicals}`.toLowerCase().includes(search))
      .sort((a, b) => b.count - a.count);
    const rows = filtered.slice(query.skip, query.skip + query.pageSize);
    return res.json({ success: true, rows, pagination: pageMeta(query.page, query.pageSize, filtered.length) });
  } catch (err) {
    console.error('Failed to load grower treatment summary:', err);
    return res.status(500).json({ error: 'Failed to load treatment summary' });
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
    const advanceAmountPaidInr = Math.max(0, Number(data.advancePaid) || 0);
    const bookingDatePrefix = data.targetDate.split('-').reverse().join('-');
    const receiptNumber = `ADV-INR-${Math.floor(10000 + Math.random() * 89999)}`;
    const paymentStatus = advanceAmountPaidInr >= estimatedCostInr ? PaymentStatus.FULLY_PAID_100_PERCENT : advanceAmountPaidInr > 0 ? PaymentStatus.ADVANCE_DEPOSIT_30_PERCENT : PaymentStatus.UNPAID;
    const status = isAvailable ? advanceAmountPaidInr > 0 ? JobStatus.ADVANCE_PAID_AND_SCHEDULED : JobStatus.QUOTE_PENDING : JobStatus.WAITLIST_CAPACITY_FULL;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const result = await prisma.$transaction(async (tx) => {
          const sameDateCount = await tx.booking.count({
            where: { targetDate: data.targetDate },
          });
          const bookingNumber = `${bookingDatePrefix}-${String(sameDateCount + 1).padStart(3, '0')}`;
          const booking = await tx.booking.create({ data: {
            bookingNumber, growerUserId: req.auth!.sub, orchardId: data.orchardId, growerName: data.growerName, farmName: data.farmName,
            phone: data.phone, email: data.email || req.auth!.email, villageName: data.villageName, distanceKm: data.distanceKm,
            appleTreeType: mapTreeType(data.appleTreeType), appleStage: data.appleStage, appleVariety: data.appleVariety,
            kanals: data.kanals, treeCount: data.treeCount ?? Math.round(data.kanals * 20), tankeySizeLiters: data.tankeySizeLiters,
            tankeysRequired, sprayServiceOption: isOperator ? SprayServiceOption.OPERATOR_SPRAY : SprayServiceOption.SELF_SPRAY,
            hosePipeLengthMeters: data.hosePipeLengthMeters, treatmentType: data.treatmentType, targetDate: data.targetDate,
            preferredTimeSlot: data.preferredTimeSlot, slotNumber, status, currency: 'INR', estimatedCostInr,
            isApproved: advanceAmountPaidInr > 0,
            advanceAmountPaidInr, paymentStatus, paymentMethod: data.paymentMethod || 'UPI / Instant Bank Pay', receiptNumber: advanceAmountPaidInr > 0 ? receiptNumber : null,
            chemicalProduct: data.chemicalProduct, growerRemarks: data.growerRemarks,
          } });
          const notification = await tx.notification.create({ data: {
            bookingId: booking.id, recipientUserId: req.auth!.sub, recipient: data.growerName, phone: data.phone, targetDate: data.targetDate, slotNumber,
            isAvailable, title: isAvailable ? 'Booking request received' : 'Date Full - Standby',
            message: isAvailable
              ? `Your spray request for ${data.targetDate} (${data.preferredTimeSlot}) was received. The admin will review and confirm it.${advanceAmountPaidInr > 0 ? ` Advance receipt: ${receiptNumber}.` : ''}`
              : `Date ${data.targetDate} has reached daily capacity (${maxCapacity}/${maxCapacity}). Added to priority waitlist.`,
            status: isAvailable ? 'Confirmed Available' : 'Waitlist (Date Full)',
          } });
          return { booking, notification };
        });
        publishNotification([req.auth!.sub], result.notification);
        return res.status(201).json({ success: true, ...result, isAvailable });
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (code !== 'P2002' || attempt === 4) throw err;
      }
    }
    return res.status(500).json({ error: 'Could not assign a booking number' });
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
    const existing = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!existing) return res.status(404).json({ error: 'Booking not found' });
    const driver = await prisma.driverProfile.findUnique({ where: { id: parsed.data.driverId } });
    if (!driver) return res.status(404).json({ error: 'Driver profile not found' });
    const driverUser = await prisma.user.findUnique({ where: { id: driver.userId }, select: { fullName: true, phone: true } });
    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.update({
        where: { id: bookingId }, data: { assignedDriverId: driver.id },
        include: { assignedDriver: { include: { user: { select: { fullName: true, phone: true } } } } },
      });
      const growerNotification = await tx.notification.create({ data: {
        bookingId, recipientUserId: existing.growerUserId, recipient: existing.growerName, phone: existing.phone, targetDate: existing.targetDate,
        slotNumber: existing.slotNumber, isAvailable: existing.status !== JobStatus.WAITLIST_CAPACITY_FULL,
        title: 'Driver assigned', status: 'Driver assigned',
        message: `${driverUser?.fullName || 'A driver'} has been assigned to your spray booking for ${existing.targetDate}.`,
      } });
      const driverNotification = await tx.notification.create({ data: {
        bookingId, recipientUserId: driver.userId, recipient: driverUser?.fullName || 'Driver', phone: driverUser?.phone || '', targetDate: existing.targetDate,
        slotNumber: existing.slotNumber, isAvailable: existing.status !== JobStatus.WAITLIST_CAPACITY_FULL,
        title: 'New spray job assigned', status: 'Assigned',
        message: `You are assigned to booking ${existing.bookingNumber} for ${existing.farmName}, ${existing.villageName} on ${existing.targetDate}.`,
      } });
      return { booking, growerNotification, driverNotification };
    });
    publishNotification([existing.growerUserId], result.growerNotification);
    publishNotification([driver.userId], result.driverNotification);
    return res.json({ success: true, booking: result.booking, notification: result.growerNotification });
  } catch (err) {
    console.error('Assign driver failed:', err);
    return res.status(500).json({ error: 'Could not assign driver' });
  }
}

export async function updateBookingReview(req: AuthenticatedRequest, res: Response) {
  const parsed = bookingReviewSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Choose a review status to update' });
  const bookingId = String(req.params['id'] || '');
  try {
    const existing = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!existing) return res.status(404).json({ error: 'Booking not found' });
    const reviewData = {
      ...parsed.data,
      ...(parsed.data.isApproved !== undefined && existing.status !== JobStatus.WAITLIST_CAPACITY_FULL
        ? { status: parsed.data.isApproved
          ? (existing.advanceAmountPaidInr > 0 ? JobStatus.ADVANCE_PAID_AND_SCHEDULED : JobStatus.BOOKING_REQUESTED_AND_CONFIRMED)
          : JobStatus.QUOTE_PENDING }
        : {}),
    };
    const changedApproval = parsed.data.isApproved !== undefined && parsed.data.isApproved !== existing.isApproved;
    const changedVerification = parsed.data.isVerified !== undefined && parsed.data.isVerified !== existing.isVerified;
    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.update({ where: { id: bookingId }, data: reviewData });
      const notifications = [];
      if (changedApproval || changedVerification) {
        const title = changedApproval
          ? (booking.isApproved ? 'Spray booking approved' : 'Spray booking approval updated')
          : (booking.isVerified ? 'Booking details verified' : 'Booking verification updated');
        const message = changedApproval
          ? (booking.isApproved ? `Your spray booking for ${booking.targetDate} has been approved.` : `The approval status for your spray booking on ${booking.targetDate} has changed.`)
          : (booking.isVerified ? `Your orchard and booking details for ${booking.targetDate} have been verified.` : `The verification status for your booking on ${booking.targetDate} has changed.`);
        notifications.push(await tx.notification.create({ data: {
          bookingId, recipientUserId: booking.growerUserId, recipient: booking.growerName, phone: booking.phone, targetDate: booking.targetDate,
          slotNumber: booking.slotNumber, isAvailable: booking.status !== JobStatus.WAITLIST_CAPACITY_FULL,
          title, status: booking.status, message,
        } }));
        if (existing.assignedDriverId) {
          const driver = await tx.driverProfile.findUnique({ where: { id: existing.assignedDriverId }, select: { userId: true } });
          if (driver) notifications.push(await tx.notification.create({ data: {
            bookingId, recipientUserId: driver.userId, recipient: `Driver for ${booking.farmName}`, phone: '', targetDate: booking.targetDate,
            slotNumber: booking.slotNumber, isAvailable: booking.status !== JobStatus.WAITLIST_CAPACITY_FULL,
            title: 'Assigned booking updated', status: booking.status,
            message: `Booking ${booking.bookingNumber} for ${booking.farmName} was updated by admin.`,
          } }));
        }
      }
      return { booking, notifications };
    });
    for (const notification of result.notifications) publishNotification([notification.recipientUserId], notification);
    return res.json({ success: true, booking: result.booking, notification: result.notifications[0] ?? null });
  } catch (err) {
    console.error('Update booking review failed:', err);
    return res.status(500).json({ error: 'Could not update booking review' });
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
    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: parsed.data.status,
          driverNotes: parsed.data.driverNotes ?? existing.driverNotes,
        },
      });
      const growerNotification = await tx.notification.create({ data: {
        bookingId, recipientUserId: existing.growerUserId, recipient: existing.growerName, phone: existing.phone, targetDate: existing.targetDate,
        slotNumber: existing.slotNumber, isAvailable: parsed.data.status !== JobStatus.WAITLIST_CAPACITY_FULL,
        title: 'Spray booking update', status: parsed.data.status,
        message: `Your spray booking for ${existing.targetDate} is now: ${parsed.data.status.replaceAll('_', ' ').toLowerCase()}.`,
      } });
      let driverNotification = null;
      if (existing.assignedDriverId) {
        const driver = await tx.driverProfile.findUnique({ where: { id: existing.assignedDriverId }, select: { userId: true } });
        if (driver) driverNotification = await tx.notification.create({ data: {
          bookingId, recipientUserId: driver.userId, recipient: `Driver for ${existing.farmName}`, phone: '', targetDate: existing.targetDate,
          slotNumber: existing.slotNumber, isAvailable: parsed.data.status !== JobStatus.WAITLIST_CAPACITY_FULL,
          title: 'Assigned booking update', status: parsed.data.status,
          message: `Booking ${existing.bookingNumber} for ${existing.farmName} is now: ${parsed.data.status.replaceAll('_', ' ').toLowerCase()}.`,
        } });
      }
      return { booking, growerNotification, driverNotification };
    });
    publishNotification([existing.growerUserId], result.growerNotification);
    if (result.driverNotification) publishNotification([result.driverNotification.recipientUserId], result.driverNotification);
    return res.json({ success: true, booking: result.booking, notification: result.growerNotification });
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
      const notification = await tx.notification.create({ data: {
        bookingId, recipientUserId: booking.growerUserId, recipient: booking.growerName, phone: booking.phone, targetDate: booking.targetDate,
        slotNumber: booking.slotNumber, isAvailable: false, title: 'Booking cancelled', status: 'Cancelled',
        message: `Your spray booking for ${booking.targetDate} has been cancelled.`,
      } });
      let driverNotification = null;
      if (booking.assignedDriverId) {
        const driver = await tx.driverProfile.findUnique({ where: { id: booking.assignedDriverId }, select: { userId: true } });
        if (driver) driverNotification = await tx.notification.create({ data: {
          bookingId, recipientUserId: driver.userId, recipient: `Driver for ${booking.farmName}`, phone: '', targetDate: booking.targetDate,
          slotNumber: booking.slotNumber, isAvailable: false, title: 'Assigned booking cancelled', status: 'Cancelled',
          message: `Booking ${booking.bookingNumber} for ${booking.farmName} on ${booking.targetDate} was cancelled.`,
        } });
      }
      return { booking: cancelled, notification, driverNotification };
    });
    publishNotification([booking.growerUserId], updated.notification);
    if (updated.driverNotification) publishNotification([updated.driverNotification.recipientUserId], updated.driverNotification);
    return res.json({ success: true, booking: updated.booking });
  } catch (err) {
    console.error('Cancel grower booking failed:', err);
    return res.status(500).json({ error: 'Failed to cancel booking' });
  }
}

export async function updateBookingPayment(req: AuthenticatedRequest, res: Response) {
  const parsed = bookingPaymentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid payment status payload is required', details: parsed.error.flatten() });
  const bookingId = String(req.params['id'] || '');
  try {
    const existing = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!existing) return res.status(404).json({ error: 'Booking not found' });

    const { paid, amountPaid, paymentMethod, receiptNumber } = parsed.data;
    const nextAmount = paid ? Math.max(0, amountPaid ?? existing.estimatedCostInr) : 0;
    const nextPaymentStatus = !paid
      ? PaymentStatus.UNPAID
      : nextAmount >= existing.estimatedCostInr
        ? PaymentStatus.FULLY_PAID_100_PERCENT
        : PaymentStatus.ADVANCE_DEPOSIT_30_PERCENT;
    const nextReceipt = paid
      ? (receiptNumber || existing.receiptNumber || `UPI-GM-${Math.floor(100000 + Math.random() * 899999)}`)
      : null;

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          paymentStatus: nextPaymentStatus,
          advanceAmountPaidInr: nextAmount,
          paymentMethod: paid ? (paymentMethod || existing.paymentMethod || 'UPI / Instant Bank Pay') : null,
          receiptNumber: nextReceipt,
          ...(paid && existing.status === JobStatus.COMPLETED ? { status: JobStatus.INVOICED_AND_FULLY_PAID } : {}),
        },
        include: { assignedDriver: { include: { user: { select: { fullName: true, phone: true } } } } },
      });
      const notification = await tx.notification.create({
        data: {
          bookingId,
          recipientUserId: existing.growerUserId,
          recipient: existing.growerName,
          phone: existing.phone,
          targetDate: existing.targetDate,
          slotNumber: existing.slotNumber,
          isAvailable: existing.status !== JobStatus.WAITLIST_CAPACITY_FULL,
          title: paid ? 'Payment confirmed' : 'Payment marked unpaid',
          status: nextPaymentStatus,
          message: paid
            ? `Payment of ₹${Math.round(nextAmount)} for booking ${existing.bookingNumber} (${existing.farmName}) is marked Paid. Receipt: ${nextReceipt}.`
            : `Payment status for booking ${existing.bookingNumber} (${existing.farmName}) was updated to Unpaid.`,
        },
      });
      return { booking, notification };
    });

    publishNotification([existing.growerUserId], result.notification);
    return res.json({ success: true, booking: result.booking, notification: result.notification });
  } catch (err) {
    console.error('Update booking payment failed:', err);
    return res.status(500).json({ error: 'Failed to update payment status' });
  }
}

export async function submitGrowerUpiPayment(req: AuthenticatedRequest, res: Response) {
  const parsed = growerUpiSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter a valid UPI transaction reference (UTR)', details: parsed.error.flatten() });
  const bookingId = String(req.params['id'] || '');
  try {
    const existing = await prisma.booking.findFirst({
      where: { id: bookingId, growerUserId: req.auth!.sub },
    });
    if (!existing) return res.status(404).json({ error: 'Booking not found' });
    if (existing.status === JobStatus.CANCELLED) return res.status(409).json({ error: 'Cannot pay for a cancelled booking' });

    const amountPaid = Math.max(0, parsed.data.amountPaid ?? existing.estimatedCostInr);
    const nextPaymentStatus = amountPaid >= existing.estimatedCostInr
      ? PaymentStatus.FULLY_PAID_100_PERCENT
      : PaymentStatus.ADVANCE_DEPOSIT_30_PERCENT;

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          paymentMethod: 'UPI (Zero-Fee Direct)',
          receiptNumber: `UTR-${parsed.data.utrNumber.toUpperCase()}`,
          advanceAmountPaidInr: amountPaid,
          paymentStatus: nextPaymentStatus,
        },
      });
      const notification = await tx.notification.create({
        data: {
          bookingId,
          recipientUserId: existing.growerUserId,
          recipient: existing.growerName,
          phone: existing.phone,
          targetDate: existing.targetDate,
          slotNumber: existing.slotNumber,
          isAvailable: existing.status !== JobStatus.WAITLIST_CAPACITY_FULL,
          title: 'UPI payment reference submitted',
          status: nextPaymentStatus,
          message: `UPI reference ${parsed.data.utrNumber.toUpperCase()} recorded for ₹${Math.round(amountPaid)} on booking ${existing.bookingNumber}.`,
        },
      });
      return { booking, notification };
    });

    publishNotification([existing.growerUserId], result.notification);
    return res.json({ success: true, booking: result.booking, notification: result.notification });
  } catch (err) {
    console.error('Submit grower UPI payment failed:', err);
    return res.status(500).json({ error: 'Failed to record UPI payment' });
  }
}
