import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import { apiRouter } from './api.router.js';

function getAllowedOrigins(): string[] {
  const configured = process.env['CORS_ORIGIN'] || 'http://localhost:3000,http://localhost:4200';
  return configured
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0 && o !== '*');
}

export function createServerApp(): Express {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.set('trust proxy', 1);

  // Strict origin allowlist CORS (never wildcard '*' on authenticated endpoints)
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not permitted by CORS policy'));
        }
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'x-user-role',
        'x-driver-id',
        'x-grower-identifier',
        'x-user-name',
      ],
    })
  );

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Mount API router
  app.use('/api', apiRouter);

  // Standalone Root Welcome Route
  app.get('/', (_req: Request, res: Response) => {
    return res.json({
      project: 'G&M Agrotech Solutions — Standalone Node.js + Prisma + PostgreSQL API',
      status: 'active',
      health: '/api/health',
      endpoints: [
        '/api/auth/login',
        '/api/auth/register',
        '/api/auth/bootstrap-admin',
        '/api/auth/me',
        '/api/auth/roles',
        '/api/bookings',
        '/api/bookings/availability',
        '/api/rates',
        '/api/drivers',
        '/api/drivers/logs',
        '/api/notifications',
        '/api/inquiries',
        '/api/inquiries/feedbacks',
        '/api/weather',
        '/api/agronomist-advisor',
      ],
    });
  });

  return app;
}
