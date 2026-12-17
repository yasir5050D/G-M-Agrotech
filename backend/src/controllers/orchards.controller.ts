import { AppleTreeType } from '@prisma/client';
import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { pageMeta, readListQuery } from '../lib/list-query.js';

const orchardSchema = z.object({
  name: z.string().trim().min(2).max(160),
  villageName: z.string().trim().min(2).max(140),
  areaKanals: z.number().positive().max(1000),
  treeCount: z.number().int().positive().max(100000),
  appleTreeType: z.string().trim().max(120),
  appleVariety: z.string().trim().min(2).max(120),
});

function mapTreeType(raw: string): AppleTreeType {
  const value = raw.toLowerCase();
  if (value.includes('high') || value.includes('trellis')) return AppleTreeType.HIGH_DENSITY_TRELLIS;
  if (value.includes('semi') || value.includes('dwarf')) return AppleTreeType.SEMI_DWARF;
  return AppleTreeType.TRADITIONAL_TALL;
}

export async function listGrowerOrchards(req: AuthenticatedRequest, res: Response) {
  const query = readListQuery(req);
  const where = { growerUserId: req.auth!.sub, ...(query.search ? { OR: [
    { name: { contains: query.search, mode: 'insensitive' as const } },
    { villageName: { contains: query.search, mode: 'insensitive' as const } },
    { appleVariety: { contains: query.search, mode: 'insensitive' as const } },
  ] } : {}) };
  try {
    const total = await prisma.orchard.count({ where });
    const orchards = await prisma.orchard.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.pageSize });
    return res.json({ success: true, orchards, pagination: pageMeta(query.page, query.pageSize, total) });
  } catch (err) {
    console.error('List grower orchards failed:', err);
    return res.status(500).json({ error: 'Failed to load orchards' });
  }
}

export async function createGrowerOrchard(req: AuthenticatedRequest, res: Response) {
  const parsed = orchardSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid orchard details', details: parsed.error.flatten() });
  try {
    const orchard = await prisma.orchard.create({
      data: {
        ...parsed.data,
        growerUserId: req.auth!.sub,
        appleTreeType: mapTreeType(parsed.data.appleTreeType),
      },
    });
    return res.status(201).json({ success: true, orchard });
  } catch (err) {
    console.error('Create grower orchard failed:', err);
    return res.status(500).json({ error: 'Failed to save orchard' });
  }
}

export async function deleteGrowerOrchard(req: AuthenticatedRequest, res: Response) {
  const id = String(req.params['id'] || '');
  try {
    const orchard = await prisma.orchard.findFirst({ where: { id, growerUserId: req.auth!.sub }, select: { id: true } });
    if (!orchard) return res.status(404).json({ error: 'Orchard not found' });
    await prisma.orchard.delete({ where: { id: orchard.id } });
    return res.json({ success: true, deletedId: orchard.id });
  } catch (err) {
    console.error('Delete grower orchard failed:', err);
    return res.status(500).json({ error: 'Failed to delete orchard' });
  }
}
