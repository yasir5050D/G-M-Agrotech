import { Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

export async function getNotifications(req: AuthenticatedRequest, res: Response) {
  try {
    const isAdmin = req.auth!.role.toUpperCase() === 'ADMIN';
    const phoneFilter = typeof req.query['phone'] === 'string' ? req.query['phone'].trim() : undefined;

    if (isAdmin) {
      const notifications = await prisma.notification.findMany({
        where: phoneFilter ? { phone: { contains: phoneFilter } } : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return res.json({ success: true, notifications });
    }

    const user = await prisma.user.findUnique({ where: { id: req.auth!.sub }, select: { phone: true } });
    const notifications = await prisma.notification.findMany({
      where: {
        OR: [
          { booking: { growerUserId: req.auth!.sub } },
          ...(user?.phone ? [{ phone: user.phone }] : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return res.json({ success: true, notifications });
  } catch (err) {
    console.error('Fetch notifications failed:', err);
    return res.status(500).json({ error: 'Failed to load notifications' });
  }
}
