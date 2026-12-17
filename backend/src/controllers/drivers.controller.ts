import { DriverStatus, JobStatus, PaymentStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { pageMeta, readListQuery } from '../lib/list-query.js';

export const createLogSchema = z.object({
  bookingId: z.string().min(1),
  driverId: z.string().min(1).optional(),
  actualTankeysPumped: z.number().int().min(1).max(100),
  operatingBarPressure: z.number().min(5).max(80),
  hoseLengthDeployedMeters: z.number().int().min(10).max(500),
  dieselConsumedLitres: z.number().min(0).max(500).optional(),
  chemicalsAppliedSummary: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function listDrivers(req: Request, res: Response) {
  const query = readListQuery(req);
  const status = typeof req.query['status'] === 'string' ? req.query['status'] : '';
  const where = {
    ...(status && status !== 'ALL' ? { status: status as DriverStatus } : {}),
    ...(query.search ? { OR: [
      { user: { fullName: { contains: query.search, mode: 'insensitive' as const } } },
      { user: { phone: { contains: query.search, mode: 'insensitive' as const } } },
      { rigLabel: { contains: query.search, mode: 'insensitive' as const } },
      { trolleyNumber: { contains: query.search, mode: 'insensitive' as const } },
      { assignedZone: { contains: query.search, mode: 'insensitive' as const } },
    ] } : {}),
  };
  try {
    const total = await prisma.driverProfile.count({ where });
    const drivers = await prisma.driverProfile.findMany({
      where,
      include: { user: { select: { fullName: true, phone: true } } },
      orderBy: { completedJobsCount: 'desc' }, skip: query.skip, take: query.pageSize,
    });
    return res.json({
      success: true,
      drivers: drivers.map((d) => ({
        id: d.id, name: d.user.fullName, phone: d.user.phone, rigLabel: d.rigLabel,
        trolleyNumber: d.trolleyNumber, tankeyCapacity: d.tankeyCapacity, pumpType: d.pumpType,
        experienceYears: d.experienceYears, assignedZone: d.assignedZone, status: d.status,
        rating: d.rating, completedJobsCount: d.completedJobsCount,
      })), pagination: pageMeta(query.page, query.pageSize, total),
    });
  } catch (err) {
    console.error('Fetch drivers failed:', err);
    return res.status(500).json({ error: 'Failed to load fleet drivers' });
  }
}

export async function listDriverLogs(req: AuthenticatedRequest, res: Response) {
  try {
    const query = readListQuery(req);
    const where = {
      ...(req.auth!.role === 'DRIVER' && req.auth!.driverId ? { driverId: req.auth!.driverId } : {}),
      ...(req.auth!.role !== 'DRIVER' && typeof req.query['driverId'] === 'string' && req.query['driverId'] !== 'ALL' ? { driverId: req.query['driverId'] } : {}),
      ...(query.search ? { OR: [
        { booking: { bookingNumber: { contains: query.search, mode: 'insensitive' as const } } },
        { booking: { growerName: { contains: query.search, mode: 'insensitive' as const } } },
        { chemicalsAppliedSummary: { contains: query.search, mode: 'insensitive' as const } },
        { notes: { contains: query.search, mode: 'insensitive' as const } },
      ] } : {}),
    };
    const total = await prisma.driverSprayLog.count({ where });
    const logs = await prisma.driverSprayLog.findMany({
      where,
      include: {
        driver: { include: { user: { select: { fullName: true } } } },
        booking: { select: { bookingNumber: true, growerName: true, villageName: true } },
      },
      orderBy: { completedAt: 'desc' },
      skip: query.skip, take: query.pageSize,
    });
    return res.json({ success: true, logs, pagination: pageMeta(query.page, query.pageSize, total) });
  } catch (err) {
    console.error('Fetch driver logs failed:', err);
    return res.status(500).json({ error: 'Failed to load driver logs' });
  }
}

export async function createDriverLog(req: AuthenticatedRequest, res: Response) {
  const parsed = createLogSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid spray log payload', details: parsed.error.flatten() });

  const effectiveDriverId = req.auth!.role === 'DRIVER' ? req.auth!.driverId : parsed.data.driverId;
  if (!effectiveDriverId) return res.status(400).json({ error: 'driverId is required' });

  try {
    const booking = await prisma.booking.findUnique({ where: { id: parsed.data.bookingId } });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    const log = await prisma.$transaction(async (tx) => {
      const created = await tx.driverSprayLog.create({
        data: {
          bookingId: parsed.data.bookingId,
          driverId: effectiveDriverId,
          actualTankeysPumped: parsed.data.actualTankeysPumped,
          operatingBarPressure: parsed.data.operatingBarPressure,
          hoseLengthDeployedMeters: parsed.data.hoseLengthDeployedMeters,
          dieselConsumedLitres: parsed.data.dieselConsumedLitres,
          chemicalsAppliedSummary: parsed.data.chemicalsAppliedSummary,
          notes: parsed.data.notes,
        },
      });
      await tx.booking.update({
        where: { id: parsed.data.bookingId },
        data: {
          status: JobStatus.COMPLETED,
          paymentStatus: PaymentStatus.FULLY_PAID_100_PERCENT,
          advanceAmountPaidInr: booking.estimatedCostInr,
          driverNotes: parsed.data.notes ?? booking.driverNotes,
        },
      });
      await tx.driverProfile.update({
        where: { id: effectiveDriverId },
        data: { status: DriverStatus.AVAILABLE, completedJobsCount: { increment: 1 } },
      });
      return created;
    });

    return res.status(201).json({ success: true, log });
  } catch (err) {
    console.error('Create driver log failed:', err);
    return res.status(500).json({ error: 'Failed to record spray execution log' });
  }
}
