import { Router } from 'express';
import { advise } from '../controllers/advisor.controller.js';

export const advisorRouter = Router();

// POST /api/agronomist-advisor
advisorRouter.post('/', advise);
