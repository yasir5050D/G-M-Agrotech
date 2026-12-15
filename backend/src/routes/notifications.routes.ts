import { Router } from 'express';
import { getNotifications } from '../controllers/notifications.controller.js';
import { requireAuth } from '../middleware/auth.js';

export const notificationsRouter = Router();

// GET /api/notifications (Authenticated, scoped to user unless ADMIN)
notificationsRouter.get('/', requireAuth, getNotifications);
