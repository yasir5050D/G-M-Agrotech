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

export async function markNotificationRead(req: AuthenticatedRequest, res: Response) {
  const notificationId = String(req.params['id'] || '');
  try {
    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
      include: { booking: { select: { growerUserId: true } } },
    });
    if (!notification) return res.status(404).json({ error: 'Notification not found' });

    if (req.auth!.role.toUpperCase() !== 'ADMIN') {
      const user = await prisma.user.findUnique({ where: { id: req.auth!.sub }, select: { phone: true } });
      const ownsBooking = notification.booking?.growerUserId === req.auth!.sub;
      if (!ownsBooking && (!user?.phone || notification.phone !== user.phone)) {
        return res.status(403).json({ error: 'You may only update your own notifications' });
      }
    }

    await prisma.notification.update({ where: { id: notificationId }, data: { read: true } });
    return res.json({ success: true, id: notificationId });
  } catch (err) {
    console.error('Mark notification read failed:', err);
    return res.status(500).json({ error: 'Failed to update notification' });
  }
}

export async function markAllNotificationsRead(req: AuthenticatedRequest, res: Response) {
  try {
    const isAdmin = req.auth!.role.toUpperCase() === 'ADMIN';
    const user = isAdmin ? null : await prisma.user.findUnique({ where: { id: req.auth!.sub }, select: { phone: true } });
    const where = isAdmin ? {} : {
      OR: [
        { booking: { growerUserId: req.auth!.sub } },
        ...(user?.phone ? [{ phone: user.phone }] : []),
      ],
    };
    await prisma.notification.updateMany({ where, data: { read: true } });
    return res.json({ success: true });
  } catch (err) {
    console.error('Mark all notifications read failed:', err);
    return res.status(500).json({ error: 'Failed to update notifications' });
  }
}
