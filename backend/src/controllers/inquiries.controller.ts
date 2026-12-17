import { Request, Response } from 'express';
import { InquiryStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { pageMeta, readListQuery } from '../lib/list-query.js';

export const createInquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30),
  village: z.string().trim().min(2).max(140),
  kanals: z.number().int().min(1).max(1000).optional(),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().max(1500).optional(),
});

export const createFeedbackSchema = z.object({
  growerName: z.string().trim().min(2).max(120),
  villageName: z.string().trim().min(2).max(120),
  rating: z.number().int().min(1).max(5).default(5),
  reviewText: z.string().trim().min(5).max(800),
  treatmentDone: z.string().trim().min(2).max(160),
  tankeyCount: z.number().int().min(1).max(50).default(2),
});

export async function createInquiry(req: Request, res: Response) {
  const parsed = createInquirySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid inquiry submission', details: parsed.error.flatten() });
  try {
    const inquiry = await prisma.inquiry.create({ data: parsed.data });
    return res.status(201).json({ success: true, inquiry });
  } catch (err) {
    console.error('Create inquiry failed:', err);
    return res.status(500).json({ error: 'Failed to submit inquiry' });
  }
}

export async function listInquiries(_req: AuthenticatedRequest, res: Response) {
  try {
    const inquiries = await prisma.inquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
    return res.json({ success: true, inquiries });
  } catch (err) {
    console.error('List inquiries failed:', err);
    return res.status(500).json({ error: 'Failed to load inquiries' });
  }
}

export async function updateInquiryStatus(req: AuthenticatedRequest, res: Response) {
  const parsed = z.object({ status: z.nativeEnum(InquiryStatus) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid inquiry status is required' });
  try {
    const updated = await prisma.inquiry.update({ where: { id: String(req.params['id']) }, data: { status: parsed.data.status } });
    return res.json({ success: true, inquiry: updated });
  } catch (err) {
    console.error('Update inquiry status failed:', err);
    return res.status(404).json({ error: 'Inquiry not found' });
  }
}

export async function listFeedbacks(req: Request, res: Response) {
  const query = readListQuery(req, 6);
  const where = query.search ? { OR: [
    { growerName: { contains: query.search, mode: 'insensitive' as const } },
    { villageName: { contains: query.search, mode: 'insensitive' as const } },
    { treatmentDone: { contains: query.search, mode: 'insensitive' as const } },
    { reviewText: { contains: query.search, mode: 'insensitive' as const } },
  ] } : {};
  try {
    const total = await prisma.feedback.count({ where });
    const feedbacks = await prisma.feedback.findMany({ where, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.pageSize });
    return res.json({ success: true, feedbacks, pagination: pageMeta(query.page, query.pageSize, total) });
  } catch (err) {
    console.error('List feedbacks failed:', err);
    return res.status(500).json({ error: 'Failed to load feedbacks' });
  }
}

export async function createFeedback(req: AuthenticatedRequest, res: Response) {
  const parsed = createFeedbackSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid feedback payload', details: parsed.error.flatten() });
  try {
    const feedback = await prisma.feedback.create({ data: parsed.data });
    return res.status(201).json({ success: true, feedback });
  } catch (err) {
    console.error('Create feedback failed:', err);
    return res.status(500).json({ error: 'Failed to submit feedback' });
  }
}
