import { Router } from 'express';
import { getNotifications, markAllNotificationsRead, markNotificationRead, streamNotifications } from '../controllers/notifications.controller.js';
import { requireAuth } from '../middleware/auth.js';

export const notificationsRouter = Router();

notificationsRouter.get('/stream', requireAuth, streamNotifications);
// GET /api/notifications (Authenticated, scoped to user unless ADMIN)
notificationsRouter.get('/', requireAuth, getNotifications);
notificationsRouter.patch('/read-all', requireAuth, markAllNotificationsRead);
notificationsRouter.patch('/:id/read', requireAuth, markNotificationRead);
