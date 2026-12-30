import { Router } from 'express';
import {
  adminCreateUser,
  bootstrapAdmin,
  createRole,
  deleteUser,
  getAdminBootstrapStatus,
  getMe,
  getRoles,
  listUsers,
  login,
  register,
} from '../controllers/auth.controller.js';
import { requireAuth, requireRole, createRateLimiter } from '../middleware/auth.js';

export const authRouter = Router();
const authRateLimiter = createRateLimiter(25, 15 * 60 * 1000);

// GET /api/auth/admin-bootstrap-status
authRouter.get('/admin-bootstrap-status', getAdminBootstrapStatus);

// POST /api/auth/bootstrap-admin (One-time first-run admin claim)
authRouter.post('/bootstrap-admin', authRateLimiter, bootstrapAdmin);

// POST /api/auth/login
authRouter.post('/login', authRateLimiter, login);

// POST /api/auth/register (Public registration strictly for GROWER)
authRouter.post('/register', authRateLimiter, register);

// GET /api/auth/me
authRouter.get('/me', requireAuth, getMe);

// POST /api/auth/admin-create-user (ADMIN ONLY)
authRouter.post('/admin-create-user', requireAuth, requireRole('ADMIN'), adminCreateUser);

// DELETE /api/auth/users/:id (ADMIN ONLY)
authRouter.delete('/users/:id', requireAuth, requireRole('ADMIN'), deleteUser);

// GET /api/auth/roles
authRouter.get('/roles', getRoles);

// POST /api/auth/roles (ADMIN ONLY)
authRouter.post('/roles', requireAuth, requireRole('ADMIN'), createRole);

// GET /api/auth/users (ADMIN ONLY)
authRouter.get('/users', requireAuth, requireRole('ADMIN'), listUsers);
