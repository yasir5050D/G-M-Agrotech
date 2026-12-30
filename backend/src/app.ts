import express, { Express, NextFunction, Request, Response } from 'express';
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
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env['NODE_ENV'] === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Mount API router
  app.use('/api', apiRouter);

  // Standalone Root Welcome Route
  app.get('/', (_req: Request, res: Response) => {
    return res.json({
      project: 'G&M Agrotech Solutions API',
      status: 'active',
      health: '/api/health',
    });
  });

  // Global error handler — never leak stack traces or internal details
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body' });
    }
    if (err.message === 'Origin not permitted by CORS policy') {
      return res.status(403).json({ error: err.message });
    }
    console.error('Unhandled API error:', err);
    return res.status(err.status || 500).json({ error: 'Internal server error' });
  });

  return app;
}
