import { Router } from 'express';
import { createGrowerOrchard, deleteGrowerOrchard, listGrowerOrchards } from '../controllers/orchards.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const orchardsRouter = Router();

orchardsRouter.use(requireAuth, requireRole('GROWER'));
orchardsRouter.get('/', listGrowerOrchards);
orchardsRouter.post('/', createGrowerOrchard);
orchardsRouter.delete('/:id', deleteGrowerOrchard);