import { Router } from 'express';
import { getHealth } from './controllers/health.controller.js';
import { authRouter } from './routes/auth.routes.js';
import { bookingsRouter } from './routes/bookings.routes.js';
import { driversRouter } from './routes/drivers.routes.js';
import { ratesRouter } from './routes/rates.routes.js';
import { notificationsRouter } from './routes/notifications.routes.js';
import { inquiriesRouter } from './routes/inquiries.routes.js';
import { weatherRouter } from './routes/weather.routes.js';
import { advisorRouter } from './routes/advisor.routes.js';
import { orchardsRouter } from './routes/orchards.routes.js';

export const apiRouter = Router();

// Health check endpoint with PostgreSQL connectivity status
apiRouter.get('/health', getHealth);

// Mount modular sub-routers
apiRouter.use('/auth', authRouter);
apiRouter.use('/bookings', bookingsRouter);
apiRouter.use('/drivers', driversRouter);
apiRouter.use('/driver', driversRouter);
apiRouter.use('/rates', ratesRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/inquiries', inquiriesRouter);
apiRouter.use('/weather', weatherRouter);
apiRouter.use('/agronomist-advisor', advisorRouter);
apiRouter.use('/orchards', orchardsRouter);
