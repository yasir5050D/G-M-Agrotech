import { Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { pageMeta, readListQuery } from '../lib/list-query.js';
import { subscribeToNotifications } from '../lib/notification-stream.js';

export function streamNotifications(req: AuthenticatedRequest, res: Response) {
  res.status(200).set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const unsubscribe = subscribeToNotifications(req.auth!.sub, res);
  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 20_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
}

export async function getNotifications(req: AuthenticatedRequest, res: Response) {
  try {
    const query = readListQuery(req, 20);
    const isAdmin = req.auth!.role.toUpperCase() === 'ADMIN';
    const phoneFilter = typeof req.query['phone'] === 'string' ? req.query['phone'].trim() : undefined;
    const searchWhere = query.search ? { OR: [
      { recipient: { contains: query.search, mode: 'insensitive' as const } },
      { phone: { contains: query.search, mode: 'insensitive' as const } },
      { title: { contains: query.search, mode: 'insensitive' as const } },
      { message: { contains: query.search, mode: 'insensitive' as const } },
    ] } : {};
    const readFilter = req.query['read'] === 'true' ? { read: true } : req.query['read'] === 'false' ? { read: false } : {};
    const statusFilter = typeof req.query['status'] === 'string' && req.query['status'] !== 'ALL' && req.query['status'] !== 'UNREAD'
      ? { status: req.query['status'] } : {};

    if (isAdmin) {
      const where = { ...(phoneFilter ? { phone: { contains: phoneFilter } } : {}), ...readFilter, ...statusFilter, ...(query.search ? { AND: [searchWhere] } : {}) };
      const [total, unreadCount] = await Promise.all([prisma.notification.count({ where }), prisma.notification.count({ where: { ...(phoneFilter ? { phone: { contains: phoneFilter } } : {}), read: false } })]);
      const notifications = await prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip, take: query.pageSize,
      });
      return res.json({ success: true, notifications, pagination: pageMeta(query.page, query.pageSize, total), unreadCount });
    }

    const user = await prisma.user.findUnique({ where: { id: req.auth!.sub }, select: { phone: true } });
    const ownershipWhere = {
        OR: [
          { recipientUserId: req.auth!.sub },
          { booking: { growerUserId: req.auth!.sub } },
          ...(user?.phone ? [{ phone: user.phone }] : []),
        ],
    };
    const where = { AND: [ownershipWhere, ...(query.search ? [searchWhere] : []), readFilter, statusFilter] };
    const [total, unreadCount] = await Promise.all([prisma.notification.count({ where }), prisma.notification.count({ where: { ...ownershipWhere, read: false } })]);
    const notifications = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: query.skip, take: query.pageSize,
    });

    return res.json({ success: true, notifications, pagination: pageMeta(query.page, query.pageSize, total), unreadCount });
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
      const ownsBooking = notification.recipientUserId === req.auth!.sub || notification.booking?.growerUserId === req.auth!.sub;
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
        { recipientUserId: req.auth!.sub },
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
