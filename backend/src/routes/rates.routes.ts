import { Router } from 'express';
import { getRates, updateRates } from '../controllers/rates.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const ratesRouter = Router();

// GET /api/rates (Public tariff schedule in INR ₹)
ratesRouter.get('/', getRates);

// PUT /api/rates (ADMIN ONLY)
ratesRouter.put('/', requireAuth, requireRole('ADMIN'), updateRates);
