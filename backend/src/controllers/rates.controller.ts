import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

export const rateCardUpdateSchema = z.object({
  ratePerLiterInr: z.number().positive().max(100).optional(),
  ratePer1000LTankeyInr: z.number().positive().max(50000).optional(),
  ratePer1500LTankeyInr: z.number().positive().max(75000).optional(),
  ratePer2000LTankeyInr: z.number().positive().max(100000).optional(),
  operatorRatePerLiterInr: z.number().positive().max(100).optional(),
  operatorRatePer1000LTankeyInr: z.number().positive().max(50000).optional(),
  operatorRatePer1500LTankeyInr: z.number().positive().max(75000).optional(),
  operatorRatePer2000LTankeyInr: z.number().positive().max(100000).optional(),
  ratePerTraditionalTreeInr: z.number().positive().max(500).optional(),
  ratePerSemiDwarfTreeInr: z.number().positive().max(500).optional(),
  ratePerHighDensityTreeInr: z.number().positive().max(500).optional(),
  ratePerKanalInr: z.number().positive().max(50000).optional(),
  pipeLabor200mInr: z.number().min(0).max(10000).optional(),
  pipeLabor300mInr: z.number().min(0).max(10000).optional(),
  waterAssistanceInr: z.number().min(0).max(10000).optional(),
  freeZoneRadiusKm: z.number().min(0).max(50).optional(),
  mobilizationPerKmBeyond4Km: z.number().min(0).max(5000).optional(),
  advanceDepositPercent: z.number().min(0).max(100).optional(),
  maxDailyBookingsLimit: z.number().int().min(1).max(20).optional(),
});

async function getOrCreateRateCard() {
  return prisma.rateCard.upsert({ where: { id: 'current_rates' }, update: {}, create: { id: 'current_rates' } });
}

export async function getRates(_req: Request, res: Response) {
  try {
    const rateCard = await getOrCreateRateCard();
    return res.json({ success: true, rateCard });
  } catch (err) {
    console.error('Failed to fetch rate card:', err);
    return res.status(500).json({ error: 'Failed to load tariff rates' });
  }
}

export async function updateRates(req: AuthenticatedRequest, res: Response) {
  const parsed = rateCardUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid rate card values', details: parsed.error.flatten() });

  try {
    const updated = await prisma.rateCard.upsert({
      where: { id: 'current_rates' },
      update: { ...parsed.data, currency: 'INR', currencySymbol: '₹', updatedBy: req.auth!.name || req.auth!.email },
      create: { id: 'current_rates', ...parsed.data, currency: 'INR', currencySymbol: '₹', updatedBy: req.auth!.name || req.auth!.email },
    });
    return res.json({ success: true, rateCard: updated });
  } catch (err) {
    console.error('Failed to update rate card:', err);
    return res.status(500).json({ error: 'Failed to save tariff rates' });
  }
}
