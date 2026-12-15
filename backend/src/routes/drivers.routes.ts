import { Router } from 'express';
import { createDriverLog, listDriverLogs, listDrivers } from '../controllers/drivers.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const driversRouter = Router();

// GET /api/drivers (Public fleet directory without private credentials)
driversRouter.get('/', listDrivers);

// GET /api/drivers/logs (ADMIN or DRIVER)
driversRouter.get('/logs', requireAuth, requireRole('ADMIN', 'DRIVER'), listDriverLogs);

// POST /api/drivers/logs (ADMIN or DRIVER)
driversRouter.post('/logs', requireAuth, requireRole('ADMIN', 'DRIVER'), createDriverLog);
