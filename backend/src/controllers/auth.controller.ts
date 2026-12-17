import { UserRole } from '@prisma/client';
import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest, hashPassword, signSessionToken, verifyPassword } from '../middleware/auth.js';
import { pageMeta, readListQuery } from '../lib/list-query.js';

const loginSchema = z.object({ email: z.string().email().max(160), password: z.string().min(6).max(128) });
const registerSchema = z.object({
  name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128), phone: z.string().trim().min(7).max(30),
  villageName: z.string().trim().max(120).optional(), farmName: z.string().trim().max(160).optional(),
});
const bootstrapAdminSchema = z.object({
  name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128), phone: z.string().trim().min(7).max(30), passcode: z.string().optional(),
});
const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128), role: z.enum(['ADMIN', 'DRIVER', 'GROWER', 'SUPERVISOR', 'AGRONOMIST']),
  phone: z.string().trim().min(7).max(30), villageName: z.string().trim().max(120).optional(),
  farmName: z.string().trim().max(160).optional(), rigLabel: z.string().trim().max(120).optional(),
  trolleyNumber: z.string().trim().max(60).optional(), tankeyCapacity: z.number().int().min(500).max(5000).optional(),
  assignedZone: z.string().trim().max(120).optional(),
});

function sanitizeUser(user: {
  id: string; fullName: string; email: string; role: UserRole; phone: string;
  villageName: string | null; farmName: string | null; createdAt: Date;
  driverProfile?: { id: string; rigLabel: string; trolleyNumber: string } | null;
}) {
  return {
    id: user.id, name: user.fullName, email: user.email, role: user.role, phone: user.phone,
    villageName: user.villageName ?? undefined, farmName: user.farmName ?? undefined,
    driverId: user.driverProfile?.id, tractorModel: user.driverProfile?.rigLabel,
    trolleyNumber: user.driverProfile?.trolleyNumber, createdAt: user.createdAt.toISOString(),
  };
}

export async function getAdminBootstrapStatus(_req: Request, res: Response) {
  try {
    const adminCount = await prisma.user.count({ where: { role: UserRole.ADMIN } });
    return res.json({ success: true, needsAdminBootstrap: adminCount === 0 });
  } catch (err) {
    console.error('Failed to check admin bootstrap status:', err);
    return res.status(500).json({ error: 'Database query failed' });
  }
}

export async function bootstrapAdmin(req: Request, res: Response) {
  const parsed = bootstrapAdminSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid admin setup payload', details: parsed.error.flatten() });
  try {
    const existingAdminCount = await prisma.user.count({ where: { role: UserRole.ADMIN } });
    if (existingAdminCount > 0) return res.status(409).json({ error: 'An administrator account has already been configured.' });
    const configuredPasscode = process.env['ADMIN_BOOTSTRAP_PASSCODE']?.trim();
    if (configuredPasscode && parsed.data.passcode !== configuredPasscode) return res.status(403).json({ error: 'Invalid admin bootstrap passcode.' });

    const admin = await prisma.user.create({
      data: { fullName: parsed.data.name, email: parsed.data.email.toLowerCase(), passwordHash: hashPassword(parsed.data.password), phone: parsed.data.phone, role: UserRole.ADMIN },
      include: { driverProfile: true },
    });
    const token = signSessionToken({ sub: admin.id, email: admin.email, role: admin.role, name: admin.fullName });
    return res.status(201).json({ success: true, token, user: sanitizeUser(admin) });
  } catch (err) {
    console.error('Bootstrap admin failed:', err);
    return res.status(500).json({ error: 'Failed to create administrator account' });
  }
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid email and password are required' });
  try {
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() }, include: { driverProfile: true } });
    if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password' });
    const token = signSessionToken({ sub: user.id, email: user.email, role: user.role, name: user.fullName, driverId: user.driverProfile?.id });
    return res.json({ success: true, token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Login failed:', err);
    return res.status(500).json({ error: 'Authentication service error' });
  }
}

export async function register(req: Request, res: Response) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid registration details', details: parsed.error.flatten() });
  try {
    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'An account with this email already exists' });
    const user = await prisma.user.create({
      data: { fullName: parsed.data.name, email, passwordHash: hashPassword(parsed.data.password), phone: parsed.data.phone, role: UserRole.GROWER, villageName: parsed.data.villageName, farmName: parsed.data.farmName },
      include: { driverProfile: true },
    });
    const token = signSessionToken({ sub: user.id, email: user.email, role: user.role, name: user.fullName });
    return res.status(201).json({ success: true, token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Registration failed:', err);
    return res.status(500).json({ error: 'Failed to register grower account' });
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response) {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.auth!.sub }, include: { driverProfile: true } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ success: true, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Fetch current user failed:', err);
    return res.status(500).json({ error: 'Failed to load user profile' });
  }
}

export async function adminCreateUser(req: AuthenticatedRequest, res: Response) {
  const parsed = adminCreateUserSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user details', details: parsed.error.flatten() });
  try {
    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: 'An account with this email already exists' });
    const user = await prisma.user.create({
      data: {
        fullName: parsed.data.name, email, passwordHash: hashPassword(parsed.data.password), role: parsed.data.role as UserRole,
        phone: parsed.data.phone, villageName: parsed.data.villageName, farmName: parsed.data.farmName,
        driverProfile: parsed.data.role === 'DRIVER' ? { create: {
          rigLabel: parsed.data.rigLabel || '1,500L Standard Orchard Rig',
          trolleyNumber: parsed.data.trolleyNumber || 'JK-03-TR-NEW',
          tankeyCapacity: parsed.data.tankeyCapacity || 1500,
          assignedZone: parsed.data.assignedZone,
        } } : undefined,
      },
      include: { driverProfile: true },
    });
    return res.status(201).json({ success: true, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Admin user creation failed:', err);
    return res.status(500).json({ error: 'Failed to create staff account' });
  }
}

export async function deleteUser(req: AuthenticatedRequest, res: Response) {
  const id = String(req.params['id'] || '');
  if (!id) return res.status(400).json({ error: 'User ID is required' });
  if (id === req.auth!.sub) return res.status(400).json({ error: 'Cannot delete your own active administrator account' });
  try {
    await prisma.user.delete({ where: { id } });
    return res.json({ success: true, deletedId: id });
  } catch (err) {
    console.error('Delete user failed:', err);
    return res.status(404).json({ error: 'User not found' });
  }
}

export async function getRoles(req: Request, res: Response) {
  const query = readListQuery(req);
  const where = query.search ? { name: { contains: query.search, mode: 'insensitive' as const } } : {};
  try {
    const [total, roles, userRoles] = await Promise.all([
      prisma.roleDefinition.count({ where }),
      prisma.roleDefinition.findMany({ where, orderBy: { name: 'asc' }, skip: query.skip, take: query.pageSize }),
      prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    ]);
    return res.json({ success: true, roles: roles.map((r) => r.name), pagination: pageMeta(query.page, query.pageSize, total), roleCounts: Object.fromEntries(userRoles.map((item) => [item.role, item._count._all])) });
  } catch (err) {
    console.error('Fetch roles failed:', err);
    return res.status(500).json({ error: 'Failed to load roles' });
  }
}

export async function createRole(req: AuthenticatedRequest, res: Response) {
  const roleSchema = z.object({ role: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_ -]+$/) });
  const parsed = roleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid role name is required' });
  try {
    const normalized = parsed.data.role.toUpperCase().replace(/\s+/g, '_');
    await prisma.roleDefinition.upsert({ where: { name: normalized }, update: {}, create: { name: normalized } });
    const roles = await prisma.roleDefinition.findMany({ orderBy: { name: 'asc' } });
    return res.status(201).json({ success: true, roles: roles.map((r) => r.name) });
  } catch (err) {
    console.error('Create role failed:', err);
    return res.status(500).json({ error: 'Failed to create role' });
  }
}

export async function listUsers(req: AuthenticatedRequest, res: Response) {
  const query = readListQuery(req);
  const role = typeof req.query['role'] === 'string' ? req.query['role'].toUpperCase() : '';
  const where = {
    ...(role === 'STAFF' ? { role: { not: UserRole.GROWER } } : role && role !== 'ALL' ? { role: role as UserRole } : {}),
    ...(query.search ? { OR: [
      { fullName: { contains: query.search, mode: 'insensitive' as const } },
      { email: { contains: query.search, mode: 'insensitive' as const } },
      { phone: { contains: query.search, mode: 'insensitive' as const } },
      { farmName: { contains: query.search, mode: 'insensitive' as const } },
      { villageName: { contains: query.search, mode: 'insensitive' as const } },
    ] } : {}),
  };
  try {
    const total = await prisma.user.count({ where });
    const users = await prisma.user.findMany({ where, include: { driverProfile: true }, orderBy: { createdAt: 'desc' }, skip: query.skip, take: query.pageSize });
    const roleRows = await prisma.user.groupBy({ by: ['role'], _count: { _all: true } });
    return res.json({ success: true, users: users.map(sanitizeUser), pagination: pageMeta(query.page, query.pageSize, total), roleCounts: Object.fromEntries(roleRows.map((item) => [item.role, item._count._all])) });
  } catch (err) {
    console.error('Fetch users failed:', err);
    return res.status(500).json({ error: 'Failed to load users' });
  }
}
