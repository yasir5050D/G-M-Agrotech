import { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

export async function getHealth(_req: Request, res: Response) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.json({
      status: 'online',
      service: 'G&M Agrotech Solutions Standalone Backend API',
      database: 'postgresql (prisma)',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
      currency: 'INR (₹)',
    });
  } catch (err) {
    console.error('Database health probe failed:', err);
    return res.json({
      status: 'degraded',
      service: 'G&M Agrotech Solutions Standalone Backend API',
      database: 'unavailable',
      timestamp: new Date().toISOString(),
    });
  }
}
